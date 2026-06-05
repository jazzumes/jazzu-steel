output "rds_endpoint" {
  value     = aws_db_instance.main.address
  sensitive = false
}

output "redis_endpoint" {
  value = aws_elasticache_replication_group.redis.primary_endpoint_address
}

output "ecr_api_url"    { value = aws_ecr_repository.images["api"].repository_url }
output "ecr_worker_url" { value = aws_ecr_repository.images["worker"].repository_url }
output "ecr_web_url"    { value = aws_ecr_repository.images["web"].repository_url }

output "mtc_bucket" { value = aws_s3_bucket.mtc.bucket }
output "oes_bucket" { value = aws_s3_bucket.oes.bucket }

output "cognito_user_pool_id" { value = aws_cognito_user_pool.main.id }
output "cognito_client_id"    { value = aws_cognito_user_pool_client.web.id }
