"""Count IfcBuildingElementProxy entities in IFC (STEP) files, grouped by family name.

Usage:  py -3 count_ifc_proxies.py <file.ifc|folder> [more ...]
Reads the text directly (no ifcopenshell needed). Revit writes Name as 'Family:Type:Id'.
"""
import collections
import pathlib
import re
import sys

ENTITY = re.compile(r"^#\d+\s*=\s*IFCBUILDINGELEMENTPROXY\s*\((.*)\);\s*$", re.I)
STR = re.compile(r"'((?:[^']|'')*)'|\$|\*")


def attrs(body):
    """First few STEP attributes as strings ('' for $ / *)."""
    return [m.group(1) or "" for m in STR.finditer(body)][:5]


def decode(s):
    # IFC \X2\...\X0\ unicode escapes (Latvian diacritics etc.)
    return re.sub(r"\\X2\\([0-9A-F]+)\\X0\\",
                  lambda m: "".join(chr(int(m.group(1)[i:i + 4], 16)) for i in range(0, len(m.group(1)), 4)), s)


def count(path):
    fams = collections.Counter()
    buf = ""
    with open(path, encoding="utf-8", errors="replace") as fh:
        for line in fh:
            buf += line.strip()
            if not buf.endswith(";"):
                continue
            m = ENTITY.match(buf)
            buf = ""
            if m:
                a = attrs(m.group(1))
                name = decode(a[1] if len(a) > 1 else "")
                fams[name.split(":")[0] or "(no name)"] += 1
    return fams


def main(args):
    files = []
    for a in args:
        p = pathlib.Path(a)
        files += sorted(p.rglob("*.ifc")) if p.is_dir() else [p]
    for f in files:
        fams = count(f)
        print(f"{f.name}: {sum(fams.values())} proxies")
        for name, n in fams.most_common():
            print(f"  {n:5d}  {name}")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    main(sys.argv[1:])
