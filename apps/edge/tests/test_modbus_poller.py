from __future__ import annotations

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import respx
from httpx import Client, Response

from jazzu_edge.config import (
    EdgeConfig, ModbusMeter, ModbusPollerConfig, ModbusRegister, SyncConfig,
)
from jazzu_edge.modbus import ModbusPoller, MeterReader, decode_register
from jazzu_edge.sync import CloudClient


class FakeReader(MeterReader):
    def __init__(self, mapping: dict[tuple[str, int, int], list[int]]) -> None:
        self._m = mapping
        self.calls: list[tuple[str, int, int, int]] = []

    def read_totaliser(self, host_or_port: str, unit_id: int, address: int, words_needed: int) -> list[int]:
        self.calls.append((host_or_port, unit_id, address, words_needed))
        return self._m[(host_or_port, unit_id, address)]


def test_decode_register_float32_big_endian() -> None:
    # 6742.0 as IEEE 754 big-endian float32 → bytes 0x45, 0xD2, 0xB0, 0x00 → words 0x45D2 0xB000
    assert decode_register([0x45D2, 0xB000], "float32") == 6742.0
    assert decode_register([0x0000, 0x002A], "uint32") == 42
    assert decode_register([7], "uint16") == 7.0


@respx.mock
def test_tick_once_reads_meters_and_posts_batch(tmp_path: Path) -> None:
    cfg = EdgeConfig(
        modbus_poller=ModbusPollerConfig(
            enabled=True,
            poll_interval_s=60,
            meters=[
                ModbusMeter(
                    id="if02_kwh", type="electrical", plant_code="SRK",
                    protocol="modbus_tcp", host="10.20.30.41", port=502, unit_id=1,
                    totaliser_register=ModbusRegister(address=40001, type="float32", scale=1.0),
                    unit="kWh",
                ),
            ],
        ),
        sync=SyncConfig(
            cloud_base_url="http://cloud.test/api/v1",
            edge_site="srk", actor_emp_id="svc:edge-srk",
            timeout_s=2.0, max_retries=1,
        ),
    )
    reader = FakeReader({("10.20.30.41:502", 1, 40001): [0x45D2, 0xB000]})  # → 6742 kWh
    route = respx.post("http://cloud.test/api/v1/energy/samples").mock(
        return_value=Response(202, json={"received": 1, "inserted": 1}),
    )
    client = CloudClient(
        cfg.sync,
        client=Client(base_url=cfg.sync.cloud_base_url,
                      headers={"x-actor-emp-id": cfg.sync.actor_emp_id}),
    )
    fixed_now = datetime(2026, 4, 22, 9, 2, 0, tzinfo=timezone.utc)
    poller = ModbusPoller(cfg.modbus_poller, client, reader, clock=lambda: fixed_now)

    sent = poller.tick_once()
    assert sent == 1
    assert route.called
    payload = route.calls[0].request.read().decode()
    assert '"meterId":"if02_kwh"' in payload or '"meterId": "if02_kwh"' in payload
    assert '"value":6742' in payload or '"value": 6742' in payload
    client.close()


def test_no_modbus_writes_anywhere_in_edge_src() -> None:
    """R8 — the edge agent must never write to PLCs.

    Static check: forbid `client.write_register`, `write_registers`,
    `write_coil`, `write_coils` anywhere under apps/edge/src.
    """
    src = Path(__file__).resolve().parents[1] / "src"
    forbidden = re.compile(r"\bwrite_(register|registers|coil|coils)\b")
    offenders: list[str] = []
    for f in src.rglob("*.py"):
        for i, line in enumerate(f.read_text(encoding="utf-8").splitlines(), start=1):
            if forbidden.search(line):
                offenders.append(f"{f.relative_to(src)}:{i}: {line.strip()}")
    assert not offenders, "R8 violated — write_* found in edge source:\n" + "\n".join(offenders)
