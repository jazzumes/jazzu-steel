"""Pydantic config models for the edge gateway.

Loaded from a YAML file; YAML is small and human-editable on the
plant box. Per-instrument element mapping (and per-meter Modbus
register layout) lives here so a new OES brand or PLC vendor only
needs a config tweak (spec.md §9 risk).
"""

from __future__ import annotations

from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, Field


class OesInstrumentConfig(BaseModel):
    instrument_id: str          # e.g. bruker_q4_18_4412
    element_columns: dict[str, str] = Field(default_factory=dict)
    filename_pattern: str = r"(?P<sample_no>S\d+)-(?P<heat_no>HT-[A-Z]{3}-\d{8}-\d{3,})"


class OesWatcherConfig(BaseModel):
    enabled: bool = True
    watch_dir: Path
    archive_dir: Path | None = None
    instrument: OesInstrumentConfig


# ─── Modbus (M4) ──────────────────────────────────────────────────────────

class ModbusRegister(BaseModel):
    """A single holding-register or input-register read.

    Pulkit's Schneider PM-series + L&T Vega meters expose totalisers
    as 32-bit floats spanning two registers. spec.md §4.2 example:
        registers:
          kwh_total: { address: 40001, type: float32, scale: 1.0 }
    """
    address: int
    type: Literal["uint16", "uint32", "float32"] = "float32"
    scale: float = 1.0


class ModbusMeter(BaseModel):
    id: str                                       # if02_kwh, rhf_oil_flow, mill_kwh
    type: Literal["electrical", "oil", "biomass"]
    plant_code: str = "SRK"
    protocol: Literal["modbus_tcp", "modbus_rtu"]
    host: str | None = None                       # tcp only
    port: int | None = None                       # tcp only
    serial_port: str | None = None                # rtu only ("/dev/ttyUSB0")
    baud: int = 9600
    unit_id: int = 1
    totaliser_register: ModbusRegister
    unit: Literal["kWh", "L", "kg"] = "kWh"


class ModbusPollerConfig(BaseModel):
    enabled: bool = True
    poll_interval_s: int = 60                     # spec.md §4.2
    flush_batch_size: int = 100
    meters: list[ModbusMeter] = Field(default_factory=list)


# ─── Sync (cloud client) ──────────────────────────────────────────────────

class SyncConfig(BaseModel):
    cloud_base_url: str
    edge_site: str
    actor_emp_id: str = "svc:edge"
    timeout_s: float = 10.0
    max_retries: int = 5


class EdgeConfig(BaseModel):
    oes_watcher: OesWatcherConfig | None = None
    modbus_poller: ModbusPollerConfig | None = None
    sync: SyncConfig


def load_config(path: str | Path) -> EdgeConfig:
    raw = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    return EdgeConfig.model_validate(raw)
