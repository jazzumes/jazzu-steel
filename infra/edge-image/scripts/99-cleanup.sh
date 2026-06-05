#!/usr/bin/env bash
set -euxo pipefail

apt-get clean
rm -rf /var/lib/apt/lists/* /tmp/jazzu /tmp/jazzu-edge-src
truncate -s 0 /var/log/*.log /var/log/*/*.log 2>/dev/null || true
history -c || true
