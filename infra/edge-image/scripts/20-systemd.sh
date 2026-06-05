#!/usr/bin/env bash
set -euxo pipefail

install -m 0755 /tmp/jazzu/usr/local/bin/jazzu-edge-bootstrap.sh /usr/local/bin/jazzu-edge-bootstrap.sh

# Lay down /etc/jazzu (stub config; real config is templated by cloud-init
# user-data per plant — see infra/edge-image/files/etc/jazzu/edge.yaml.tmpl).
mkdir -p /etc/jazzu /var/lib/jazzu/oes-exports /var/lib/jazzu/oes-archive
chown -R nobody:nogroup /var/lib/jazzu

install -m 0644 /tmp/jazzu/etc/systemd/system/jazzu-oes-watcher.service   /etc/systemd/system/jazzu-oes-watcher.service
install -m 0644 /tmp/jazzu/etc/systemd/system/jazzu-modbus-poller.service /etc/systemd/system/jazzu-modbus-poller.service
install -m 0644 /tmp/jazzu/etc/systemd/system/jazzu-edge-bootstrap.service /etc/systemd/system/jazzu-edge-bootstrap.service
install -m 0644 /tmp/jazzu/etc/jazzu/edge.yaml.tmpl /etc/jazzu/edge.yaml.tmpl

systemctl daemon-reload
systemctl enable jazzu-edge-bootstrap.service
systemctl enable jazzu-oes-watcher.service
systemctl enable jazzu-modbus-poller.service
