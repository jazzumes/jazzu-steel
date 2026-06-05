# Jazzu Steel — Technical Specification (MVP)

**Companion to:** `prod.md`
**Scope:** Modules M1 (Heat Traceability), M2 (Spectrometer), M5 (Quality & MTC), M8 (Energy)
**Version:** v0.1 — Discovery draft
**Target plant for pilot:** Srikalahasti (AP)

---

## 1. Architecture overview

```
┌───────────────────────────────────────────────────────────────────────────┐
│                         PLANT NETWORK (Srikalahasti)                      │
│                                                                           │
│  OT ZONE (isolated VLAN)                  IT ZONE                         │
│  ┌────────────────────────┐               ┌─────────────────────────────┐ │
│  │ Induction Furnace HMI  │               │ Lab PC (OES software)       │ │
│  │ Siemens S7 / AB PLCs   │               │ ──► OES Bridge Agent (svc)  │ │
│  │ kWh meter (Modbus TCP) │               │                             │ │
│  │ Oil flow (Modbus RTU)  │               │ Shop-floor tablets (x10)    │ │
│  │ Weighbridge (serial)   │               │ (Android, furnace cabin,    │ │
│  └────────┬───────────────┘               │  rolling mill, lab, dispatch)│ │
│           │                               └──────────┬──────────────────┘ │
│           │  (read-only via Edge Gateway) │                                │
│  ┌────────▼───────────────────────────────▼────────┐                      │
│  │         Jazzu Edge Gateway (on-prem)            │                      │
│  │   • Modbus/OPC-UA poll service                  │                      │
│  │   • OES file watcher + parser                   │                      │
│  │   • Local cache (SQLite, 30-day buffer)         │                      │
│  │   • REST + WebSocket to cloud                   │                      │
│  └──────────────────────┬──────────────────────────┘                      │
└─────────────────────────┼─────────────────────────────────────────────────┘
                          │ HTTPS / WSS (TLS 1.3)
                          ▼
┌───────────────────────────────────────────────────────────────────────────┐
│                         JAZZU CLOUD (AWS Mumbai)                          │
│                                                                           │
│   API Gateway  ─► App Services (Node/NestJS)  ─► PostgreSQL + TimescaleDB │
│                                 │                                          │
│                                 ├─► S3  (MTC PDFs, OES CSV archive)       │
│                                 ├─► Redis (cache, live dashboards)        │
│                                 └─► Background workers (MTC gen, reports) │
│                                                                           │
│   Web app (Next.js) ◄─── Promoter/plant head/QA on browser + mobile web   │
└───────────────────────────────────────────────────────────────────────────┘
```

### Design principles
- **Edge-first.** Shop floor writes continue even if cloud / internet is down. Edge buffers 30 days. Resync when link returns.
- **OT network is read-only from the edge.** Never write to PLCs from Jazzu in v1. Eliminates safety and IT/OT political risk.
- **Operator UIs are tablet-first.** Optimized for gloves, bright light, 2G fallback.
- **Cloud is multi-tenant from day 1** even though v1 has one customer. Forces right architectural decisions now.

---

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Edge gateway | Python 3.11 + FastAPI, SQLite | Small footprint, Modbus libraries mature |
| Edge → cloud transport | HTTPS REST + WebSocket (fallback: store-and-forward) | Works through plant firewalls, no VPN needed |
| Cloud API | Node.js + NestJS + TypeScript | Team familiarity (Jazzu MES stack), good DX |
| DB (transactional) | PostgreSQL 16 | Rock solid, JSON support for flex fields |
| DB (time-series) | TimescaleDB extension | Energy + spectrometer trends without separate infra |
| Object store | AWS S3 (Mumbai region) | MTC PDFs, OES raw files, backup |
| Cache / live | Redis 7 | Live dashboard tiles, session |
| Background jobs | BullMQ | MTC generation, report scheduling |
| Web UI | Next.js 14 + Tailwind + shadcn/ui | Fast, good mobile |
| Tablet UI | Progressive Web App (same Next.js) | No Play Store / MDM headache for v1 |
| Auth | OIDC (Cognito or Keycloak) | SSO-ready, role-based |
| Observability | OpenTelemetry → Grafana Cloud | Standard, cheap |

### Hosting
- **Cloud:** AWS Mumbai (ap-south-1) — data residency, latency to Pulkit plants
- **Edge:** Intel NUC-class box (~₹80k hardware) per plant, Ubuntu Server LTS

---

## 3. Data model (core entities)

### 3.1 Heat (central entity for M1, M2, M8)

```sql
CREATE TABLE heats (
    heat_no           VARCHAR(32) PRIMARY KEY,  -- HT-SRK-20260422-007
    plant_code        VARCHAR(8) NOT NULL,      -- SRK, PDY, LAG
    furnace_id        VARCHAR(16) NOT NULL,     -- IF-01, IF-02
    shift_code        CHAR(1) NOT NULL,         -- A, B, C
    operator_emp_id   VARCHAR(16),
    grade_target      VARCHAR(16) NOT NULL,     -- Fe500, Fe500D, Fe550, Fe550D
    heat_start_at     TIMESTAMPTZ NOT NULL,
    tap_at            TIMESTAMPTZ,
    tap_weight_kg     NUMERIC(10,2),
    tap_temp_c        NUMERIC(6,1),
    tap_to_tap_min    INT,
    energy_kwh        NUMERIC(12,2),
    status            VARCHAR(16) NOT NULL,     -- created | charging | tapped | rejected
    created_at        TIMESTAMPTZ DEFAULT NOW(),
    updated_at        TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE heat_charges (
    id                BIGSERIAL PRIMARY KEY,
    heat_no           VARCHAR(32) REFERENCES heats(heat_no),
    material_type     VARCHAR(32) NOT NULL,     -- sponge_iron, scrap_hms1, fe_si, fe_mn, carbon
    material_lot      VARCHAR(32),              -- traceability to input lot
    weight_kg         NUMERIC(10,2) NOT NULL,
    added_at          TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_heats_plant_date ON heats(plant_code, heat_start_at DESC);
CREATE INDEX idx_heat_charges_heat ON heat_charges(heat_no);
```

### 3.2 Billet → Rolled bar → Bundle (genealogy for M1)

```sql
CREATE TABLE billets (
    billet_no         VARCHAR(32) PRIMARY KEY,  -- BL-SRK-20260422-031
    heat_no           VARCHAR(32) NOT NULL REFERENCES heats(heat_no),
    cross_section_mm  VARCHAR(16),              -- 125x125
    length_mm         INT,
    weight_kg         NUMERIC(8,2),
    cast_at           TIMESTAMPTZ,
    yard_location     VARCHAR(32),
    status            VARCHAR(16)               -- cast | in_yard | charged | rolled | rejected
);

CREATE TABLE rolled_bars (
    bar_no            VARCHAR(32) PRIMARY KEY,  -- BR-SRK-20260422-091
    billet_no         VARCHAR(32) NOT NULL REFERENCES billets(billet_no),
    diameter_mm       NUMERIC(4,1),
    grade             VARCHAR(16),
    length_m          NUMERIC(8,2),
    weight_kg         NUMERIC(8,2),
    rolled_at         TIMESTAMPTZ,
    mill_line         VARCHAR(16)               -- M1, M2 (mill lines)
);

CREATE TABLE bundles (
    bundle_no         VARCHAR(32) PRIMARY KEY,  -- BN-SRK-20260422-0412
    grade             VARCHAR(16) NOT NULL,
    diameter_mm       NUMERIC(4,1),
    length_m          NUMERIC(4,1),             -- standard 12m
    bundle_weight_kg  NUMERIC(10,2),
    bundle_count      INT,                      -- bars per bundle
    bundled_at        TIMESTAMPTZ,
    status            VARCHAR(16)               -- bundled | tested | dispatched | on_hold
);

-- Many-to-many: a bundle contains bars from potentially >1 heat (rare but possible)
CREATE TABLE bundle_bars (
    bundle_no         VARCHAR(32) REFERENCES bundles(bundle_no),
    bar_no            VARCHAR(32) REFERENCES rolled_bars(bar_no),
    PRIMARY KEY (bundle_no, bar_no)
);

-- Convenience view for M1 genealogy lookups
CREATE VIEW v_bundle_genealogy AS
SELECT
    bn.bundle_no, bn.grade, bn.diameter_mm, bn.bundle_weight_kg,
    br.bar_no, br.rolled_at,
    bl.billet_no, bl.cast_at,
    h.heat_no, h.furnace_id, h.operator_emp_id, h.tap_at, h.grade_target
FROM bundles bn
JOIN bundle_bars bb      ON bb.bundle_no = bn.bundle_no
JOIN rolled_bars br      ON br.bar_no = bb.bar_no
JOIN billets bl          ON bl.billet_no = br.billet_no
JOIN heats h             ON h.heat_no = bl.heat_no;
```

### 3.3 Spectrometer readings (M2)

```sql
CREATE TABLE spectro_readings (
    id                BIGSERIAL PRIMARY KEY,
    heat_no           VARCHAR(32) REFERENCES heats(heat_no),
    sample_no         VARCHAR(8) NOT NULL,      -- S1, S2, S3
    sample_stage      VARCHAR(16) NOT NULL,     -- pre_tap | post_tap | billet
    sampled_at        TIMESTAMPTZ NOT NULL,
    instrument_id     VARCHAR(32),              -- bruker_q4_18_4412
    raw_file_s3_key   TEXT,                     -- original OES output archived
    burns             INT,
    ce_value          NUMERIC(6,4),             -- carbon equivalent
    verdict           VARCHAR(16),              -- ok | warn | out_of_spec
    received_at       TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE spectro_elements (
    id                BIGSERIAL PRIMARY KEY,
    reading_id        BIGINT REFERENCES spectro_readings(id) ON DELETE CASCADE,
    element           VARCHAR(4) NOT NULL,      -- C, Mn, Si, S, P, Cu, Cr, Ni, ...
    value_pct         NUMERIC(8,5) NOT NULL,
    spec_min_pct      NUMERIC(8,5),
    spec_max_pct      NUMERIC(8,5),
    status            VARCHAR(8)                -- ok | warn | fail
);

CREATE INDEX idx_spectro_heat ON spectro_readings(heat_no);
CREATE INDEX idx_spectro_sampled_at ON spectro_readings(sampled_at DESC);
```

### 3.4 Mechanical tests & MTC (M5)

```sql
CREATE TABLE mech_tests (
    id                BIGSERIAL PRIMARY KEY,
    bundle_no         VARCHAR(32) REFERENCES bundles(bundle_no),
    tested_by_emp_id  VARCHAR(16),
    tested_at         TIMESTAMPTZ NOT NULL,
    yield_mpa         NUMERIC(8,2),
    uts_mpa           NUMERIC(8,2),
    uts_ys_ratio      NUMERIC(6,3),
    elongation_pct    NUMERIC(5,2),
    bend_result       VARCHAR(16),              -- pass | fail
    bend_mandrel      VARCHAR(8),               -- 3d, 4d, 5d
    rebend_result     VARCHAR(16),
    rebend_mandrel    VARCHAR(8),
    mass_per_m_kg     NUMERIC(6,4),
    mass_variation_pct NUMERIC(5,2),
    verdict           VARCHAR(16) NOT NULL,     -- pass | fail
    remarks           TEXT
);

CREATE TABLE mtcs (
    mtc_no            VARCHAR(32) PRIMARY KEY,  -- MTC-SRK-2026-04871
    bundle_no         VARCHAR(32) NOT NULL REFERENCES bundles(bundle_no),
    heat_no           VARCHAR(32) NOT NULL REFERENCES heats(heat_no),
    customer_name     VARCHAR(128),
    customer_po       VARCHAR(64),
    challan_no        VARCHAR(64),
    pdf_s3_key        TEXT NOT NULL,
    qr_token          VARCHAR(64) UNIQUE,       -- for verification portal
    signed_by_emp_id  VARCHAR(16),
    signed_at         TIMESTAMPTZ,
    created_at        TIMESTAMPTZ DEFAULT NOW()
);
```

### 3.5 Energy & biomass (M8) — TimescaleDB hypertables

```sql
-- Raw meter readings (high frequency, 1-min granularity)
CREATE TABLE energy_samples (
    time              TIMESTAMPTZ NOT NULL,
    plant_code        VARCHAR(8) NOT NULL,
    meter_id          VARCHAR(32) NOT NULL,     -- if02_kwh, rhf_oil_flow, mill_kwh
    meter_type        VARCHAR(16) NOT NULL,     -- electrical | oil | biomass
    value             NUMERIC(14,4) NOT NULL,
    unit              VARCHAR(8) NOT NULL,      -- kWh, L, kg
    quality           VARCHAR(8) DEFAULT 'ok'   -- ok | estimated | bad
);
SELECT create_hypertable('energy_samples', 'time');
CREATE INDEX idx_energy_meter_time ON energy_samples(meter_id, time DESC);

-- Attribution: which kWh belonged to which heat (computed by workers)
CREATE TABLE heat_energy_attribution (
    heat_no           VARCHAR(32) PRIMARY KEY REFERENCES heats(heat_no),
    furnace_kwh       NUMERIC(12,2),
    kwh_per_tonne     NUMERIC(8,2),
    rhf_oil_litres    NUMERIC(10,2),
    biomass_kg        NUMERIC(10,2),
    mill_kwh          NUMERIC(10,2),
    computed_at       TIMESTAMPTZ DEFAULT NOW()
);

-- Daily biomass logbook (manual entry at gasifier)
CREATE TABLE biomass_log (
    id                BIGSERIAL PRIMARY KEY,
    plant_code        VARCHAR(8) NOT NULL,
    log_date          DATE NOT NULL,
    biomass_type      VARCHAR(32),              -- rice_husk, groundnut_shell, sawdust
    quantity_kg       NUMERIC(10,2) NOT NULL,
    recorded_by_emp_id VARCHAR(16),
    weighbridge_slip_no VARCHAR(32),
    UNIQUE (plant_code, log_date, biomass_type)
);
```

---

## 4. Integration interfaces

### 4.1 Spectrometer (OES) — the critical integration

**Strategy: two-mode bridge agent.** The OES Bridge Agent is a small Windows service installed on the lab PC.

**Mode A — File watcher** (works for 90% of OES systems):
- Watches a configured folder (e.g. `C:\OES\Exports\`)
- Parses new CSV/TXT files as they appear
- Maps fields using a per-instrument config (element positions vary)
- POSTs parsed JSON to `/api/v1/spectro/ingest` with instrument signature

**Mode B — Serial bridge** (older OES with RS-232):
- Reads COM port at 9600 baud (configurable)
- Uses instrument-specific parser (Bruker vs Spectro differ)
- Same POST as Mode A

**Sample OES export (Bruker Q4, typical CSV):**
```csv
Sample ID,Date,Time,Method,C,Mn,Si,S,P,Cu,Cr,Ni,Mo
S2-HT007,22/04/2026,14:18:42,Fe-LowAlloy,0.228,0.758,0.182,0.042,0.038,0.21,0.11,0.08,0.02
```

**POST payload to Jazzu cloud (parsed):**
```json
POST /api/v1/spectro/ingest
{
  "edge_site": "srk",
  "heat_no": "HT-SRK-20260422-007",
  "sample_no": "S2",
  "sampled_at": "2026-04-22T14:18:42+05:30",
  "instrument_id": "bruker_q4_18_4412",
  "elements": {
    "C": 0.228, "Mn": 0.758, "Si": 0.182,
    "S": 0.042, "P": 0.038, "Cu": 0.21, "Cr": 0.11, "Ni": 0.08, "Mo": 0.02
  },
  "raw_file_s3_key": "spectro/srk/2026/04/22/S2-HT007.csv"
}
```

**Heat association logic:**
- The lab chemist picks the "current heat" on the Jazzu tablet before firing the OES.
- If the chemist forgets, the agent queues the reading as "unassigned" and a prompt appears on the tablet within seconds.
- Never auto-associate by time alone — too error-prone.

### 4.2 Energy meters (Modbus TCP)

Poll interval: 60 seconds per meter.

```yaml
# edge/config/meters.yaml (example)
meters:
  - id: if02_kwh
    type: electrical
    protocol: modbus_tcp
    host: 10.20.30.41
    port: 502
    unit_id: 1
    registers:
      kwh_total: { address: 40001, type: float32, scale: 1.0 }
  - id: rhf_oil_flow
    type: oil
    protocol: modbus_rtu
    port: /dev/ttyUSB0
    baud: 9600
    unit_id: 3
    registers:
      totaliser_litres: { address: 40100, type: float32, scale: 0.01 }
  - id: mill_kwh
    type: electrical
    protocol: modbus_tcp
    host: 10.20.30.55
    port: 502
    unit_id: 1
    registers:
      kwh_total: { address: 40001, type: float32, scale: 1.0 }
```

### 4.3 Tablet APIs (operator-facing, used by furnace / lab / mill / dispatch)

```
POST   /api/v1/heats                       # create heat
PATCH  /api/v1/heats/:heat_no/charge       # add charge material
PATCH  /api/v1/heats/:heat_no/tap          # record tap event
GET    /api/v1/heats/active?plant=SRK      # heats currently in progress

POST   /api/v1/billets                     # register cast billets (bulk)
POST   /api/v1/bars                        # register rolled bars
POST   /api/v1/bundles                     # create bundle
POST   /api/v1/bundles/:bn/link-bars       # attach bars to bundle

POST   /api/v1/mech-tests                  # submit mechanical test result
POST   /api/v1/mtcs/generate               # { bundle_no, customer, po, challan }
GET    /api/v1/mtcs/:mtc_no/pdf            # signed URL to PDF

POST   /api/v1/biomass-log                 # daily biomass entry
GET    /api/v1/energy/heat/:heat_no        # attributed energy for a heat
GET    /api/v1/dashboards/shift?plant=SRK  # shift summary tile data
```

### 4.4 MTC PDF generation

- Templating engine: **Handlebars → Puppeteer** (HTML → PDF) for flexibility across customer formats
- Digital signature: PKCS#7 signed PDF using plant QA head's certificate (issued via eMudhra or similar)
- QR code: encodes `https://verify.jazzu.steel/m/:qr_token` — public page shows key MTC fields + "verified" badge, no login required
- Target: generation in < 30 seconds end-to-end

### 4.5 Downstream integration (v1: stubs; v1.5: live)

- **Tally** — nightly CSV export of dispatched bundles + MTC numbers (for invoicing)
- **SAP** — not in v1 scope (Pulkit is on Tally today per initial research; confirm in discovery)

---

## 5. Security

- **Transport:** TLS 1.3 everywhere, mTLS between edge and cloud
- **Auth:** OIDC, roles: `operator`, `lab_chemist`, `qa_head`, `plant_head`, `dispatch`, `promoter`, `admin`
- **RBAC at API level** — operators cannot mutate MTCs; dispatch cannot edit heats
- **Audit log** — every mutation recorded with `actor_emp_id`, `timestamp`, `before`, `after`
- **Data residency** — all data in AWS Mumbai, no cross-border transfer in v1
- **Edge hardening** — gateway box locked down, no inbound ports except edge agent callback (outbound HTTPS only)
- **OT safety** — edge never writes to PLCs in v1. Read-only integration.
- **PII** — minimal (employee IDs + names only). No customer PII beyond company name on MTCs.

---

## 6. Deployment & environments

| Env | Purpose | Infra |
|---|---|---|
| `dev` | Developer laptops + shared dev cloud | Docker compose locally + small AWS |
| `staging` | QA, integration testing, demo | AWS Mumbai, scaled-down |
| `prod-srk` | Srikalahasti live | Dedicated edge box + shared cloud tenant |
| `prod-pdy` | Puducherry live (phase 2) | Dedicated edge box + shared cloud tenant |

Rollout plan for Srikalahasti (after 12 weeks of build):
- Week 13: edge box install, network cutover with plant IT
- Week 14: shadow mode — operators use paper AND tablets, we verify parity
- Week 15: paper stopped for heats + spectro only; MTC still manual
- Week 16: MTC auto-gen turned on; paper logs retired

---

## 7. Non-functional requirements

| NFR | Target |
|---|---|
| Shop-floor screen load time | < 1.5s on 4G, < 500ms on plant WiFi |
| Heat creation p99 | < 300ms |
| MTC PDF generation p95 | < 30s |
| Dashboard refresh | Every 30s (tile-level), live (WebSocket) for alerts |
| Edge outage tolerance | 72 hrs (buffer, auto-resync) |
| Cloud uptime target | 99.5% (business hours), 99.0% (overall) |
| Data retention | 7 years (MTC + quality), 2 years (raw energy samples), 90 days (PLC telemetry) |
| Backup | Daily snapshots, 30-day retention, weekly off-region copy |

---

## 8. Team & timeline (MVP — 16 weeks)

| Role | FTE | Weeks |
|---|---|---|
| Tech lead / architect | 1.0 | 1–16 |
| Backend engineers | 2.0 | 1–16 |
| Frontend engineer (web + PWA) | 1.0 | 3–16 |
| Integration engineer (edge + OES + Modbus) | 1.0 | 2–14 |
| QA engineer | 0.5 | 8–16 |
| Domain consultant (ex-steel QA head) | 0.25 | 1–16 |
| Designer | 0.25 | 1–6 |

**Milestones:**
- W2: Domain walkthrough complete, data model locked
- W4: Heat creation flow live on staging
- W7: Spectrometer integration working end-to-end in lab env
- W10: MTC template approved by Pulkit QA head
- W13: Edge deployed at Srikalahasti, shadow mode
- W16: Go-live

---

## 9. Risks & mitigations

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| OES file format varies across instruments | High | Medium | Build parser framework, ship 3 configs in v1 (Bruker, Spectro, Thermo) |
| Operator adoption (furnace cabin) | Med | High | Ruggedized tablets, < 90s entry target, shadow-mode parallel run |
| PLC/meter brands unknown pre-discovery | High | Low-med | Modbus TCP covers 90%, map rest post-discovery |
| MTC legal format varies by customer | Med | Med | Parametric template, approve per key customer |
| Plant IT vs OT political tension | Med | High | Read-only OT integration, joint plant-head + IT-head sign-off |
| CBAM scope changes in 2026 | Med | Low in v1 | Flag as Phase 3; design data model with emission-per-tonne in mind now |

---

## 10. Out of scope (explicit)

- Writing to PLCs / closed-loop control
- Production planning & scheduling (APS)
- Procurement, finance, HR
- Predictive ML models (Phase 3)
- Mobile native apps (PWA only in v1)
- Multi-language UI (English only in v1; Telugu / Tamil in Phase 2)
- Full SAP integration (Phase 2+)
