variable "region" {
  description = "AWS region — ap-south-1 (Mumbai) for data residency."
  type        = string
  default     = "ap-south-1"
}

variable "env" {
  type    = string
  default = "staging"
}

variable "domain" {
  description = "Public domain for the web/api ALB. e.g. staging.jazzu.steel"
  type        = string
  default     = "staging.jazzu.steel"
}

variable "db_password" {
  description = "RDS master password. Set via TF_VAR_db_password or Secrets Manager rotation."
  type        = string
  sensitive   = true
}

variable "image_tag" {
  description = "ECR image tag deployed to ECS (set by CI on every release)."
  type        = string
  default     = "latest"
}
