#!/usr/bin/env python3
"""Extract a reviewable contract snapshot from a checked-out backend OpenAPI file.

Maintenance only: needs Python + PyYAML. CI reads the committed JSON snapshot and
does not download a backend or install Python dependencies. Samples are authored
separately and are never represented as backend-generated execution results.
"""
import argparse
import hashlib
import json
from pathlib import Path
import re

import yaml


OPERATIONS = (
    ("get", "/api/v1/system/ping"),
    ("get", "/api/v1/auth/me"),
    ("get", "/api/v1/auth/context"),
    ("get", "/api/v1/sale-recovery/status"),
    ("get", "/api/v1/sale-recovery/reconciliation"),
    ("get", "/api/v1/sale-recovery/evidence"),
    ("post", "/api/v1/sale-recovery/review-requests/{requestId}/submit"),
    ("get", "/api/v1/sale-recovery/review-requests/{requestId}"),
)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--backend-openapi", required=True, type=Path)
    parser.add_argument("--backend-commit", required=True)
    parser.add_argument("--output", type=Path, default=Path(__file__).resolve().parents[1]
                        / "contracts/backend-v1/recovery.openapi.snapshot.json")
    args = parser.parse_args()
    if not re.fullmatch(r"[0-9a-f]{40}", args.backend_commit):
        parser.error("backend commit must be a full lowercase commit SHA")
    raw = args.backend_openapi.read_bytes()
    source = yaml.safe_load(raw)
    operations, responses, schemas = {}, {}, {}

    def collect(value):
        if isinstance(value, dict):
            if "$ref" in value:
                prefix = "#/components/schemas/"
                reference = value["$ref"]
                if not reference.startswith(prefix):
                    raise ValueError(f"Unsupported reference: {reference}")
                name = reference[len(prefix):]
                if name not in schemas:
                    schemas[name] = source["components"]["schemas"][name]
                    collect(schemas[name])
            for child in value.values():
                collect(child)
        elif isinstance(value, list):
            for child in value:
                collect(child)

    for method, path in OPERATIONS:
        operation = source["paths"][path][method]
        if "requestBody" in operation:
            raise ValueError(f"Unexpected body contract: {method} {path}")
        key = f"{method.upper()} {path}"
        operations[key] = {
            "operationId": operation["operationId"],
            "security": operation.get("security", source.get("security", [])),
            "parameters": operation.get("parameters", []),
            "requestBodyAllowed": False,
            "featureFlag": operation.get("x-fac-feature-flag"),
        }
        responses[key] = operation["responses"]["200"]["content"]["application/json"]["schema"]
        collect(responses[key])
        collect(operations[key])
    result = {
        "source": {
            "repository": "kemallaydn/fac-pos-backend",
            "commit": args.backend_commit,
            "path": "src/main/resources/contracts/openapi/fac-pos-v1.yaml",
            "sha256": hashlib.sha256(raw).hexdigest(),
            "classification": "PINNED_SOURCE_SCHEMA",
        },
        "operations": operations,
        "responses": responses,
        "components": {"schemas": schemas},
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
