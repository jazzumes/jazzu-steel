"""Polls each configured meter once per `poll_interval_s` and ships the
totaliser readings to the cloud as energy_samples (spec.md §3.5 / §4.2).

Read-only (R8). Failures on individual meters are logged and the next
tick continues — better to lose one meter for a minute than to crash
the poller and lose them all.
"""

from __future__ import annotations

import logging
import threading
import time
from datetime import datetime, timezone
from typing import Callable

from ..config import ModbusMeter, ModbusPollerConfig
from ..sync import CloudClient
from .reader import MeterReader, decode_register

log = logging.getLogger(__name__)


class ModbusPoller:
    def __init__(
        self,
        cfg: ModbusPollerConfig,
        client: CloudClient,
        reader: MeterReader,
        clock: Callable[[], datetime] = lambda: datetime.now(tz=timezone.utc),
    ) -> None:
        self._cfg = cfg
        self._client = client
        self._reader = reader
        self._clock = clock
        self._stop = threading.Event()
        self._thread: threading.Thread | None = None

    def start(self) -> None:
        if not self._cfg.enabled:
            log.info("modbus_poller disabled in config — skipping")
            return
        log.info("modbus_poller starting (%d meters, %ds interval)",
                 len(self._cfg.meters), self._cfg.poll_interval_s)
        self._thread = threading.Thread(target=self._run, name="modbus_poller", daemon=True)
        self._thread.start()

    def stop(self) -> None:
        self._stop.set()
        if self._thread:
            self._thread.join(timeout=5)

    def _run(self) -> None:
        while not self._stop.is_set():
            t0 = time.time()
            try:
                self.tick_once()
            except Exception as exc:  # noqa: BLE001
                log.error("poller tick failed: %s", exc)
            elapsed = time.time() - t0
            sleep_for = max(0.0, self._cfg.poll_interval_s - elapsed)
            self._stop.wait(sleep_for)

    # ── public for tests ─────────────────────────────────────────────────

    def tick_once(self) -> int:
        """Read every meter once, batch, ship. Returns # samples sent."""
        now = self._clock()
        samples: list[dict] = []
        for meter in self._cfg.meters:
            try:
                value = self._read_meter(meter)
            except Exception as exc:  # noqa: BLE001
                log.warning("meter %s read failed: %s", meter.id, exc)
                continue
            samples.append({
                "time": now.isoformat(),
                "plantCode": meter.plant_code,
                "meterId": meter.id,
                "meterType": meter.type,
                "value": value,
                "unit": meter.unit,
                "quality": "ok",
            })
        if not samples:
            return 0
        try:
            self._client.post_energy_samples(samples)
            log.info("posted %d energy samples", len(samples))
        except Exception as exc:  # noqa: BLE001
            # On failure we drop the batch — the next tick re-reads the
            # totaliser, which is monotonic, so we don't lose information.
            log.error("energy ingest failed (%d samples dropped): %s", len(samples), exc)
        return len(samples)

    def _read_meter(self, meter: ModbusMeter) -> float:
        host_or_port: str
        if meter.protocol == "modbus_tcp":
            if not meter.host or meter.port is None:
                raise ValueError(f"meter {meter.id}: tcp requires host + port")
            host_or_port = f"{meter.host}:{meter.port}"
        else:
            if not meter.serial_port:
                raise ValueError(f"meter {meter.id}: rtu requires serial_port")
            host_or_port = meter.serial_port

        reg = meter.totaliser_register
        words_needed = 2 if reg.type in ("uint32", "float32") else 1
        words = self._reader.read_totaliser(host_or_port, meter.unit_id, reg.address, words_needed)
        raw = decode_register(words, reg.type)
        return raw * reg.scale
