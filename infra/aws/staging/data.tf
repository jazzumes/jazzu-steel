# RDS Postgres 16 with the timescaledb extension preloaded via a
# parameter group (shared_preload_libraries=timescaledb). We still need
# to `CREATE EXTENSION timescaledb;` inside the DB on first connect —
# see docs/runbooks/srikalahasti-cutover.md.

resource "aws_db_subnet_group" "main" {
  name       = "${local.name}-db"
  subnet_ids = [for s in aws_subnet.private : s.id]
  tags       = { Name = "${local.name}-db" }
}

resource "aws_db_parameter_group" "pg16_timescale" {
  name   = "${local.name}-pg16-ts"
  family = "postgres16"

  parameter {
    name         = "shared_preload_libraries"
    value        = "timescaledb,pg_stat_statements"
    apply_method = "pending-reboot"
  }

  parameter {
    name  = "log_min_duration_statement"
    value = "500"   # slow-query log over 500ms
  }
}

resource "aws_db_instance" "main" {
  identifier              = "${local.name}-postgres"
  engine                  = "postgres"
  engine_version          = "16.4"
  instance_class          = "db.t4g.medium"
  allocated_storage       = 50
  max_allocated_storage   = 200
  storage_type            = "gp3"
  storage_encrypted       = true
  db_name                 = "jazzu"
  username                = "jazzu"
  password                = var.db_password
  db_subnet_group_name    = aws_db_subnet_group.main.name
  vpc_security_group_ids  = [aws_security_group.rds.id]
  parameter_group_name    = aws_db_parameter_group.pg16_timescale.name
  backup_retention_period = 7
  backup_window           = "19:30-20:30"   # IST: 01:00-02:00 (off-shift)
  maintenance_window      = "sun:20:30-sun:22:00"
  skip_final_snapshot     = false
  final_snapshot_identifier = "${local.name}-postgres-final"
  deletion_protection     = true
  multi_az                = false           # staging: single-AZ; prod toggles this
  apply_immediately       = true
  tags                    = { Name = "${local.name}-postgres" }
}

resource "aws_elasticache_subnet_group" "main" {
  name       = "${local.name}-redis"
  subnet_ids = [for s in aws_subnet.private : s.id]
}

resource "aws_elasticache_replication_group" "redis" {
  replication_group_id       = "${local.name}-redis"
  description                = "Jazzu BullMQ queues + dashboard cache"
  engine                     = "redis"
  engine_version             = "7.1"
  node_type                  = "cache.t4g.small"
  num_cache_clusters         = 1
  automatic_failover_enabled = false
  port                       = 6379
  subnet_group_name          = aws_elasticache_subnet_group.main.name
  security_group_ids         = [aws_security_group.redis.id]
  at_rest_encryption_enabled = true
  transit_encryption_enabled = true
  auto_minor_version_upgrade = true
  tags                       = { Name = "${local.name}-redis" }
}
