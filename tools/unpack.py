#!/usr/bin/env python3
"""פורס קובץ .otzplugin לקוד מקור קריא.

שימוש:
    python tools/unpack.py zikaron-notes_1_2_3_basic.otzplugin [תיקיית יעד]

אם index.html בקובץ כולל CSS ו-JavaScript בתוכו, הם יוצאו לקבצים נפרדים:
css/style.css ו-js/app.js. אחר כך אפשר לפצל את app.js לקבצים קטנים לפי הצורך.
"""
import re
import sys
import zipfile
from pathlib import Path


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    dest = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(src.stem)
    with zipfile.ZipFile(src) as z:
        z.extractall(dest)

    index = dest / "index.html"
    html = index.read_text(encoding="utf-8")
    style = re.search(r"<style>(.*?)</style>", html, re.S)
    script = re.search(r"<script>(.*?)</script>", html, re.S)
    if style:
        (dest / "css").mkdir(exist_ok=True)
        (dest / "css" / "style.css").write_text(style.group(1).strip("\n") + "\n", encoding="utf-8")
        html = html.replace(style.group(0), '<link rel="stylesheet" href="css/style.css">')
    if script:
        (dest / "js").mkdir(exist_ok=True)
        (dest / "js" / "app.js").write_text(script.group(1).strip("\n") + "\n", encoding="utf-8")
        html = html.replace(script.group(0), '<script src="js/app.js"></script>')
    index.write_text(html, encoding="utf-8")
    print("נפרס אל", dest)


if __name__ == "__main__":
    main()
