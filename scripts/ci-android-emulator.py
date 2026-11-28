#!/usr/bin/env python3
"""Start one disposable CI emulator; never reuse or stop an existing device."""
import os
from pathlib import Path
import random
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import time
import uuid


def checked_executable(path):
    if not path.is_file() or not os.access(path, os.X_OK):
        raise RuntimeError(f"Required executable is missing: {path}")
    return str(path)


def free_emulator_port():
    # Android reserves an even console port and its adjacent ADB port. Checking
    # both avoids the default 5554 collision on a persistent developer machine.
    ports = list(range(5554, 5683, 2))
    random.SystemRandom().shuffle(ports)
    for port in ports:
        sockets = []
        try:
            for candidate in (port, port + 1):
                handle = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                sockets.append(handle)
                handle.bind(("0.0.0.0", candidate))
            return port
        except OSError:
            continue
        finally:
            for handle in sockets:
                handle.close()
    raise RuntimeError("No free Android emulator console/ADB port pair")


def terminate_owned_process(process):
    if process is None or process.poll() is not None:
        return
    # The child starts in its own session. Only that owned process group is
    # signalled; never use `adb emu kill`, pkill, or stop the shared ADB server.
    try:
        os.killpg(process.pid, signal.SIGTERM)
    except ProcessLookupError:
        return
    try:
        process.wait(timeout=15)
    except subprocess.TimeoutExpired:
        try:
            os.killpg(process.pid, signal.SIGKILL)
        except ProcessLookupError:
            return
        process.wait(timeout=10)


def main():
    root = Path(__file__).resolve().parent.parent
    sdk = Path(os.environ["ANDROID_HOME"]).resolve(strict=True)
    runner_temp = Path(os.environ["RUNNER_TEMP"]).resolve(strict=True)
    if not runner_temp.is_dir():
        raise RuntimeError("RUNNER_TEMP is not a directory")
    adb = checked_executable(sdk / "platform-tools/adb")
    emulator = checked_executable(sdk / "emulator/emulator")
    avd_candidates = [sdk / f"cmdline-tools/{version}/bin/avdmanager" for version in ("22.0", "latest")]
    avdmanager = next((str(path) for path in avd_candidates if path.is_file() and os.access(path, os.X_OK)), None)
    if avdmanager is None:
        raise RuntimeError("avdmanager 22.0/latest is required in the selected SDK")

    image = sdk / "system-images/android-35/google_apis/arm64-v8a"
    properties = dict(line.strip().split("=", 1) for line in (image / "source.properties").read_text().splitlines()
                      if "=" in line and not line.lstrip().startswith("#"))
    properties = {key.strip(): value.strip() for key, value in properties.items()}
    expected = {"AndroidVersion.ApiLevel": "35", "SystemImage.Abi": "arm64-v8a",
                "SystemImage.TagId": "google_apis", "Pkg.Revision": "9"}
    for key, value in expected.items():
        if properties.get(key) != value:
            raise RuntimeError(f"System image pin mismatch for {key}: expected {value}")
    if not (image / "system.img").is_file():
        raise RuntimeError("Pinned API 35 ARM64 system image is missing")

    reports = root / "android/app/build/reports/pos-instrumentation"
    reports.mkdir(parents=True, exist_ok=True)
    temporary = Path(tempfile.mkdtemp(prefix="fac-pos-mobile-avd-", dir=runner_temp))
    avd_name = "fac_pos_recovery_" + uuid.uuid4().hex
    env = os.environ.copy()
    # Preserve HOME. All writable Android/AVD preferences are run-owned instead.
    for key, folder in (("ANDROID_USER_HOME", "android-user"),
                        ("ANDROID_EMULATOR_HOME", "emulator-user"),
                        ("ANDROID_AVD_HOME", "avd")):
        location = temporary / folder
        location.mkdir()
        env[key] = str(location)
    env["PATH"] = str(sdk / "platform-tools") + os.pathsep + env.get("PATH", "")
    env["POS_EMULATOR_AVD"] = avd_name
    emulator_process = None
    test_process = None

    def on_interrupt(signum, frame):
        raise KeyboardInterrupt(f"Interrupted by signal {signum}")

    old_handlers = {sig: signal.signal(sig, on_interrupt) for sig in (signal.SIGINT, signal.SIGTERM)}
    try:
        subprocess.run([avdmanager, "create", "avd", "--name", avd_name,
                        "--package", "system-images;android-35;google_apis;arm64-v8a",
                        "--path", str(temporary / "avd" / (avd_name + ".avd"))],
                       input="no\n", text=True, env=env, check=True, timeout=120)
        port = free_emulator_port()
        serial = f"emulator-{port}"
        env["POS_EMULATOR_SERIAL"] = serial
        env["ANDROID_SERIAL"] = serial
        print(f"Starting run-owned AVD {avd_name} on {serial}", flush=True)
        subprocess.run([emulator, "-version"], env=env, check=True, timeout=20)
        with (reports / "emulator.txt").open("w") as emulator_log:
            emulator_process = subprocess.Popen(
                [emulator, "-avd", avd_name, "-port", str(port), "-no-window",
                 "-gpu", "swiftshader_indirect", "-no-snapshot", "-noaudio",
                 "-no-boot-anim", "-memory", "2048", "-partition-size", "2048"],
                env=env, stdout=emulator_log, stderr=subprocess.STDOUT, start_new_session=True)

            def query(*args):
                try:
                    result = subprocess.run([adb, "-s", serial, *args], env=env,
                                            text=True, capture_output=True, timeout=10)
                    return result.stdout.strip() if result.returncode == 0 else ""
                except subprocess.TimeoutExpired:
                    return ""

            deadline = time.monotonic() + 300
            while time.monotonic() < deadline:
                if emulator_process.poll() is not None:
                    raise RuntimeError("Owned emulator exited before boot; see emulator.txt")
                name = query("emu", "avd", "name").splitlines()
                if name and name[0] != avd_name:
                    raise RuntimeError("Emulator port belongs to another AVD; refusing to continue")
                if (name and name[0] == avd_name and query("shell", "getprop", "ro.kernel.qemu") == "1"
                        and query("shell", "getprop", "sys.boot_completed") == "1"):
                    break
                time.sleep(3)
            else:
                raise RuntimeError("Owned emulator did not boot within 300 seconds")
            # --run repeats serial/qemu/name checks immediately before installs.
            test_process = subprocess.Popen(["bash", "scripts/ci-android-instrumentation.sh", "--run"],
                                            cwd=root, env=env, start_new_session=True)
            result = test_process.wait(timeout=600)
            if result != 0:
                raise RuntimeError(f"Native instrumentation failed with exit status {result}")
    finally:
        # Ignore repeated cancellation while finishing our bounded teardown.
        for sig in old_handlers:
            signal.signal(sig, signal.SIG_IGN)
        try:
            try:
                terminate_owned_process(test_process)
            finally:
                terminate_owned_process(emulator_process)
        finally:
            shutil.rmtree(temporary)
            for sig, handler in old_handlers.items():
                signal.signal(sig, handler)


if __name__ == "__main__":
    try:
        main()
    except (Exception, KeyboardInterrupt) as error:
        print(f"::error::{error}", file=sys.stderr)
        # Failed emulator startup output must remain visible even if artifact
        # storage is unavailable. It contains only this disposable emulator.
        report = Path(__file__).resolve().parent.parent / "android/app/build/reports/pos-instrumentation/emulator.txt"
        if report.is_file():
            print(report.read_text(errors="replace")[-16000:], file=sys.stderr)
        sys.exit(1)
