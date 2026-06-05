from __future__ import annotations

import threading
import time
from pathlib import Path

import respx
from httpx import Client, Response

from jazzu_edge.config import (
    EdgeConfig, OesInstrumentConfig, OesWatcherConfig, SyncConfig,
)
from jazzu_edge.oes import OesWatcher
from jazzu_edge.sync import CloudClient

CSV_HEALTHY = (
    "Sample ID,Date,Time,Method,C,Mn,Si,S,P\n"
    "S2,22/04/2026,14:18:42,Fe-LowAlloy,0.228,0.758,0.182,0.042,0.038\n"
)


@respx.mock
def test_drop_csv_triggers_post(tmp_path: Path) -> None:
    watch_dir = tmp_path / "in"
    archive_dir = tmp_path / "archive"
    watch_dir.mkdir()

    cfg = EdgeConfig(
        oes_watcher=OesWatcherConfig(
            enabled=True,
            watch_dir=watch_dir,
            archive_dir=archive_dir,
            instrument=OesInstrumentConfig(
                instrument_id="bruker_q4_18_4412",
                element_columns={"C": "C", "Mn": "Mn", "Si": "Si", "S": "S", "P": "P"},
            ),
        ),
        sync=SyncConfig(
            cloud_base_url="http://cloud.test/api/v1",
            edge_site="srk",
            actor_emp_id="svc:edge",
            timeout_s=2.0,
            max_retries=1,
        ),
    )
    route = respx.post("http://cloud.test/api/v1/spectro/ingest").mock(
        return_value=Response(202, json={"verdict": "ok", "id": "1"})
    )

    # Use respx-mounted httpx.Client so request capture works.
    http = Client(base_url=cfg.sync.cloud_base_url, headers={"x-actor-emp-id": cfg.sync.actor_emp_id})
    client = CloudClient(cfg.sync, client=http)

    received: list[dict] = []
    watcher = OesWatcher(
        cfg.oes_watcher, client, edge_site=cfg.sync.edge_site,
        on_uploaded=lambda _path, resp: received.append(resp),
    )
    watcher.start()
    try:
        # Drop the file
        target = watch_dir / "S2-HT-SRK-20260422-007.csv"
        target.write_text(CSV_HEALTHY, encoding="utf-8")

        # Wait for the watcher to pick it up (max ~2s)
        deadline = time.time() + 2.0
        while time.time() < deadline and not received:
            time.sleep(0.05)
    finally:
        watcher.stop()
        client.close()

    assert route.called
    [request] = route.calls
    payload = request.request.read().decode()
    assert "HT-SRK-20260422-007" in payload
    assert '"S": 0.042' in payload or '"S":0.042' in payload
    # Archive moved
    assert (archive_dir / "S2-HT-SRK-20260422-007.csv").exists()
    assert not (watch_dir / "S2-HT-SRK-20260422-007.csv").exists()
