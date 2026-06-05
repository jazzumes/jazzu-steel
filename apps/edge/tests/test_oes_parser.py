from __future__ import annotations

from pathlib import Path

import pytest

from jazzu_edge.config import OesInstrumentConfig
from jazzu_edge.oes.parser import OesParseError, parse_csv

BRUKER_INSTR = OesInstrumentConfig(
    instrument_id="bruker_q4_18_4412",
    element_columns={"C": "C", "Mn": "Mn", "Si": "Si", "S": "S",
                     "P": "P", "Cu": "Cu", "Cr": "Cr", "Ni": "Ni", "Mo": "Mo"},
)

CSV_HEALTHY = (
    "Sample ID,Date,Time,Method,C,Mn,Si,S,P,Cu,Cr,Ni,Mo\n"
    "S2,22/04/2026,14:18:42,Fe-LowAlloy,0.228,0.758,0.182,0.042,0.038,0.21,0.11,0.08,0.02\n"
)


def _write(tmp_path: Path, name: str, content: str) -> Path:
    p = tmp_path / name
    p.write_text(content, encoding="utf-8")
    return p


def test_parses_bruker_q4_csv_with_filename_heat(tmp_path: Path) -> None:
    f = _write(tmp_path, "S2-HT-SRK-20260422-007.csv", CSV_HEALTHY)
    [payload] = parse_csv(f, BRUKER_INSTR, edge_site="srk")
    assert payload["heat_no"] == "HT-SRK-20260422-007"
    assert payload["sample_no"] == "S2"
    assert payload["instrument_id"] == "bruker_q4_18_4412"
    assert payload["edge_site"] == "srk"
    assert payload["elements"]["C"] == 0.228
    assert payload["elements"]["S"] == 0.042
    # IST offset preserved
    assert payload["sampled_at"].endswith("+05:30")


def test_unmatched_filename_yields_unassigned(tmp_path: Path) -> None:
    f = _write(tmp_path, "random_name.csv", CSV_HEALTHY)
    [payload] = parse_csv(f, BRUKER_INSTR, edge_site="srk")
    # heat_no None — chemist will attach via tablet
    assert payload["heat_no"] is None


def test_zero_element_columns_raises(tmp_path: Path) -> None:
    bad_instr = OesInstrumentConfig(
        instrument_id="bruker_q4_18_4412",
        element_columns={"C": "Carbon"},  # no "Carbon" column in CSV
    )
    f = _write(tmp_path, "S2-HT-SRK-20260422-007.csv", CSV_HEALTHY)
    with pytest.raises(OesParseError):
        parse_csv(f, bad_instr, edge_site="srk")


def test_non_numeric_element_value_skipped(tmp_path: Path) -> None:
    csv = (
        "Sample ID,Date,Time,Method,C,Mn,S\n"
        "S1,22/04/2026,14:00:00,Fe-LowAlloy,0.20,??,0.040\n"
    )
    f = _write(tmp_path, "S1-HT-SRK-20260422-007.csv", csv)
    instr = OesInstrumentConfig(
        instrument_id="x",
        element_columns={"C": "C", "Mn": "Mn", "S": "S"},
    )
    [payload] = parse_csv(f, instr, edge_site="srk")
    assert "Mn" not in payload["elements"]
    assert payload["elements"]["C"] == 0.20
    assert payload["elements"]["S"] == 0.040
