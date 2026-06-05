# Jazzu Steel

Purpose-built MES for secondary steel producers (DRI + induction furnace
route). Design-partnered with Pulkit Metals Pvt. Ltd. (Srikalahasti, Puducherry).

The contract — what we are building, how we build it, and the rules code
must enforce — lives in `docs/`:

- `docs/prod.md` — product scope, modules M1 / M2 / M5 / M8
- `docs/spec.md` — architecture, data model, integrations, NFRs
- `docs/prompt.md` — domain glossary, code conventions, eight invariants (R1–R8)

Milestone reports live in `docs/milestones/`. Architecture decisions in `docs/decisions/`.

## Quick start (M0)

```bash
pnpm install
cp .env.example .env
pnpm stack:up      # postgres+timescale, redis, minio
pnpm db:migrate
pnpm seed          # canonical mock heats
pnpm dev           # apps come up as they get implemented in M1+
```

See `docs/milestones/M0.md` for what the bootstrap currently delivers.
