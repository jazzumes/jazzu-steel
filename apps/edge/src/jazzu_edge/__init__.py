"""Jazzu Steel edge gateway.

Services:
  * oes_watcher   — file-watcher mode for the OES Bridge Agent (M2, live)
  * modbus_poller — Modbus TCP/RTU poller for kWh + oil-flow meters (M4)
  * sync_agent    — store-and-forward to the Jazzu cloud (M2 thin client)

Read-only on the OT network. Never writes to PLCs (R8).
"""

__version__ = "0.0.1"
