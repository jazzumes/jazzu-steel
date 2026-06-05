#!/usr/bin/env bash
# Runs once at boot. Reads /etc/jazzu/bootstrap.env (supplied by
# cloud-init user-data per plant) and renders /etc/jazzu/edge.yaml
# from the template. Also fetches the mTLS client cert from the cloud
# if one isn't already present.
set -euo pipefail

ENV_FILE=/etc/jazzu/bootstrap.env
TEMPLATE=/etc/jazzu/edge.yaml.tmpl
OUT=/etc/jazzu/edge.yaml

if [[ ! -f "$ENV_FILE" ]]; then
  echo "bootstrap: $ENV_FILE missing — cloud-init user-data must supply it" >&2
  exit 1
fi

# shellcheck disable=SC1090
. "$ENV_FILE"

: "${PLANT_CODE:?PLANT_CODE required in bootstrap.env}"
: "${CLOUD_BASE_URL:?CLOUD_BASE_URL required in bootstrap.env}"
: "${SERVICE_KEY:?SERVICE_KEY required in bootstrap.env}"
: "${EDGE_SITE:?EDGE_SITE required in bootstrap.env}"

# Render the config from the template.
sed \
  -e "s|{{PLANT_CODE}}|$PLANT_CODE|g" \
  -e "s|{{CLOUD_BASE_URL}}|$CLOUD_BASE_URL|g" \
  -e "s|{{EDGE_SITE}}|$EDGE_SITE|g" \
  "$TEMPLATE" > "$OUT"
chmod 0640 "$OUT"
chown root:nogroup "$OUT"

# Drop-in environment file for the service units (service key is read
# by CloudClient from env when configured). We keep it out of the YAML
# so it never ends up in a Terraform or ansible state log.
cat > /etc/jazzu/environment <<EOF
JAZZU_SERVICE_KEY=$SERVICE_KEY
PYTHONUNBUFFERED=1
EOF
chmod 0600 /etc/jazzu/environment

# mTLS is M7 — for M6 we rely on the service key for auth. Stub a no-op
# here so the systemd dependency graph is correct.
echo "jazzu-edge-bootstrap: config rendered for plant=$PLANT_CODE site=$EDGE_SITE"
