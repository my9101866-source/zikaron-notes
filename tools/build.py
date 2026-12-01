#!/usr/bin/env python3
"""בונה קובצי .otzplugin מקוד המקור.

שימוש:
    python tools/build.py            # dist/zikaron-notes_<גרסה>_basic.otzplugin
    python tools/build.py --newtab   # וגם גרסה שפותחת פתק בלשונית חדשה (אוצריא 0.9.99 ומעלה)
"""
import argparse
import json
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = ["index.html", "css", "js", "icon"]


def collect():
    for name in FILES:
        path = ROOT / name
        if path.is_dir():
            yield from sorted(p for p in path.rglob("*") if p.is_file())
        else:
            yield path


def pack(manifest, out):
    out.parent.mkdir(parents=True, exist_ok=True)
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("manifest.json", json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
        for folder in ("css", "js", "icon"):
            z.writestr(folder + "/", "")
        for path in collect():
            z.write(path, path.relative_to(ROOT).as_posix())
    print("נבנה:", out.relative_to(ROOT))


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawTextHelpFormatter)
    ap.add_argument("--newtab", action="store_true", help="בנה גם גרסה עם פתיחה בלשונית חדשה")
    args = ap.parse_args()

    manifest = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
    version = manifest["version"]
    dist = ROOT / "dist"

    pack(manifest, dist / f"zikaron-notes_{version.replace('.', '_')}_basic.otzplugin")

    if args.newtab:
        m = json.loads(json.dumps(manifest))
        m["minAppVersion"] = "0.9.99"
        m["contributes"]["toolTab"]["allowMultipleInstances"] = True
        for item in m["contributes"]["startup"]["contextMenuItems"]:
            item["newTab"] = True
        pack(m, dist / f"zikaron-notes_{version.replace('.', '_')}_newtab.otzplugin")


if __name__ == "__main__":
    sys.exit(main())
