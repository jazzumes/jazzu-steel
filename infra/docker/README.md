# Docker

## Local dev stack (unchanged from M0)

See `docker-compose.yml` + the earlier README. `pnpm stack:up` / `pnpm
stack:down` are the common verbs.

## Production images (new in M6)

Three images, each built from the repo root with docker buildx:

| Image         | Dockerfile                | Base                         | Size target |
| ------------- | ------------------------- | ---------------------------- | ----------- |
| `jazzu/api`   | `Dockerfile.api`          | `node:20-alpine`             | < 250 MB    |
| `jazzu/worker`| `Dockerfile.worker`       | `node:20-bookworm-slim` (+chromium) | < 700 MB |
| `jazzu/web`   | `Dockerfile.web`          | `node:20-alpine`             | < 300 MB    |

Build locally:

```bash
docker build -f infra/docker/Dockerfile.api    -t jazzu/api:dev    .
docker build -f infra/docker/Dockerfile.worker -t jazzu/worker:dev .
docker build -f infra/docker/Dockerfile.web    -t jazzu/web:dev    \
  --build-arg NEXT_PUBLIC_API_URL=http://localhost:3001/api/v1 .
```

## Running prod images against the local stack

```bash
docker network create jazzu || true
# (bring up postgres+redis+minio from docker-compose.yml first)
docker run --rm --network jazzu -p 3001:3001 \
  --env-file .env jazzu/api:dev
```

The worker image sets `PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium` and
runs Puppeteer with `--no-sandbox` (see `@jazzu/mtc-render`). That's why
it's on debian-slim, not alpine.
