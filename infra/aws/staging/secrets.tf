# Secrets Manager entries populated out-of-band or via `aws secretsmanager
# put-secret-value`. Terraform owns the resource; the values live outside
# state.

resource "aws_secretsmanager_secret" "database_url" {
  name        = "${local.name}/database_url"
  description = "Full Postgres DSN for api + worker"
}

resource "aws_secretsmanager_secret" "service_keys" {
  name        = "${local.name}/service_keys"
  description = "Comma-separated svc:<id>:<key> service credentials"
}

resource "aws_secretsmanager_secret" "oidc_client" {
  name        = "${local.name}/oidc_client"
  description = "OIDC client secret (for web NextAuth)"
}
