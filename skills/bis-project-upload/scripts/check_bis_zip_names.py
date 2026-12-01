#!/usr/bin/env python3
"""Validate BIS Buvprojekts ZIP file names before upload."""

from __future__ import annotations

import argparse
import json
import re
import sys
import zipfile
from dataclasses import asdict, dataclass
from pathlib import Path


MARKAS = {
    "AA",
    "AAT",
    "AMI",
    "AR",
    "AS",
    "AVK-A",
    "AVK-K",
    "AVK-V",
    "BA",
    "BAA",
    "BK",
    "DN",
    "DOP",
    "DT",
    "DVP",
    "DZK",
    "EL",
    "ELT",
    "ES-P",
    "ESS",
    "ESS-CI",
    "ESS-DA",
    "ESS-PK",
    "ESS-AS",
    "ESS-TK",
    "ESS-VAS",
    "ESS-VN",
    "EST",
    "FF",
    "GA",
    "GAT",
    "GI",
    "GP",
    "HB",
    "HI",
    "IE",
    "IN",
    "IS",
    "KK",
    "KT",
    "LKT",
    "MK",
    "MS",
    "MUK",
    "PK",
    "SA",
    "SAT",
    "SC",
    "SCB",
    "SK",
    "SM",
    "SP",
    "T",
    "TAA",
    "TI",
    "TN",
    "TS-CD",
    "TS-L",
    "UAS",
    "UATS",
    "UK",
    "UKT",
    "UN",
    "UPP",
    "UR",
    "VAP",
    "VI",
    "ZP",
}

WINDOWS_INVALID = re.compile(r'[<>:"/\\|?*\x00-\x1F]')
ALLOWED_STRICT_EXTENSIONS = {".pdf", ".dwg", ".dgn", ".ifc"}


@dataclass
class Result:
    path: str
    ok: bool
    separator: str | None
    number: str | None
    marka: str | None
    revision: str | None
    title: str | None
    original_number: str | None
    warnings: list[str]
    errors: list[str]


def iter_paths(target: Path) -> list[str]:
    if target.is_dir():
        return sorted(str(path.relative_to(target)) for path in target.rglob("*") if path.is_file())
    if target.is_file() and target.suffix.lower() == ".zip":
        with zipfile.ZipFile(target) as archive:
            return sorted(name for name in archive.namelist() if not name.endswith("/"))
    if target.is_file():
        return [target.name]
    raise FileNotFoundError(target)


def split_tail(tail: str, separator: str) -> tuple[str, str | None]:
    title = tail.strip()
    original = None
    if separator in tail:
        title, original = [part.strip() for part in tail.rsplit(separator, 1)]
    return title, original


def parse_stem(stem: str, separator: str) -> tuple[str, str, str, str, str | None] | None:
    if separator == "_":
        parts = stem.split(separator, 3)
        if len(parts) < 4:
            return None
        number, marka, revision, tail = [part.strip() for part in parts]
        title, original = split_tail(tail, separator)
        return number, marka.upper(), revision, title, original

    number, sep, remainder = stem.partition("-")
    if not sep or not remainder:
        return None

    # Dash format is ambiguous for marks such as AVK-A and ESS-TK. Match the
    # longest known mark first, then parse revision and title.
    for marka in sorted(MARKAS, key=len, reverse=True):
        prefix = f"{marka}-"
        if remainder.upper().startswith(prefix):
            after_marka = remainder[len(prefix) :]
            revision, rev_sep, tail = after_marka.partition("-")
            if not rev_sep:
                return None
            title, original = split_tail(tail, separator)
            return number.strip(), marka, revision.strip(), title, original

    parts = stem.split(separator, 3)
    if len(parts) < 4:
        return None
    number, marka, revision, tail = [part.strip() for part in parts]
    title, original = split_tail(tail, separator)
    return number, marka.upper(), revision, title, original


def validate_name(path_name: str, preferred_separator: str, strict_extensions: bool) -> Result:
    path = Path(path_name)
    stem = path.stem
    suffix = path.suffix.lower()
    warnings: list[str] = []
    errors: list[str] = []

    if len(Path(path_name).parts) > 1:
        warnings.append("File is in a nested folder; BIS ZIP import is safest with files at ZIP root.")

    if strict_extensions and suffix not in ALLOWED_STRICT_EXTENSIONS:
        errors.append(f"Extension {suffix or '<none>'} is outside the strict allowed list.")

    if WINDOWS_INVALID.search(path.name):
        errors.append("Filename contains characters invalid on Windows.")

    separators = {"underscore": "_", "dash": "-", "auto": None}
    wanted = separators[preferred_separator]
    candidates = [wanted] if wanted else ["_", "-"]

    parsed = None
    used_separator = None
    for sep in candidates:
        parsed = parse_stem(stem, sep)
        if parsed:
            used_separator = sep
            break

    if not parsed:
        errors.append("Name does not match NUMURS_MARKA_REVIZIJA_LAPAS NOSAUKUMS format.")
        return Result(path_name, False, None, None, None, None, None, None, warnings, errors)

    number, marka, revision, title, original = parsed

    if preferred_separator != "auto" and used_separator != wanted:
        errors.append(f"Filename does not use requested separator {wanted!r}.")

    if not number:
        errors.append("NUMURS is empty.")
    if not re.fullmatch(r"[A-Za-z0-9.]+", number):
        warnings.append("NUMURS contains unusual characters; use a simple number/code when possible.")

    if not marka:
        errors.append("MARKA is empty.")
    elif marka not in MARKAS:
        errors.append(f"Unknown MARKA {marka!r}; confirm it or add a project-specific custom mark.")

    if not revision:
        errors.append("REVIZIJA is empty.")

    if not title:
        errors.append("LAPAS NOSAUKUMS is empty.")

    if used_separator and used_separator in title:
        warnings.append("Title contains the selected separator; BIS may split fields incorrectly.")

    if original and used_separator and used_separator in original:
        warnings.append("Original number contains the selected separator; BIS may split fields incorrectly.")

    return Result(path_name, not errors, used_separator, number, marka, revision, title, original, warnings, errors)


def main() -> int:
    parser = argparse.ArgumentParser(description="Validate BIS Buvprojekts ZIP filenames.")
    parser.add_argument("target", help="Folder, ZIP file, or single file to validate.")
    parser.add_argument(
        "--format",
        choices=["auto", "underscore", "dash"],
        default="auto",
        help="Expected BIS filename separator.",
    )
    parser.add_argument(
        "--strict-extensions",
        action="store_true",
        help="Fail files outside .pdf, .dwg, .dgn, .ifc.",
    )
    parser.add_argument("--json", action="store_true", help="Print machine-readable JSON.")
    args = parser.parse_args()

    target = Path(args.target)
    try:
        names = iter_paths(target)
    except Exception as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    results = [validate_name(name, args.format, args.strict_extensions) for name in names]
    ok = all(result.ok for result in results)

    if args.json:
        print(json.dumps([asdict(result) for result in results], ensure_ascii=False, indent=2))
    else:
        for result in results:
            status = "OK" if result.ok else "FAIL"
            print(f"{status}: {result.path}")
            if result.separator:
                print(
                    f"  parsed: number={result.number} marka={result.marka} "
                    f"revision={result.revision} title={result.title}"
                )
                if result.original_number:
                    print(f"  original_number={result.original_number}")
            for warning in result.warnings:
                print(f"  WARNING: {warning}")
            for error in result.errors:
                print(f"  ERROR: {error}")
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
