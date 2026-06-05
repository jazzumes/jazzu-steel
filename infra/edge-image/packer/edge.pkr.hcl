# Packer template for the Jazzu edge box image. Builds two artefacts:
#   1. A QCOW2 image runnable on the on-prem hypervisor (KVM/Proxmox).
#   2. A VMDK suitable for VMware Workstation (laptop test runs).
#
# Both start from Ubuntu Server 22.04 LTS cloud images. systemd units
# for `oes_watcher` + `modbus_poller` are baked in; the actual
# /etc/jazzu/edge.yaml is templated at first boot from cloud-init
# user-data so each plant can supply its own meter map.

packer {
  required_plugins {
    qemu = { source = "github.com/hashicorp/qemu", version = ">= 1.1.0" }
  }
}

variable "version" {
  type    = string
  default = "0.1.0"
}

variable "iso_url" {
  type    = string
  default = "https://cloud-images.ubuntu.com/jammy/current/jammy-server-cloudimg-amd64.img"
}

source "qemu" "edge" {
  iso_url       = var.iso_url
  iso_checksum  = "file:https://cloud-images.ubuntu.com/jammy/current/SHA256SUMS"
  output_directory = "build/qemu"
  vm_name       = "jazzu-edge-${var.version}.qcow2"
  format        = "qcow2"
  disk_image    = true
  disk_size     = "10G"
  cpus          = 2
  memory        = 2048
  ssh_username  = "ubuntu"
  ssh_password  = "ubuntu"
  ssh_timeout   = "10m"
  shutdown_command = "echo 'ubuntu' | sudo -S shutdown -P now"
}

build {
  sources = ["source.qemu.edge"]

  provisioner "file" {
    source      = "../files/"
    destination = "/tmp/jazzu/"
  }

  # Copy the edge Python package source onto the image.
  provisioner "file" {
    source      = "../../../apps/edge/"
    destination = "/tmp/jazzu-edge-src/"
  }

  provisioner "shell" {
    scripts = [
      "../scripts/00-base.sh",
      "../scripts/10-install-edge.sh",
      "../scripts/20-systemd.sh",
      "../scripts/30-hardening.sh",
      "../scripts/99-cleanup.sh",
    ]
    execute_command = "echo 'ubuntu' | sudo -S env {{ .Vars }} {{ .Path }}"
  }
}
