# Jazzu edge gateway (Python)

On-prem service that runs at each plant on an Intel-NUC-class box. M0
contains only the package skeleton; the three real services arrive in
later milestones.

## Services (planned)

| Service        | Milestone | Source                                          |
| -------------- | --------- | ----------------------------------------------- |
| `oes_watcher`  | M2        | Watches the OES export folder, parses, POSTs.   |
| `modbus_poller`| M4        | Reads kWh + oil-flow meters per `meters.yaml`.  |
| `sync_agent`   | M2        | Buffers + ships to cloud (HTTPS / WSS, mTLS).   |

## Local dev

```bash
cd apps/edge
python -m venv .venv && source .venv/bin/activate     # macOS/Linux
# or:  .venv\Scripts\activate                          # Windows
pip install -e ".[dev]"
```

## Non-negotiables (R8)

- **Never** call `client.write_register()` / `client.write_coil()` on
  any Modbus client. Code review will reject any such call.
- The edge box has **no inbound ports** open in production. All
  communication is outbound HTTPS to the cloud.
