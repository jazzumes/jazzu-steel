"""Thin HTTP client for the Jazzu cloud API.

M2 added spectro ingest. M4 adds energy sample batching. Auth (mTLS
edge cert) lands in M6 — for now we just send the actor header.
"""

from __future__ import annotations

import logging
import time
from typing import Any

import httpx

from ..config import SyncConfig

log = logging.getLogger(__name__)


class CloudClient:
    def __init__(self, cfg: SyncConfig, client: httpx.Client | None = None) -> None:
        self._cfg = cfg
        self._client = client or httpx.Client(
            base_url=cfg.cloud_base_url,
            timeout=cfg.timeout_s,
            headers={"x-actor-emp-id": cfg.actor_emp_id},
        )

    def _post_with_retry(self, path: str, payload: dict[str, Any]) -> dict[str, Any]:
        last_exc: Exception | None = None
        for attempt in range(1, self._cfg.max_retries + 1):
            try:
                resp = self._client.post(path, json=payload)
                if resp.status_code in (200, 201, 202):
                    return resp.json()
                if 400 <= resp.status_code < 500:
                    # 4xx won't get better on retry.
                    raise RuntimeError(
                        f"{path} rejected ({resp.status_code}): {resp.text[:300]}"
                    )
                last_exc = RuntimeError(f"{path} 5xx ({resp.status_code})")
            except (httpx.TransportError, httpx.TimeoutException) as exc:
                last_exc = exc
            backoff = min(2 ** attempt, 30)
            log.warning("%s attempt %d failed (%s) — retrying in %ds", path, attempt, last_exc, backoff)
            time.sleep(backoff)
        assert last_exc is not None
        raise last_exc

    def post_spectro_ingest(self, payload: dict[str, Any]) -> dict[str, Any]:
        return self._post_with_retry("/spectro/ingest", payload)

    def post_energy_samples(self, samples: list[dict[str, Any]]) -> dict[str, Any]:
        return self._post_with_retry(
            "/energy/samples",
            {"edge_site": self._cfg.edge_site, "samples": samples},
        )

    def close(self) -> None:
        self._client.close()
