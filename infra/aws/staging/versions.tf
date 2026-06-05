terraform {
  required_version = ">= 1.7.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.70"
    }
  }

  # State lives in an S3 bucket you create once (outside Terraform) in
  # ap-south-1, with DynamoDB for state locking. Backend config is
  # supplied at `terraform init` time via `-backend-config=`.
  backend "s3" {}
}

provider "aws" {
  region = var.region
  default_tags {
    tags = {
      project    = "jazzu-steel"
      env        = var.env
      owner      = "jazzu"
      managed-by = "terraform"
    }
  }
}
