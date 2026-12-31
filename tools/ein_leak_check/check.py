#!/usr/bin/env python3
"""Fail if public files contain EIN digits or a full tax-id shape.

The last four digits are not stored here. EIN_LAST4 may be set in the
environment; otherwise LAST4_SHA256 is compared against 4-digit tokens.
A NN-NNNNNNN tax-id shape is rejected outside test fixtures.
"""
from __future__ import print_function

import hashlib
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LAST4_SHA256 = "4f324dafc342d59100fc4ef902128827a85dc0d95128a06cac0f641b17df1ffc"
TAX_ID = re.compile(r"\b\d{2}-\d{7}\b")
FOUR = re.compile(r"\b\d{4}\b")
ENDS = re.compile(r"\bends\s+(\d{4})\b", re.I)
SKIP_DIRS = {".git", "node_modules", "vendor"}
TEXT_SUFFIX = {".js", ".html", ".json", ".md", ".css", ".py", ".yml", ".txt", ".webmanifest"}
FIXTURE_MARKERS = ("/fixtures/", "/fixture/", "tools/tap_check/", "tools/ein_leak_check/")


def is_fixture(path):
    rel = str(path.relative_to(ROOT)).replace("\\", "/")
    return any(marker in "/" + rel for marker in FIXTURE_MARKERS)


def last4_hash(value):
    return hashlib.sha256(value.encode("utf-8")).hexdigest()


def wanted_hash():
    env = (os.environ.get("EIN_LAST4") or "").strip()
    if env:
        if not re.fullmatch(r"\d{4}", env):
            raise SystemExit("EIN_LAST4 must be four digits")
        return last4_hash(env)
    return LAST4_SHA256


def iter_files():
    for path in ROOT.rglob("*"):
        if not path.is_file():
            continue
        if any(part in SKIP_DIRS for part in path.parts):
            continue
        if path.suffix.lower() not in TEXT_SUFFIX and path.name not in {"sw.js"}:
            continue
        yield path


def main():
    target = wanted_hash()
    leaks = []
    tax_ids = []
    for path in iter_files():
        try:
            text = path.read_text(encoding="utf-8")
        except UnicodeError:
            continue
        rel = str(path.relative_to(ROOT))
        for match in FOUR.finditer(text):
            token = match.group(0)
            if last4_hash(token) == target:
                leaks.append(rel)
                break
        if ENDS.search(text):
            for match in ENDS.finditer(text):
                if last4_hash(match.group(1)) == target:
                    leaks.append(rel + " ends-with-last4")
                    break
        if not is_fixture(path) and TAX_ID.search(text):
            tax_ids.append(rel)
    if leaks:
        raise SystemExit("EIN digits in public files: " + ", ".join(sorted(set(leaks))))
    if tax_ids:
        raise SystemExit("tax id shape outside test fixtures: " + ", ".join(sorted(set(tax_ids))))
    print("ein leak check ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
