"""Read-only Modbus reader.

R8 — the edge never writes to PLCs. This module deliberately exposes
only `read_*` methods on the meter reader interface; we do not import
pymodbus's client.write_register / write_coil / write_registers methods
anywhere. A ruff `tidy-imports` rule enforces this at lint time
(see pyproject.toml).
"""

from __future__ import annotations

import logging
import struct
from abc import ABC, abstractmethod

# Holding registers in Modbus are 16-bit. Float32 / uint32 occupy two
# adjacent registers — we read both then decode by `type`.

log = logging.getLogger(__name__)


def decode_register(words: list[int], type_: str) -> float:
    if type_ == "uint16":
        return float(words[0])
    if type_ == "uint32":
        # big-endian word order is the Schneider/L&T default; flip if needed.
        return float((words[0] << 16) | words[1])
    if type_ == "float32":
        b = struct.pack(">HH", words[0], words[1])
        return float(struct.unpack(">f", b)[0])
    raise ValueError(f"unsupported register type: {type_}")


class MeterReader(ABC):
    @abstractmethod
    def read_totaliser(self, host_or_port: str, unit_id: int, address: int, words_needed: int) -> list[int]:
        """Read `words_needed` consecutive holding registers starting at `address`.

        Returns a list of 16-bit unsigned integers. Implementations MUST NOT
        expose any write capability.
        """


class PymodbusReader(MeterReader):
    """Production reader. Lazily imports pymodbus so the unit tests can
    run on machines without serial dongles."""

    def read_totaliser(self, host_or_port: str, unit_id: int, address: int, words_needed: int) -> list[int]:
        # NOTE: imports inline so the test suite (which uses a fake
        # reader) doesn't pull pymodbus when unavailable.
        from pymodbus.client import ModbusTcpClient  # noqa: PLC0415
        client = ModbusTcpClient(host_or_port.split(":")[0],
                                 port=int(host_or_port.split(":")[1]) if ":" in host_or_port else 502)
        try:
            client.connect()
            # Modbus addresses 4xxxx are holding registers offset by 40001.
            addr = address - 40001 if address >= 40001 else address
            rr = client.read_holding_registers(addr, count=words_needed, slave=unit_id)
            if rr.isError():
                raise RuntimeError(f"modbus read error at {address}: {rr}")
            return list(rr.registers)
        finally:
            client.close()
