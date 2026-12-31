#!/usr/bin/env python3
"""Give unhashed blood-web runtime chunks content-hashed URLs.

blood-boot is content-hashed, but it imports ./blood-net.min.js and
./blood-motion.min.js by stable names. Those files are served immutable, and
Cloudflare can keep a stale compressed variant after a deploy. Hash the
sibling URLs and the boot file that imports them so a new build is fetched.
"""

from __future__ import annotations

import hashlib
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
DIST = ROOT / "dist"
ASSETS = DIST / "assets"
SIBLINGS = ("blood-net.min.js", "blood-motion.min.js")


def short_hash(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:12]


def hashed_name(name: str, digest: str) -> str:
    if name.endswith(".min.js"):
        return f"{name[:-7]}.{digest}.min.js"
    return f"{name}.{digest}"


def main() -> int:
    if not ASSETS.is_dir():
        print("cachebust_runtime: dist/assets is missing", file=sys.stderr)
        return 1

    replacements: dict[str, str] = {}
    for name in SIBLINGS:
        src = ASSETS / name
        if not src.is_file():
            continue
        data = src.read_bytes()
        digest = short_hash(data)
        out_name = hashed_name(name, digest)
        (ASSETS / out_name).write_bytes(data)
        replacements[f"./{name}"] = f"./{out_name}"
        print(f"cachebust {name} -> {out_name}")

    if not replacements:
        print("cachebust_runtime: no runtime siblings found", file=sys.stderr)
        return 1

    boot_files = sorted(ASSETS.glob("blood-boot*.js"))
    if not boot_files:
        print("cachebust_runtime: blood-boot asset is missing", file=sys.stderr)
        return 1

    boot_renames: dict[str, str] = {}
    for boot in boot_files:
        text = boot.read_text()
        updated = text
        for old, new in replacements.items():
            updated = updated.replace(old, new)
        if updated == text:
            print(f"cachebust_runtime: {boot.name} has no runtime imports", file=sys.stderr)
            return 1
        data = updated.encode()
        digest = short_hash(data)
        new_name = f"blood-boot.{digest}.js"
        (ASSETS / new_name).write_bytes(data)
        if boot.name != new_name:
            boot.unlink()
        boot_renames[boot.name] = new_name
        print(f"cachebust {boot.name} -> {new_name}")

    html_files = list(DIST.rglob("*.html"))
    for html in html_files:
        text = html.read_text()
        updated = text
        for old, new in boot_renames.items():
            updated = updated.replace(old, new)
        if updated != text:
            html.write_text(updated)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
