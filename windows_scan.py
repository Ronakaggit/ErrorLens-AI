"""Check newly compiled Windows binaries before running their self-tests."""
import hashlib
import os
from pathlib import Path
import subprocess


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def scan(path):
    scanner = Path(os.environ["ProgramFiles"]) / "Windows Defender" / "MpCmdRun.exe"
    before = digest(path)
    subprocess.run(
        [str(scanner), "-Scan", "-ScanType", "3", "-File", str(path),
         "-DisableRemediation"],
        check=True, timeout=120,
    )
    if digest(path) != before:
        raise RuntimeError(f"{path.name} changed during scanning")
    print(f"Defender scan completed for {path.name}: {before}", flush=True)
    return before
