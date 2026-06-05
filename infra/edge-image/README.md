# Jazzu edge image (M6)

Ubuntu Server 22.04 LTS image for the Intel-NUC-class box that sits in
each plant. Two services run as systemd units:

- `jazzu-oes-watcher` — `python -m jazzu_edge.cli.oes_watcher …`
- `jazzu-modbus-poller` — `python -m jazzu_edge.cli.modbus_poller …`

Both depend on a one-shot bootstrap service that renders
`/etc/jazzu/edge.yaml` from a per-plant template at first boot.

## Building the image

Needs Packer 1.10+ and QEMU (for the `qemu` builder).

```bash
cd infra/edge-image/packer
packer init .
packer build -var version=0.1.0 edge.pkr.hcl
# → build/qemu/jazzu-edge-0.1.0.qcow2
```

## Provisioning a plant box

1. Copy the QCOW2 to the plant's hypervisor (KVM / Proxmox).
2. Boot with cloud-init user-data containing `/etc/jazzu/bootstrap.env`:
   ```
   #cloud-config
   write_files:
     - path: /etc/jazzu/bootstrap.env
       owner: root:root
       permissions: '0600'
       content: |
         PLANT_CODE=SRK
         EDGE_SITE=srk
         CLOUD_BASE_URL=https://api.jazzu.steel/api/v1
         SERVICE_KEY=<svc:edge-srk key from Secrets Manager>
     - path: /etc/jazzu/bootstrap.env.d/allow_ssh.ufw
       content: |
         # run: ufw allow from 10.20.40.0/24 to any port 22 comment 'plant IT'
   runcmd:
     - ufw allow from 10.20.40.0/24 to any port 22
   ```
3. After first boot, verify:
   ```
   ssh ubuntu@<edge-ip>
   systemctl status jazzu-oes-watcher jazzu-modbus-poller
   journalctl -u jazzu-modbus-poller -f
   ```

## Auto-update (conservative)

`unattended-upgrades` installs **security updates only** — no major
version bumps on a plant box without a human in the loop. New versions
of `jazzu_edge` ship as a new image + controlled rolling re-imaging
(M7 work).

## R8

The Modbus poller code base is statically scanned for `write_*` calls
by `apps/edge/tests/test_modbus_poller.py::test_no_modbus_writes_anywhere_in_edge_src`.
The image bake installs only that statically-checked codebase.
