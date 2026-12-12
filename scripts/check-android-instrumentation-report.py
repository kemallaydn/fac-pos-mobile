#!/usr/bin/env python3
"""Fail closed on missing, repeated or unexpected AndroidJUnitRunner results."""
import re
import sys
from pathlib import Path


def verify(log, class_name, expected_methods):
    expected = set(expected_methods)
    if not expected or len(expected) != len(expected_methods):
        raise ValueError("Expected method names must be nonempty and unique")
    active, passed = set(), set()
    bundle = {}
    terminal = False
    for line in log.splitlines():
        if line.startswith("INSTRUMENTATION_FAILED") or line.startswith("INSTRUMENTATION_RESULT: shortMsg="):
            raise ValueError("Instrumentation failed")
        if line.startswith("INSTRUMENTATION_STATUS: "):
            if terminal:
                raise ValueError("Status after instrumentation completion")
            field = line[len("INSTRUMENTATION_STATUS: "):]
            key, sep, value = field.partition("=")
            if sep and key in ("class", "test"):
                if key in bundle:
                    raise ValueError("Duplicate identity in status bundle")
                bundle[key] = value
        elif line.startswith("INSTRUMENTATION_STATUS_CODE:"):
            match = re.fullmatch(r"INSTRUMENTATION_STATUS_CODE: (-?\d+)[ \t]*", line)
            if terminal or not match:
                raise ValueError("Malformed or late status")
            method = bundle.get("test")
            if bundle.get("class") != class_name or method not in expected:
                raise ValueError("Unexpected or missing test identity")
            code = int(match.group(1))
            if code == 1:
                if method in active or method in passed:
                    raise ValueError("Repeated test start")
                active.add(method)
            elif code == 0:
                if method not in active:
                    raise ValueError("Pass without matching start")
                active.remove(method)
                passed.add(method)
            else:
                raise ValueError(f"Nonpassing test status {code}")
            bundle.clear()
        elif line.startswith("INSTRUMENTATION_CODE:"):
            if terminal or line.strip() != "INSTRUMENTATION_CODE: -1" or bundle:
                raise ValueError("Invalid terminal result")
            terminal = True
    if not terminal or active or passed != expected:
        raise ValueError(f"Incomplete test results: passed={sorted(passed)} expected={sorted(expected)}")


if __name__ == "__main__":
    if len(sys.argv) < 4:
        sys.exit("Usage: check-android-instrumentation-report.py LOG CLASS METHOD ...")
    try:
        verify(Path(sys.argv[1]).read_text(), sys.argv[2], sys.argv[3:])
    except (OSError, UnicodeError, ValueError) as error:
        sys.exit(str(error))
    print(f"Verified {len(sys.argv[3:])} distinct passing tests in {sys.argv[2]}")
