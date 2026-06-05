# AWS infrastructure (M6)

Terraform stacks for the Jazzu Steel cloud. v1 ships **staging only**;
prod is a copy of `staging/` with multi-AZ on RDS + Redis (M7 work).

## Layout

```
infra/aws/
├── staging/        # complete stack — VPC, RDS, Redis, S3, ECR, ECS, ALB, Cognito, GitHub OIDC
└── prod/           # (placeholder; copy staging/ when promoting)
```

## Bootstrapping (one-time)

```bash
# 1. Pre-create the Terraform state bucket + DynamoDB table.
aws s3api create-bucket --bucket jazzu-tfstate-ap-south-1 --region ap-south-1 \
  --create-bucket-configuration LocationConstraint=ap-south-1
aws dynamodb create-table --table-name jazzu-tflock --region ap-south-1 \
  --billing-mode PAY_PER_REQUEST \
  --attribute-definitions AttributeName=LockID,AttributeType=S \
  --key-schema AttributeName=LockID,KeyType=HASH

# 2. Issue + DNS-validate an ACM cert for staging.jazzu.steel in ap-south-1.

# 3. Initialise + apply.
cd infra/aws/staging
terraform init -backend-config="bucket=jazzu-tfstate-ap-south-1" \
               -backend-config="key=staging/terraform.tfstate" \
               -backend-config="region=ap-south-1" \
               -backend-config="dynamodb_table=jazzu-tflock"
TF_VAR_db_password='…' terraform apply
```

## What lives in Secrets Manager (you must populate post-apply)

```
jazzu-staging/database_url   →  full Postgres DSN (use the rds_endpoint output)
jazzu-staging/service_keys   →  comma-separated svc:<id>:<key> entries
jazzu-staging/oidc_client    →  Cognito client secret (output of cognito.tf)
```

## ECR repos created

- `jazzu/api`
- `jazzu/worker`
- `jazzu/web`

CI pushes to these via the `ci_release_role_arn` (GitHub OIDC).

## Deploying a new image

CI handles this on tag push (`.github/workflows/release.yml`). Manual:

```bash
aws ecs update-service --cluster jazzu-staging --service jazzu-staging-api \
                       --task-definition jazzu-staging-api --force-new-deployment
```
