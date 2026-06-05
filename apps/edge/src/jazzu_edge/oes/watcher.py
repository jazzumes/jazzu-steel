"""Watches a folder for new OES exports and ships them to the cloud.

Long-running service — invoked from the systemd unit on the edge box.
Also exposed as a CLI for local dev: see jazzu_edge.cli.oes.

R8: read-only. Even though the agent is on the IT zone (not OT), it
explicitly only reads files, never writes back to instrument folders.
"""

from __future__ import annotations

import logging
import shutil
import threading
import time
from pathlib import Path
from typing import Callable

from watchdog.events import FileSystemEvent, FileSystemEventHandler
from watchdog.observers import Observer

from ..config import OesWatcherConfig
from ..sync import CloudClient
from .parser import OesParseError, parse_csv

log = logging.getLogger(__name__)


class OesWatcher:
    def __init__(
        self,
        cfg: OesWatcherConfig,
        client: CloudClient,
        edge_site: str,
        on_uploaded: Callable[[Path, dict], None] | None = None,
    ) -> None:
        self._cfg = cfg
        self._client = client
        self._edge_site = edge_site
        self._on_uploaded = on_uploaded
        self._observer: Observer | None = None

    # ── public API ────────────────────────────────────────────────────────

    def start(self) -> None:
        if not self._cfg.enabled:
            log.info("oes_watcher disabled in config — skipping")
            return
        watch_dir = self._cfg.watch_dir.resolve()
        watch_dir.mkdir(parents=True, exist_ok=True)
        log.info("watching %s for OES exports (instrument=%s)",
                 watch_dir, self._cfg.instrument.instrument_id)
        # Process any files already present at startup (recovery after restart).
        for existing in sorted(watch_dir.glob("*.csv")):
            self._handle(existing)

        handler = _Handler(self._handle)
        self._observer = Observer()
        self._observer.schedule(handler, str(watch_dir), recursive=False)
        self._observer.start()

    def stop(self) -> None:
        if self._observer:
            self._observer.stop()
            self._observer.join(timeout=5)

    # ── internals ─────────────────────────────────────────────────────────

    def _handle(self, file_path: Path) -> None:
        if file_path.suffix.lower() not in {".csv", ".txt"}:
            return
        # Wait briefly for the writer to finish (some OES tools write in chunks).
        _wait_until_stable(file_path)
        try:
            payloads = parse_csv(file_path, self._cfg.instrument, self._edge_site)
        except OesParseError as exc:
            log.error("parse failed for %s: %s", file_path.name, exc)
            return
        if not payloads:
            log.warning("no rows parsed from %s", file_path.name)
            return

        for payload in payloads:
            try:
                resp = self._client.post_spectro_ingest(payload)
                log.info("ingested %s sample=%s heat=%s verdict=%s",
                         file_path.name, payload.get("sample_no"),
                         payload.get("heat_no"), resp.get("verdict"))
                if self._on_uploaded:
                    self._on_uploaded(file_path, resp)
            except Exception as exc:  # noqa: BLE001
                log.error("upload failed for %s: %s — leaving file in place for retry",
                          file_path.name, exc)
                return

        # Move to archive on success so we don't re-upload.
        if self._cfg.archive_dir:
            archive = self._cfg.archive_dir.resolve()
            archive.mkdir(parents=True, exist_ok=True)
            shutil.move(str(file_path), archive / file_path.name)


class _Handler(FileSystemEventHandler):
    def __init__(self, callback: Callable[[Path], None]) -> None:
        self._callback = callback
        self._lock = threading.Lock()

    def on_created(self, event: FileSystemEvent) -> None:
        if event.is_directory:
            return
        with self._lock:
            self._callback(Path(event.src_path))


def _wait_until_stable(path: Path, *, attempts: int = 5, interval: float = 0.2) -> None:
    """Wait until the file size stops changing — handles partial writes."""
    last_size = -1
    for _ in range(attempts):
        try:
            size = path.stat().st_size
        except FileNotFoundError:
            return
        if size == last_size and size > 0:
            return
        last_size = size
        time.sleep(interval)
