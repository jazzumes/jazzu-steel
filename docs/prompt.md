# Jazzu Steel — AI Coding Assistant Brief (prompt.md)

This file is loaded into the AI coding assistant (Claude Code, Cursor, etc.) as project context. It tells the assistant what we're building, the domain it must respect, and the conventions to follow.

**Companion docs (read first):** `prod.md`, `spec.md`

---

## 1. What you are building

You are helping build **Jazzu Steel**, a Manufacturing Execution System (MES) for secondary steel producers in India. The pilot customer is Pulkit Metals Pvt. Ltd. (TMT bar manufacturer, 6 lakh tonnes/year, plants in Srikalahasti AP and Puducherry).

**MVP scope is 4 modules only.** Do not scope-creep:
- **M1** — Heat-number traceability (heat → billet → bar → bundle → dispatch)
- **M2** — Spectrometer integration (OES chemistry auto-captured and tied to heats)
- **M5** — Quality tests & Auto-MTC (mechanical tests → auto-generated Mill Test Certificate PDF)
- **M8** — Energy & biomass per tonne (electrical kWh, furnace oil, biomass displacement)

If a feature request does not map to M1/M2/M5/M8, flag it as "Phase 2+" and do not implement.

---

## 2. Domain glossary (memorize)

| Term | Meaning |
|---|---|
| **Heat** | One batch of molten metal from the induction furnace (~10 MT, ~1 hour tap-to-tap). The atomic unit of steel production. |
| **Tap** | Pouring the liquid metal from the furnace into the caster / ladle. |
| **Tap-to-tap time** | Minutes between consecutive heats on the same furnace. KPI. |
| **DRI / Sponge iron** | Direct Reduced Iron. Made from iron ore + coal in a rotary kiln. The main charge material at Pulkit. |
| **Scrap (HMS-1, HMS-2)** | Recycled steel scrap, Heavy Melting Scrap grade 1 or 2. |
| **Ferro-alloys** | Fe-Si, Fe-Mn, Fe-Cr etc. — added to adjust chemistry. |
| **Induction furnace (IF)** | Electric furnace used at Pulkit. Different from Electric Arc Furnace (EAF) and from BF-BOF (blast furnace / basic oxygen furnace). |
| **Billet** | Semi-finished steel, square cross-section (125x125mm typical), 6m long, ~720 kg. Output of the caster. |
| **Reheating furnace (RHF)** | Heats cold billets to ~1150°C before rolling. At Pulkit this is oil-fired, supplemented with biomass gasifier. |
| **Rolling mill** | Series of stands that progressively reduce billet into long bar. |
| **TMT** | Thermo-Mechanically Treated. The reinforcement bar product. |
| **CRS** | Corrosion-Resistant Steel (Pulkit's specialty). |
| **Thermex** | Quenching system that rapidly cools the bar surface after rolling, creating tempered martensite outer case + ductile ferrite-pearlite core. |
| **Cobble** | Rolling mill defect — bar jams mid-stand. Causes downtime. |
| **Bundle** | Finished bars tied together for dispatch (~2 MT, ~12m long). |
| **MTC** | Mill Test Certificate. Quality document sent with dispatch, shows chemistry + mechanical properties. |
| **OES** | Optical Emission Spectrometer. Lab instrument that reads chemistry. |
| **IS 1786** | Indian Standard for high-strength deformed steel bars. The spec Pulkit products must meet. |
| **Fe 500 / 500D / 550 / 550D** | Grade designations from IS 1786. Number = yield strength in MPa. "D" = ductile variant. |
| **YS, UTS, UTS/YS** | Yield strength, Ultimate Tensile Strength, ratio. Mechanical test outputs. |
| **Elongation** | % stretch at break. Ductility metric. |
| **Bend / Rebend test** | Bar bent around a mandrel — must not crack. |
| **Heat number** | Unique ID, format `HT-{plant}-{YYYYMMDD}-{serial}` (e.g. `HT-SRK-20260422-007`). |
| **Genealogy** | Tracing a finished bundle back to its heat(s), through billets and bars. |
| **Yield** | Output weight ÷ input weight. DRI→billet yield, billet→bar yield. Key loss metric. |
| **Scale loss** | Iron oxide lost as scale during rolling. Part of yield loss. |
| **CBAM** | EU Carbon Border Adjustment Mechanism. Taxes embedded carbon in imported steel. Relevant from 2026. |
| **ISA-95** | Industry standard for integrating enterprise and control systems. Reference, not gospel. |

When in doubt about a term, **ask before writing code**. Don't guess.

---

## 3. Architecture (summary — see `spec.md` for full)

- **Edge gateway** (Python/FastAPI, on-prem at plant) — reads Modbus meters, watches OES file exports, buffers, syncs to cloud
- **Cloud API** (Node.js/NestJS/TypeScript) — REST + WebSocket, RBAC, audit
- **PostgreSQL 16** + **TimescaleDB** (time-series for energy) + **Redis** + **S3**
- **Next.js 14 PWA** — works on shop-floor tablets (Android) and desktop
- **AWS Mumbai** (ap-south-1)

---

## 4. Code conventions

### TypeScript / Node
- TypeScript strict mode ON. No `any` except in well-commented adapter layers.
- NestJS module-per-domain: `heats/`, `spectro/`, `quality/`, `energy/`, `mtc/`, `dashboards/`.
- DTOs with `class-validator`. Every inbound payload is validated.
- Repository pattern — services never touch the ORM directly.
- Error classes extend a `JazzuDomainError` base. HTTP mapping in a global filter.

### Python (edge)
- Python 3.11+. Type hints required on public functions.
- `pydantic` for config and payloads.
- One long-running service per integration: `oes_watcher`, `modbus_poller`, `sync_agent`.
- Logs structured (JSON) to stdout. Shipped via OpenTelemetry to Grafana Cloud.

### SQL / Migrations
- Use `Prisma` for the app. Raw SQL for Timescale hypertables.
- Every migration reversible. Data migrations separate from schema.
- Heat numbers, billet numbers, bundle numbers are **human-meaningful strings**, not UUIDs. Generated server-side.

### React / Next.js
- App Router. Server Components by default; `'use client'` only where needed.
- **shadcn/ui** for primitives. Tailwind for layout.
- Forms: `react-hook-form` + `zod` schema shared with backend DTO.
- Shop-floor screens must work with gloves — 48px minimum tap targets.
- Dark mode must be legible in bright sunlight — high contrast, no low-contrast grays.

### API style
- REST, versioned under `/api/v1/`.
- Resources plural: `/heats`, `/billets`, `/bundles`, `/mtcs`.
- Mutations use appropriate verbs: `POST /heats`, `PATCH /heats/:heat_no/tap`, `POST /mtcs/generate`.
- All timestamps ISO 8601 with timezone (`Asia/Kolkata` default).
- All weights in **kilograms** (not tonnes) in API payloads — store as integers (`weight_kg`).

---

## 5. Domain rules the code must enforce

These are not suggestions. Violations are bugs.

### R1 — Heat number immutability
Once a heat is created, `heat_no`, `plant_code`, `furnace_id`, `heat_start_at` are immutable. Only `tap_at`, `tap_weight_kg`, `tap_temp_c`, `energy_kwh`, `status` can be updated via the tap event.

### R2 — No orphan bars or bundles
Every `rolled_bar` MUST reference a `billet`. Every `bundle` MUST have at least one `bundle_bars` link before it can be marked `bundled`. DB constraints enforce this; API returns 422 on violation.

### R3 — MTC generation preconditions
An MTC can be generated only when:
- The bundle has `status = 'tested'`
- Mechanical test `verdict = 'pass'`
- Chemistry for the heat exists and is within grade spec
- Customer, PO, and challan number are supplied

If any precondition fails, return `422` with a specific `reason` code, not a generic error.

### R4 — Chemistry spec enforcement
Each grade (Fe500, Fe500D, Fe550, Fe550D) has element-wise min/max per IS 1786. These live in a `grade_specs` seed table, not hard-coded. The `status` field on `spectro_elements` is computed server-side; clients cannot set it.

### R5 — Energy attribution
`heat_energy_attribution.kwh_per_tonne = furnace_kwh / (tap_weight_kg / 1000)`. Computed by a background worker within 5 minutes of tap event. Never trust a client-supplied value.

### R6 — Audit trail
Every mutation to `heats`, `mtcs`, `mech_tests`, `spectro_readings` writes an audit row: actor, timestamp, diff. No exceptions for "system" actors — background workers have their own service principal.

### R7 — Time
All time in the database is `TIMESTAMPTZ` in UTC. Display in `Asia/Kolkata`. Shift boundaries: A = 06:00–14:00, B = 14:00–22:00, C = 22:00–06:00 IST.

### R8 — Never write to PLCs / OT network
The edge gateway reads from Modbus meters only. No `write_register` calls. Code reviews must reject any Modbus write.

---

## 6. Testing expectations

- **Unit tests** for all domain logic (genealogy, grade spec checks, energy attribution math). Target 80% line coverage on `services/`.
- **Integration tests** for API endpoints using a real Postgres (testcontainers). No mocking the DB.
- **Contract tests** for edge → cloud payloads — a golden-file sample per OES instrument.
- **E2E smoke** (Playwright) — create heat → add charge → tap → attach chemistry → roll → bundle → test → generate MTC. One happy path, one rejection path.

Don't chase 100% coverage. Do write a test for every bug fix.

---

## 7. Mock data conventions

For local dev and demos, use the mock generators in `packages/mocks/`. Heat numbers follow the real format. Chemistry values are drawn from a Fe500D-centered distribution with realistic noise. Sample heat IDs used in demos:

- `HT-SRK-20260422-007` — a healthy Fe500D heat (reference example, used in prod.md)
- `HT-SRK-20260422-009` — an out-of-spec heat (S = 0.047%) for alert demos
- `HT-SRK-20260421-023` — a rejected heat (wrong grade dispatched accidentally) — for genealogy rollback demo

Do **not** ship mock data to production. The `NODE_ENV=production` build must fail if mock generators are imported.

---

## 8. What to do when uncertain

1. **Check `prod.md` and `spec.md` first.** Most "how should this work" questions are answered there.
2. **If still unclear, propose 2–3 options with trade-offs.** Don't invent a third way silently.
3. **Flag domain questions for a human.** Example: "Should a bundle be allowed to contain bars from more than one heat?" → ASK. Don't guess. (The answer is "technically yes but flag it" — but don't assume.)
4. **Never fabricate steel industry 'facts'.** If you don't know what a typical tap-to-tap time is, say so. Wrong numbers in UI copy damage credibility.

---

## 9. What we are not building (phase 2+)

Do not start work on any of these even if tempted:

- Rolling mill OEE & cobble analytics (M3)
- DRI yield deep-dive (M4)
- Dispatch, order management (M6)
- Predictive ML on chemistry → mechanical (M7)
- SAP integration
- CBAM full emissions accounting (only *collect* data that makes future CBAM feasible; don't build reports yet)
- Customer-facing mobile app
- Multi-language UI
- Voice input at furnace cabin (suggested, rejected for v1)
- AR/VR shop-floor anything

---

## 10. Success definition

MVP is successful when, at Srikalahasti, for two consecutive weeks:

1. 100% of heats created in Jazzu within 5 minutes of tapping (measured)
2. 100% of heats have chemistry attached within 10 minutes of OES burn
3. 100% of dispatches have an auto-generated MTC (no hand-typed MTCs leave the gate)
4. Daily energy-per-tonne report generated by 08:00 next day, covering all three stages (IF, RHF, mill)
5. QA head and plant head both report they have stopped using paper registers for heats, chemistry, MTCs, and energy

If those 5 hold for two weeks, we ship Puducherry.

---

## 11. Project vibe

- We are replacing paper registers in a working steel plant. Downtime is expensive. **Reliability beats cleverness.**
- The operators are not sitting at MacBooks. They are standing next to a 1,600°C furnace wearing gloves. **UX is measured in taps and seconds, not pixels.**
- The plant has run fine without our software for 30 years. **Humility is mandatory.**
- Steel is older than software. **The domain is the boss.**
