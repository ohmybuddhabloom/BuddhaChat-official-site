"""Install a verified R2 APK on Ruichi. The publisher streams this file over SSH."""

import fcntl
import hashlib
import os
from pathlib import Path
import re
import subprocess
import sys
from tempfile import TemporaryDirectory


RELEASE_NAME = re.compile(r"BuddhaChat-[A-Za-z0-9._-]+-([0-9]+)\.apk")
R2_LATEST = "https://media.buddhachat.cc/apk/BuddhaChat-latest.apk"


def publish(root, release_name, expected_hash):
    releases = root / "releases"
    releases.mkdir(parents=True, exist_ok=True, mode=0o755)
    with (root / ".publish.lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX)
        with TemporaryDirectory(dir=root, prefix=".publish-") as temporary:
            verified = Path(temporary) / "release.apk.tmp"
            # Read stable under the lock so a publisher whose R2 upload has
            # already been superseded cannot overwrite the local latest.
            subprocess.run([
                "curl", "-fsSL", "--retry", "3", "--max-time", "600",
                R2_LATEST, "-o", str(verified),
            ], check=True)
            digest = hashlib.sha256()
            with verified.open("rb") as apk:
                for chunk in iter(lambda: apk.read(1024 * 1024), b""):
                    digest.update(chunk)
            actual = digest.hexdigest()
            if actual != expected_hash:
                raise SystemExit(f"Ruichi SHA-256 mismatch: expected {expected_hash}, got {actual}")

            verified.chmod(0o644)
            release = releases / release_name
            latest_link = Path(temporary) / "latest.apk.tmp"
            os.link(verified, latest_link)
            os.replace(verified, release)
            os.replace(latest_link, root / "BuddhaChat-latest.apk")

        older = []
        for candidate in releases.iterdir():
            match = RELEASE_NAME.fullmatch(candidate.name)
            if match and candidate != release and not candidate.is_symlink() and candidate.is_file():
                older.append((int(match[1]), candidate))
        # Retain the active build and the two highest other build numbers.
        for _, obsolete in sorted(older, reverse=True)[2:]:
            obsolete.unlink()
        print(f"Ruichi: {release_name} and latest verified at SHA-256 {actual}")


root, name, sha256 = sys.argv[1:]
if not RELEASE_NAME.fullmatch(name) or not re.fullmatch(r"[0-9a-f]{64}", sha256):
    raise SystemExit("Invalid Ruichi release name or SHA-256")
publish(Path(root), name, sha256)
