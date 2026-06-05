#!/usr/bin/env bash
set -euxo pipefail

# Install the jazzu_edge package into a system venv at /opt/jazzu/.venv.
mkdir -p /opt/jazzu
python3.11 -m venv /opt/jazzu/.venv
/opt/jazzu/.venv/bin/pip install --upgrade pip wheel

cp -r /tmp/jazzu-edge-src/* /opt/jazzu/edge-src/
/opt/jazzu/.venv/bin/pip install /opt/jazzu/edge-src
