resource "aws_ecr_repository" "images" {
  for_each = toset(["api", "worker", "web"])
  name     = "jazzu/${each.key}"

  image_scanning_configuration { scan_on_push = true }
  image_tag_mutability = "MUTABLE"   # tags like "staging" move as we redeploy
  tags                 = { Name = "jazzu/${each.key}" }
}

resource "aws_ecr_lifecycle_policy" "prune" {
  for_each   = aws_ecr_repository.images
  repository = each.value.name

  policy = jsonencode({
    rules = [
      {
        rulePriority = 1,
        description  = "Keep last 20 images",
        selection = {
          tagStatus   = "any",
          countType   = "imageCountMoreThan",
          countNumber = 20,
        },
        action = { type = "expire" },
      },
    ],
  })
}
