#!/usr/bin/env bash
set -euxo pipefail

# Base packages: Python 3.11, build deps for pymodbus serial, ca-certificates.
apt-get update
DEBIAN_FRONTEND=noninteractive apt-get install -y \
  python3.11 python3.11-venv python3.11-dev python3-pip \
  build-essential libffi-dev pkg-config \
  ca-certificates curl jq \
  unattended-upgrades

# Auto-install security updates only — never major upgrades on a plant box.
cat > /etc/apt/apt.conf.d/52unattended-jazzu <<'EOF'
Unattended-Upgrade::Allowed-Origins {
  "${distro_id}:${distro_codename}-security";
};
Unattended-Upgrade::Automatic-Reboot "false";
EOF
