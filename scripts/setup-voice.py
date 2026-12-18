"""Create local Vosk model shards. Downloads are opt-in and SHA-256 checked."""
from __future__ import annotations

import argparse
import hashlib
from pathlib import Path
import re
import subprocess
import sys
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = ROOT / "scripts" / "bundle-voice.py"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=ROOT / ".cache" / "voice",
                        help="reuse already downloaded inputs from this directory")
    parser.add_argument("--offline", action="store_true", help="only use the cache")
    args = parser.parse_args()
    args.cache.mkdir(exist_ok=True, parents=True)
    instructions = BUNDLE.read_text(encoding="utf-8")
    entries = re.findall(r"verify\('([\w.-]+)','(https://[^']+)',\s*'([a-f0-9]{64})'\)", instructions)
    if len(entries) != 4:
        raise SystemExit("Check the pinned inputs in scripts/bundle-voice.py")
    for name, url, expected in entries:
        target = args.cache / name
        if not target.exists():
            if args.offline:
                raise SystemExit(f"Missing offline input: {target}")
            print(f"Downloading {name} ...", flush=True)
            with urllib.request.urlopen(url, timeout=120) as response:
                if not response.url.startswith("https://"):
                    raise SystemExit("HTTPS required")
                data = response.read(80 * 1024 * 1024)
            if hashlib.sha256(data).hexdigest() != expected:
                raise SystemExit(f"Unexpected SHA-256 for {name}. Check the release before updating.")
            with target.open('xb') as out:
                out.write(data)
        if hashlib.sha256(target.read_bytes()).hexdigest() != expected:
            raise SystemExit(f"SHA-256 mismatch: {target}")
    subprocess.run([sys.executable, "-B", str(BUNDLE), str(args.cache.resolve())], check=True)
    print("Voice recognition installed in dist/vendor/voice. Reload the page to use it.")


if __name__ == "__main__":
    main()

