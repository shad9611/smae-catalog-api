#!/usr/bin/env python3
"""Read-only XLSX inspector using only the Python standard library."""

from __future__ import annotations

import argparse
import json
import re
import sys
import zipfile
from pathlib import Path
from xml.etree import ElementTree as ET

MAIN_NS = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
DOC_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships"
NS = {"main": MAIN_NS, "r": DOC_REL_NS, "rel": PKG_REL_NS}


def column_number(reference: str) -> int:
    letters = re.match(r"[A-Z]+", reference.upper())
    if not letters:
        return 0
    value = 0
    for char in letters.group(0):
        value = value * 26 + ord(char) - 64
    return value


def cell_value(cell: ET.Element, shared_strings: list[str]) -> str | None:
    cell_type = cell.attrib.get("t")
    if cell_type == "inlineStr":
        return "".join(node.text or "" for node in cell.findall(".//main:t", NS))
    value = cell.find("main:v", NS)
    if value is None:
        return None
    raw = value.text or ""
    if cell_type == "s":
        try:
            return shared_strings[int(raw)]
        except (ValueError, IndexError):
            return raw
    if cell_type == "b":
        return "TRUE" if raw == "1" else "FALSE"
    return raw


def inspect(path: Path, sample_rows: int) -> dict:
    with zipfile.ZipFile(path) as archive:
        names = set(archive.namelist())
        workbook = ET.fromstring(archive.read("xl/workbook.xml"))
        relationships = ET.fromstring(archive.read("xl/_rels/workbook.xml.rels"))
        targets = {
            item.attrib["Id"]: item.attrib["Target"]
            for item in relationships.findall("rel:Relationship", NS)
        }
        shared_strings: list[str] = []
        if "xl/sharedStrings.xml" in names:
            shared_root = ET.fromstring(archive.read("xl/sharedStrings.xml"))
            shared_strings = [
                "".join(node.text or "" for node in item.findall(".//main:t", NS))
                for item in shared_root.findall("main:si", NS)
            ]

        sheets = []
        for sheet in workbook.findall("main:sheets/main:sheet", NS):
            title = sheet.attrib["name"]
            relationship_id = sheet.attrib[f"{{{DOC_REL_NS}}}id"]
            target = targets[relationship_id]
            worksheet_path = target.lstrip("/") if target.startswith("/") else f"xl/{target}"
            worksheet_path = str(Path("xl") / worksheet_path) if not worksheet_path.startswith("xl/") else worksheet_path
            if worksheet_path not in names:
                raise ValueError(f"No se encontró el XML de la hoja {title}: {worksheet_path}")

            root = ET.fromstring(archive.read(worksheet_path))
            dimension_node = root.find("main:dimension", NS)
            dimension = dimension_node.attrib.get("ref") if dimension_node is not None else None
            rows = []
            non_empty_rows = 0
            max_column = 0
            max_row = 0

            for row in root.findall("main:sheetData/main:row", NS):
                row_number = int(row.attrib.get("r", "0"))
                cells = []
                for cell in row.findall("main:c", NS):
                    reference = cell.attrib.get("r", "")
                    value = cell_value(cell, shared_strings)
                    if value is None or value == "":
                        continue
                    cells.append({
                        "cell": reference,
                        "column": column_number(reference),
                        "value": value,
                        "formula": (cell.find("main:f", NS).text if cell.find("main:f", NS) is not None else None),
                    })
                    max_column = max(max_column, column_number(reference))
                if cells:
                    non_empty_rows += 1
                    max_row = max(max_row, row_number)
                    if len(rows) < sample_rows:
                        rows.append({"row": row_number, "cells": cells})

            merges = root.find("main:mergeCells", NS)
            merged_ranges = [
                item.attrib["ref"] for item in merges.findall("main:mergeCell", NS)
            ] if merges is not None else []
            sheets.append({
                "name": title,
                "dimension": dimension,
                "nonEmptyRows": non_empty_rows,
                "maxRow": max_row,
                "maxColumn": max_column,
                "mergedRanges": merged_ranges[:30],
                "sampleRows": rows,
            })

        return {
            "file": path.name,
            "sizeBytes": path.stat().st_size,
            "sheets": sheets,
        }


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspecciona un XLSX SMAE sin modificarlo.")
    parser.add_argument("workbook", type=Path)
    parser.add_argument("--sample-rows", type=int, default=12)
    args = parser.parse_args()

    if not args.workbook.is_file():
        print(f"ERROR: no existe el archivo: {args.workbook}", file=sys.stderr)
        return 2
    if args.sample_rows < 1 or args.sample_rows > 100:
        print("ERROR: --sample-rows debe estar entre 1 y 100.", file=sys.stderr)
        return 2

    try:
        print(json.dumps(inspect(args.workbook, args.sample_rows), ensure_ascii=False, indent=2))
    except (OSError, zipfile.BadZipFile, KeyError, ValueError, ET.ParseError) as error:
        print(f"ERROR al inspeccionar XLSX: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
