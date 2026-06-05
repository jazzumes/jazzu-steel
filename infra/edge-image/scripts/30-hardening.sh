#!/usr/bin/env bash
set -euxo pipefail

# R8 + spec.md §5: edge box has NO inbound ports except sshd (for ops).
# UFW denies all inbound except 22 from plant IT subnets (actual subnets
# set by cloud-init post-deploy — we ship a deny-all default here).

apt-get install -y ufw
ufw --force reset
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp comment 'ssh for ops (restrict via cloud-init)'
ufw --force enable

# Disable password auth for ssh; deploy uses ssh keys injected by cloud-init.
sed -i 's/^#\?PasswordAuthentication.*/PasswordAuthentication no/' /etc/ssh/sshd_config
sed -i 's/^#\?PermitRootLogin.*/PermitRootLogin no/' /etc/ssh/sshd_config

# Log rotation for journalctl-driven service logs is on by default; tune.
sed -i 's/^#\?SystemMaxUse=.*/SystemMaxUse=500M/' /etc/systemd/journald.conf
