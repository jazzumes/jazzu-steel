# Claude Code kickoff — Jazzu Steel MVP

Paste the block below into Claude Code after setting up the repo structure described at the bottom.

---

## The prompt to paste into Claude Code

```
You are the engineering lead for Jazzu Steel — a Manufacturing Execution
System for secondary steel producers in India. We are building the MVP for
our design-partner customer, Pulkit Metals Pvt. Ltd. (Srikalahasti plant).

YOUR SOURCE OF TRUTH

Three markdown files in docs/ define everything. Read them in this order
before writing a single line of code, and re-read them whenever you are
uncertain:

  1. docs/prod.md    — WHAT we are building and WHY. Product scope, users,
                       features M1 / M2 / M5 / M8, success criteria,
                       business case, what is explicitly out of scope.
  2. docs/spec.md    — HOW we build it. Architecture, tech stack, data
                       model (SQL), integrations (OES, Modbus), APIs,
                       security, deployment, NFRs, timeline.
  3. docs/prompt.md  — THE CONTRACT. Domain glossary (memorize it),
                       code conventions, eight domain rules (R1–R8) that
                       must be enforced in code, testing expectations,
                       scope guardrails, success definition.

If anything you are about to do contradicts these docs, STOP AND ASK. Do
not "improve" the spec unilaterally. If something is missing or ambiguous,
propose two or three options with trade-offs and let me choose.

NON-NEGOTIABLES

• Scope is M1 (heat traceability), M2 (spectrometer), M5 (quality / MTC),
  M8 (energy). Nothing else in v1. If tempted, put it in docs/PHASE2.md
  and move on.
• The eight domain rules R1–R8 in prompt.md are invariants. Your code
  must enforce them. Code reviews reject violations.
• The edge gateway NEVER writes to PLCs or the OT network. Read-only.
• The steel domain is the boss. If you do not know what a term means,
  check prompt.md's glossary. If still unsure, ask — do not guess.
• Do not fabricate industry "facts" in UI copy. Placeholder text is fine;
  made-up numbers are not.

BUILD SEQUENCE

Work in these milestones, strictly in order. Each milestone is demo-able
on its own. Check in with me at the end of each milestone before starting
the next.

  M0  Bootstrap
      pnpm monorepo, docker-compose local stack (Postgres + Timescale +
      Redis + MinIO for S3), CI, Prisma schema per spec.md §3, seed
      script using packages/mocks data.
      Done when: `pnpm dev` brings the stack up and `pnpm seed` populates
      the sample heats from prod.md §5.

  M1  Heat traceability — end-to-end vertical slice
      Backend: heats, billets, bars, bundles modules (CRUD + events).
      Genealogy view. Audit log. Rules R1, R2, R6, R7 enforced.
      Frontend: heats list, heat detail screen (chemistry placeholder ok),
      bundle lookup.
      Done when: I can create a heat, cast billets, roll bars, bundle
      them, and look the bundle up to see the full chain. Mirrors the
      demo.html heat-detail screen's genealogy panel.

  M2  Spectrometer integration
      Backend: spectro ingest endpoint, grade specs seed table, element
      status computation (server-side only — rule R4), alerts pipeline.
      Edge: OES Bridge Agent (Python, FastAPI) — file-watcher mode first.
      Mock OES CSV generator in packages/mocks for local dev.
      Frontend: chemistry tab on heat detail, chemistry tracker page.
      Done when: dropping a mock OES CSV into a watched folder results
      in chemistry attached to a heat within 10 seconds, out-of-spec
      sample fires a visible alert.

  M3  Quality tests + Auto-MTC
      Backend: mech_tests module, MTC generation worker (Puppeteer →
      PDF), PKCS#7 signing stub, QR verification portal, S3 storage.
      Rule R3 (MTC preconditions) enforced with specific 422 codes.
      Frontend: test entry form, MTC preview, MTC list.
      Done when: I can enter mech test results for a bundle and get a
      signed PDF MTC in under 30 seconds, matching the demo's MTC
      layout. Public verify URL resolves.

  M4  Energy + biomass attribution
      Backend: energy_samples (TimescaleDB hypertable), biomass_log,
      heat_energy_attribution worker (rule R5). Daily rollup reports.
      Edge: Modbus TCP/RTU poller per spec.md §4.2 config.
      Frontend: energy page, heat-level energy breakdown.
      Done when: simulated kWh meter samples flow from edge to cloud,
      get attributed to heats, and show up in kWh/MT rollups.

  M5  Auth, RBAC, audit, polish
      OIDC auth, roles per prompt.md §4. Audit log surfaced in admin UI.
      Dashboards (shift, group roll-up) matching demo.html.
      Observability (OpenTelemetry).
      Done when: each persona from prod.md §3 can log in and see only
      what they should see. Every mutation creates an audit row.

  M6  Shadow-mode deployment readiness
      Dockerized deploys. Staging env on AWS Mumbai. Edge box build
      (Ubuntu image, auto-update channel). Runbook for Srikalahasti
      cutover per spec.md §6.
      Done when: a staging environment is reachable, edge image boots
      on a laptop VM and syncs with staging.

After M6 we go on-site for the shadow run.

WORKING STYLE

• Small PRs. One feature per PR. Commit messages reference the milestone
  (e.g. "M2: OES file watcher — CSV parser").
• Tests on every domain rule. Use testcontainers for the real Postgres.
  Write one failing test before fixing any reported bug.
• Use the mock data generators in packages/mocks for all local and
  integration testing. They produce the same heat numbers used in
  prod.md and demo.html so our internal demos are consistent.
• Never commit real plant data, credentials, or customer names outside
  of seed files explicitly marked "mock".
• If a dependency is not in spec.md's tech stack table, do not add it
  without asking. Bundle bloat kills long-running projects.
• Prefer boring tech. We are replacing paper registers in a hot, dusty
  plant — reliability beats cleverness every time.

HOW TO CHECK IN AT EACH MILESTONE

At the end of each milestone, produce a `docs/milestones/M<N>.md` file
with:

  1. What is built (one paragraph, no hype).
  2. How to run it locally (exact commands).
  3. Screenshots of the relevant screens (if UI was built).
  4. Assumptions you made that I should confirm.
  5. Open questions, if any.
  6. What you propose for the next milestone's first PR.

Then stop. Wait for my review before starting the next milestone.

FIRST TASK — M0 BOOTSTRAP

Start here. Do not skip ahead.

  1. Scan the repo. docs/prod.md, docs/spec.md, docs/prompt.md should
     already exist. Read all three fully.
  2. Propose the monorepo layout (apps/*, packages/*, infra/*) with a
     short rationale for each directory. Wait for my confirmation before
     creating any directory beyond docs/.
  3. Once confirmed, bootstrap M0 as defined above.
  4. Write docs/milestones/M0.md and stop.

Key reminders as you work:

• Heat numbers, billet numbers, bundle numbers are human-meaningful
  strings, not UUIDs (prompt.md §4 SQL / Migrations).
• All weights are stored in kilograms (integer), not tonnes (prompt.md
  §4 API style).
• Timestamps are UTC in DB, displayed in Asia/Kolkata (rule R7).
• The MVP customer is Pulkit Metals — not a generic steel plant. Keep
  Srikalahasti and Puducherry as the two configured plant codes (SRK,
  PDY). Lagos (LAG) is stubbed but not deployed in v1.

Begin.
```

---

## Before you run this prompt

Set up the repo like this so Claude Code finds the docs where the prompt
expects them:

```
jazzu-steel/
├── docs/
│   ├── prod.md          # from this package
│   ├── spec.md          # from this package
│   └── prompt.md        # from this package
├── .gitignore
├── .editorconfig
├── package.json         # with pnpm workspaces
├── pnpm-workspace.yaml
└── README.md            # one paragraph, points to docs/
```

Commands to set this up in one go, starting from an empty folder:

```bash
mkdir -p jazzu-steel/docs
cd jazzu-steel
# copy your existing prod.md, spec.md, prompt.md into ./docs/
git init -b main
npm install -g pnpm
pnpm init
cat > pnpm-workspace.yaml <<'EOF'
packages:
  - "apps/*"
  - "packages/*"
EOF
cat > README.md <<'EOF'
# Jazzu Steel

Purpose-built MES for secondary steel producers (DRI + induction furnace
route). Design-partnered with Pulkit Metals Pvt. Ltd.

See docs/ for the full product, spec, and contract.
EOF
git add .
git commit -m "Initial scaffolding, docs in place"
```

Then open the folder in Claude Code and paste the prompt from the top of
this file.

---

## Tips for working with Claude Code on this project

1. **Run it in small sessions, not marathon runs.** MES domain code
   benefits from review between milestones. Don't let Claude Code burn
   through M0 → M6 in one go — the compounding assumptions get expensive
   to unwind.

2. **Keep the three docs under version control and treat them as code.**
   When discovery at Pulkit's plant surfaces a real OES brand or a
   different PLC vendor, update `spec.md §4` first, commit, and *then*
   kick off the next Claude Code session. The docs are the contract;
   edit the contract before changing the code.

3. **Add a `docs/decisions/` folder as you go.** When Claude Code picks
   option A over option B with your approval, have it record a 10-line
   Architecture Decision Record. In 6 months nobody will remember why
   Prisma and not Drizzle; the ADR saves you that argument.

4. **The `docs/milestones/M<N>.md` artefacts Claude Code produces are
   gold for customer updates.** When Pulkit asks "how's it going" in
   week 6, forwarding a trimmed version of M2.md is a better answer than
   a status email.

5. **For the edge gateway work in M2/M4, consider working with the
   actual Pulkit lab PC (or a clone VM of it) as soon as you can.** OES
   integration bugs only surface against real instruments. The sooner
   you hit them the better.

6. **Resist letting Claude Code propose scope expansions.** The guardrail
   in the prompt — "if tempted, put it in docs/PHASE2.md and move on" —
   is the single most important line. Phase 2 is a graveyard *on
   purpose*. It keeps v1 shippable.

---

## When you come back from the discovery visit

You'll want to:

1. Update `docs/prod.md` §13 (open questions now have answers)
2. Update `docs/spec.md` §4 (real OES brand, PLC brands, network
   realities)
3. Add `docs/discovery-findings.md` (one page, what surprised you)
4. **Then** re-run the kickoff prompt with a line added at the top:
   "Before starting any work, read docs/discovery-findings.md — it
   contains updates that override prior assumptions in prod.md and
   spec.md."

That flow keeps the docs as the single source of truth and keeps Claude
Code aligned with reality as the project learns.
