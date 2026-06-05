resource "aws_ecs_cluster" "main" {
  name = local.name
  setting { name = "containerInsights" value = "enabled" }
}

resource "aws_cloudwatch_log_group" "ecs" {
  for_each          = toset(["api", "worker", "web"])
  name              = "/ecs/${local.name}/${each.key}"
  retention_in_days = 30
}

# ─── IAM ─────────────────────────────────────────────────────────────────

data "aws_iam_policy_document" "ecs_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "ecs_execution" {
  name               = "${local.name}-ecs-exec"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

resource "aws_iam_role_policy_attachment" "ecs_execution_managed" {
  role       = aws_iam_role.ecs_execution.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "ecs_execution_secrets" {
  role = aws_iam_role.ecs_execution.id
  policy = jsonencode({
    Version = "2012-10-17",
    Statement = [{
      Effect   = "Allow",
      Action   = ["secretsmanager:GetSecretValue"],
      Resource = [
        aws_secretsmanager_secret.database_url.arn,
        aws_secretsmanager_secret.service_keys.arn,
        aws_secretsmanager_secret.oidc_client.arn,
      ],
    }],
  })
}

resource "aws_iam_role" "ecs_task" {
  name               = "${local.name}-ecs-task"
  assume_role_policy = data.aws_iam_policy_document.ecs_assume.json
}

resource "aws_iam_role_policy" "ecs_task_s3" {
  role = aws_iam_role.ecs_task.id
  policy = jsonencode({
    Version = "2012-10-17",
    Statement = [{
      Effect = "Allow",
      Action = ["s3:PutObject", "s3:GetObject", "s3:ListBucket"],
      Resource = [
        aws_s3_bucket.mtc.arn, "${aws_s3_bucket.mtc.arn}/*",
        aws_s3_bucket.oes.arn, "${aws_s3_bucket.oes.arn}/*",
      ],
    }],
  })
}

# ─── Task definitions ───────────────────────────────────────────────────
#
# All three services share the same env wiring — they pull DATABASE_URL
# and SERVICE_KEYS from Secrets Manager, non-secret config from env.

locals {
  account_id = data.aws_caller_identity.me.account_id

  api_env = [
    { name = "NODE_ENV",            value = "production" },
    { name = "AUTH_MODE",           value = "oidc,service" },
    { name = "OIDC_ISSUER",         value = "https://cognito-idp.${var.region}.amazonaws.com/${aws_cognito_user_pool.main.id}" },
    { name = "OIDC_AUDIENCE",       value = aws_cognito_user_pool_client.web.id },
    { name = "OIDC_JWKS_URI",       value = "https://cognito-idp.${var.region}.amazonaws.com/${aws_cognito_user_pool.main.id}/.well-known/jwks.json" },
    { name = "OIDC_ROLES_CLAIM",    value = "custom:roles" },
    { name = "OIDC_EMP_ID_CLAIM",   value = "custom:emp_id" },
    { name = "REDIS_URL",           value = "rediss://${aws_elasticache_replication_group.redis.primary_endpoint_address}:6379" },
    { name = "S3_REGION",           value = var.region },
    { name = "S3_BUCKET_MTC",       value = aws_s3_bucket.mtc.bucket },
    { name = "S3_BUCKET_OES",       value = aws_s3_bucket.oes.bucket },
    { name = "MTC_GENERATOR_MODE",  value = "queue" },
    { name = "MTC_VERIFY_BASE_URL", value = "https://${var.domain}/verify" },
    { name = "OTEL_EXPORTER_OTLP_ENDPOINT", value = "" },  # fill in post-Grafana setup
  ]

  api_secrets = [
    { name = "DATABASE_URL", valueFrom = aws_secretsmanager_secret.database_url.arn },
    { name = "SERVICE_KEYS", valueFrom = aws_secretsmanager_secret.service_keys.arn },
  ]
}

data "aws_caller_identity" "me" {}

resource "aws_ecs_task_definition" "api" {
  family                   = "${local.name}-api"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "512"
  memory                   = "1024"
  execution_role_arn       = aws_iam_role.ecs_execution.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([{
    name      = "api"
    image     = "${aws_ecr_repository.images["api"].repository_url}:${var.image_tag}"
    essential = true
    portMappings = [{ containerPort = 3001, hostPort = 3001, protocol = "tcp" }]
    environment = local.api_env
    secrets     = local.api_secrets
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.ecs["api"].name
        awslogs-region        = var.region
        awslogs-stream-prefix = "api"
      }
    }
  }])
}

resource "aws_ecs_task_definition" "worker" {
  family                   = "${local.name}-worker"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "1024"    # Puppeteer needs room
  memory                   = "2048"
  execution_role_arn       = aws_iam_role.ecs_execution.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([{
    name      = "worker"
    image     = "${aws_ecr_repository.images["worker"].repository_url}:${var.image_tag}"
    essential = true
    environment = concat(
      local.api_env,
      [{ name = "OTEL_SERVICE_NAME", value = "jazzu-worker" }],
    )
    secrets = local.api_secrets
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.ecs["worker"].name
        awslogs-region        = var.region
        awslogs-stream-prefix = "worker"
      }
    }
  }])
}

resource "aws_ecs_task_definition" "web" {
  family                   = "${local.name}-web"
  network_mode             = "awsvpc"
  requires_compatibilities = ["FARGATE"]
  cpu                      = "256"
  memory                   = "512"
  execution_role_arn       = aws_iam_role.ecs_execution.arn
  task_role_arn            = aws_iam_role.ecs_task.arn

  container_definitions = jsonencode([{
    name      = "web"
    image     = "${aws_ecr_repository.images["web"].repository_url}:${var.image_tag}"
    essential = true
    portMappings = [{ containerPort = 3000, hostPort = 3000, protocol = "tcp" }]
    environment = [
      { name = "NODE_ENV",            value = "production" },
      { name = "NEXT_PUBLIC_API_URL", value = "https://${var.domain}/api/v1" },
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.ecs["web"].name
        awslogs-region        = var.region
        awslogs-stream-prefix = "web"
      }
    }
  }])
}

# ─── Services ────────────────────────────────────────────────────────────

resource "aws_ecs_service" "api" {
  name            = "${local.name}-api"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.api.arn
  desired_count   = 2
  launch_type     = "FARGATE"
  network_configuration {
    subnets         = [for s in aws_subnet.private : s.id]
    security_groups = [aws_security_group.ecs.id]
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.api.arn
    container_name   = "api"
    container_port   = 3001
  }
  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }
  depends_on = [aws_lb_listener.https]
}

resource "aws_ecs_service" "worker" {
  name            = "${local.name}-worker"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.worker.arn
  desired_count   = 1
  launch_type     = "FARGATE"
  network_configuration {
    subnets         = [for s in aws_subnet.private : s.id]
    security_groups = [aws_security_group.ecs.id]
  }
}

resource "aws_ecs_service" "web" {
  name            = "${local.name}-web"
  cluster         = aws_ecs_cluster.main.id
  task_definition = aws_ecs_task_definition.web.arn
  desired_count   = 1
  launch_type     = "FARGATE"
  network_configuration {
    subnets         = [for s in aws_subnet.private : s.id]
    security_groups = [aws_security_group.ecs.id]
  }
  load_balancer {
    target_group_arn = aws_lb_target_group.web.arn
    container_name   = "web"
    container_port   = 3000
  }
  depends_on = [aws_lb_listener.https]
}
