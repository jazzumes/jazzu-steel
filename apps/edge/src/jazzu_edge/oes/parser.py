"""Parses an OES CSV export into a Jazzu spectro_ingest payload.

Bruker Q4 typical layout (spec.md §4.1):
    Sample ID,Date,Time,Method,C,Mn,Si,S,P,Cu,Cr,Ni,Mo

Other instruments differ in column ordering AND naming — that's why the
mapping lives in OesInstrumentConfig.element_columns. Date/time format
varies too (DD/MM/YYYY vs MM/DD/YYYY); we accept both.
"""

from __future__ import annotations

import csv
import re
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import Any

from ..config import OesInstrumentConfig

IST = timezone(timedelta(hours=5, minutes=30))


class OesParseError(Exception):
    pass


def _parse_date_time(date_s: str, time_s: str) -> datetime:
    date_s = date_s.strip()
    time_s = time_s.strip()
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%m/%d/%Y"):
        try:
            d = datetime.strptime(date_s, fmt).date()
            break
        except ValueError:
            continue
    else:
        raise OesParseError(f"unrecognised date format: {date_s!r}")
    try:
        t = datetime.strptime(time_s, "%H:%M:%S").time()
    except ValueError as exc:
        raise OesParseError(f"unrecognised time format: {time_s!r}") from exc
    return datetime.combine(d, t, tzinfo=IST)


def _normalise_header(h: str) -> str:
    return h.strip().replace(" ", "").replace("%", "").lower()


def _filename_match(file_path: Path, pattern: str) -> tuple[str | None, str | None]:
    """Returns (heat_no, sample_no) if the filename matches; else (None, None).

    Heat-association is from filename (or chemist tablet selection) — never
    by time alone. spec.md §4.1.
    """
    m = re.search(pattern, file_path.stem)
    if not m:
        return None, None
    return m.group("heat_no"), m.group("sample_no")


def parse_csv(
    file_path: Path, instrument: OesInstrumentConfig, edge_site: str
) -> list[dict[str, Any]]:
    """Returns one ingest payload per row in the CSV (typically one row).

    The payload matches packages/shared spectroIngestSchema:
        { edge_site, heat_no, sample_no, sampled_at, instrument_id,
          elements: { C, Mn, ... }, raw_file_s3_key? }
    """
    rows = list(csv.DictReader(file_path.read_text(encoding="utf-8").splitlines()))
    if not rows:
        return []

    # Build a normalised → original header map so element column names
    # like "C %" or " mn" still map to "C" / "Mn".
    sample_headers = {_normalise_header(h): h for h in rows[0].keys()}

    # Resolve each Jazzu element symbol → actual CSV column.
    resolved: dict[str, str] = {}
    for jazzu_sym, csv_col in instrument.element_columns.items():
        norm = _normalise_header(csv_col)
        if norm not in sample_headers:
            # Skip silently — instruments often miss a column on a given burn.
            continue
        resolved[jazzu_sym] = sample_headers[norm]

    if not resolved:
        raise OesParseError(
            f"no element columns matched config for instrument {instrument.instrument_id}"
        )

    fn_heat, fn_sample = _filename_match(file_path, instrument.filename_pattern)

    out: list[dict[str, Any]] = []
    for row in rows:
        sample_no = (row.get("Sample ID") or row.get("sample_id") or fn_sample or "S?").strip()
        # Allow filename to override the in-row sample id.
        if fn_sample:
            sample_no = fn_sample

        try:
            sampled_at = _parse_date_time(
                row.get("Date") or row.get("date") or "",
                row.get("Time") or row.get("time") or "",
            )
        except OesParseError:
            sampled_at = datetime.now(tz=IST)

        elements: dict[str, float] = {}
        for jazzu_sym, csv_col in resolved.items():
            raw = (row.get(csv_col) or "").strip()
            if not raw:
                continue
            try:
                elements[jazzu_sym] = float(raw)
            except ValueError:
                continue

        if not elements:
            raise OesParseError(f"row produced zero numeric element values: {row!r}")

        payload: dict[str, Any] = {
            "edge_site": edge_site,
            "heat_no": fn_heat,            # null if no filename match — chemist will attach later
            "sample_no": sample_no,
            "sampled_at": sampled_at.isoformat(),
            "instrument_id": instrument.instrument_id,
            "elements": elements,
        }
        out.append(payload)
    return out
