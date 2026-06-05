"""Run the OES file-watcher.

Usage:
    python -m jazzu_edge.cli.oes_watcher --config /etc/jazzu/edge.yaml

This is the entrypoint the systemd unit (M6) execs.
"""

from __future__ import annotations

import argparse
import logging
import signal
import sys
import time

from ..config import load_config
from ..oes import OesWatcher
from ..otel import init_otel
from ..sync import CloudClient


def main() -> int:
    parser = argparse.ArgumentParser(description="Jazzu OES Bridge Agent (file-watcher mode)")
    parser.add_argument("--config", required=True, help="path to edge YAML config")
    parser.add_argument("--log-level", default="INFO")
    args = parser.parse_args()

    logging.basicConfig(
        level=args.log_level,
        format="%(asctime)s %(levelname)s %(name)s: %(message)s",
    )
    log = logging.getLogger("jazzu_edge.cli.oes_watcher")

    init_otel("jazzu-edge-oes")
    cfg = load_config(args.config)
    if cfg.oes_watcher is None:
        log.error("oes_watcher not configured")
        return 2

    client = CloudClient(cfg.sync)
    watcher = OesWatcher(cfg.oes_watcher, client, edge_site=cfg.sync.edge_site)
    watcher.start()

    stop = False
    def _on_signal(_sig, _frm):
        nonlocal stop
        stop = True
    signal.signal(signal.SIGINT, _on_signal)
    signal.signal(signal.SIGTERM, _on_signal)

    log.info("oes_watcher started — waiting for events")
    try:
        while not stop:
            time.sleep(1.0)
    finally:
        watcher.stop()
        client.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
