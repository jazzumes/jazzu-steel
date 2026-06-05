# S3 buckets for MTC PDFs + OES raw archive. 7-year retention on MTC
# (spec.md §7) enforced via an S3 lifecycle rule. OES archive is also
# 7-year for now — QA head should confirm retention for raw chemistry.

resource "aws_s3_bucket" "mtc" {
  bucket = "${local.name}-mtc"
  tags   = { Name = "${local.name}-mtc" }
}

resource "aws_s3_bucket" "oes" {
  bucket = "${local.name}-oes"
  tags   = { Name = "${local.name}-oes" }
}

resource "aws_s3_bucket_versioning" "mtc" {
  bucket = aws_s3_bucket.mtc.id
  versioning_configuration { status = "Enabled" }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "mtc" {
  bucket = aws_s3_bucket.mtc.id
  rule { apply_server_side_encryption_by_default { sse_algorithm = "AES256" } }
}

resource "aws_s3_bucket_server_side_encryption_configuration" "oes" {
  bucket = aws_s3_bucket.oes.id
  rule { apply_server_side_encryption_by_default { sse_algorithm = "AES256" } }
}

resource "aws_s3_bucket_public_access_block" "mtc" {
  bucket                  = aws_s3_bucket.mtc.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_public_access_block" "oes" {
  bucket                  = aws_s3_bucket.oes.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "mtc" {
  bucket = aws_s3_bucket.mtc.id

  rule {
    id     = "ia-after-90d"
    status = "Enabled"
    transition {
      days          = 90
      storage_class = "STANDARD_IA"
    }
    transition {
      days          = 365
      storage_class = "GLACIER_IR"
    }
    expiration {
      days = 2555     # ~7 years
    }
    noncurrent_version_expiration {
      noncurrent_days = 180
    }
  }
}

resource "aws_s3_bucket_lifecycle_configuration" "oes" {
  bucket = aws_s3_bucket.oes.id

  rule {
    id     = "ia-after-30d"
    status = "Enabled"
    transition {
      days          = 30
      storage_class = "STANDARD_IA"
    }
    expiration {
      days = 2555
    }
  }
}
