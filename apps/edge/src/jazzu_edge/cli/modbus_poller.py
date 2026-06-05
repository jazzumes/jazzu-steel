"""Run the Modbus energy poller.

Usage:
    python -m jazzu_edge.cli.modbus_poller --config /etc/jazzu/edge.yaml
"""

from __future__ import annotations

import argparse
import logging
import signal
import sys
import time

from ..config import load_config
from ..modbus import ModbusPoller, PymodbusReader
from ..otel import init_otel
from ..sync import CloudClient


def main() -> int:
    parser = argparse.ArgumentParser(description="Jazzu Modbus energy poller (read-only, R8)")
    parser.add_argument("--config", required=True)
    parser.add_argument("--log-level", default="INFO")
    args = parser.parse_args()

    logging.basicConfig(level=args.log_level,
                        format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    log = logging.getLogger("jazzu_edge.cli.modbus_poller")

    init_otel("jazzu-edge-modbus")
    cfg = load_config(args.config)
    if cfg.modbus_poller is None:
        log.error("modbus_poller not configured")
        return 2

    client = CloudClient(cfg.sync)
    poller = ModbusPoller(cfg.modbus_poller, client, PymodbusReader())
    poller.start()

    stop = False
    def _on_signal(_sig, _frm):
        nonlocal stop
        stop = True
    signal.signal(signal.SIGINT, _on_signal)
    signal.signal(signal.SIGTERM, _on_signal)

    log.info("modbus_poller started — polling every %ds", cfg.modbus_poller.poll_interval_s)
    try:
        while not stop:
            time.sleep(1.0)
    finally:
        poller.stop()
        client.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
