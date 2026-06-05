# Jazzu Steel — Product Document (MVP)

**Customer (design partner):** Pulkit Metals Pvt. Ltd. (Pulkit TMT Group)
**Plants in scope:** Srikalahasti (AP), Puducherry
**Process route:** DRI (Sponge Iron) → Induction Furnace → Continuous Caster (Billets) → Reheating Furnace → Rolling Mill → Thermex Quenching → Cooling Bed → Shearing → Bundling → Dispatch
**Product route:** TMT & CRS bars, Fe 500 / Fe 500D / Fe 550 / Fe 550D (IS 1786)
**Document version:** v0.1 — Discovery draft
**Author:** [Your name]
**Date:** April 2026

---

## 1. Executive summary

Jazzu Steel is a Manufacturing Execution System purpose-built for **secondary steel producers running the DRI + Induction Furnace + Rolling Mill route** — the dominant configuration for 200+ TMT bar manufacturers in India.

The MVP (v1) delivers four modules that, together, close the most expensive gaps in a secondary steel plant today:

| # | Module | Pain it kills |
|---|---|---|
| M1 | Heat-Number Traceability | Can't trace a customer complaint back to a heat, shift, or operator |
| M2 | Spectrometer Integration | Chemistry readings written on paper, re-keyed into Excel, lost after a month |
| M5 | Quality Tests & Auto-MTC | Mill Test Certificates typed by hand; errors, delays, no customer-wise audit trail |
| M8 | Energy & Biomass / Tonne | Power, furnace oil, biomass consumption not linked to production output |

The MVP goes live at **one plant (Srikalahasti) in 16 weeks**, rolls out to Puducherry in weeks 17–22, and sets the foundation for M3/M4/M6/M7 in phase 2.

---

## 2. Problem statement

Pulkit produces 6 lakh tonnes/year of TMT and CRS bars across three plants. Today:

- **Heat traceability is manual.** Heat logs are written in furnace-side registers. When a customer raises a complaint on a specific bundle, tracing it back to the heat, chemistry, and operator takes **2–3 days**.
- **Spectrometer data is stranded.** The OES (Optical Emission Spectrometer) in each plant prints chemistry readings for every heat, but the data lives on the lab PC or on paper. It is not tied to the heat in any queryable system.
- **Mill Test Certificates (MTCs) are typed by hand in Word/Excel.** This is slow (20–30 mins per MTC), error-prone, and creates no searchable archive. Large customers (L&T, NHAI contractors, PWD) are increasingly asking for digital MTCs.
- **Energy per tonne is a month-end guess.** Power, furnace oil, and biomass consumption are tracked at plant level, not at furnace, rolling mill, or product-grade level. The UNDP/GEF-awarded biomass gasifier's real impact per shift is invisible.

All four gaps are solvable with software that ingests data the plant already generates — it just never gets captured in one place.

---

## 3. Users & personas

### Primary users (daily)

**P1 — Furnace Operator (Induction Furnace)**
Creates heats, records charge (sponge iron %, scrap %, ferro-alloys), tapping time, temperature. Today: hand-written log. Needs: fast mobile-friendly screen at furnace cabin.

**P2 — Lab Chemist (QA)**
Pulls spectrometer sample for every heat, runs the OES, prints the result. Today: sticks printout into a register. Needs: one-tap "attach to current heat" action.

**P3 — Rolling Mill Supervisor**
Tracks which billet charged into the reheating furnace, which bar came out, which bundle number. Today: chalk-on-board + paper slips.

**P4 — Testing Lab Technician**
Does tensile, bend, rebend, elongation on sample bars. Today: logs results in a register, re-types into MTC template.

**P5 — Dispatch Officer**
Matches bundles to customer orders, generates MTC. Today: hunts through registers, types MTC, chases QA head for signature.

### Secondary users (weekly / monthly)

**P6 — QA Head** — reviews quality trends, approves borderline heats.
**P7 — Plant Head** — daily production + quality + downtime dashboard.
**P8 — Energy / Sustainability Manager** — energy per tonne, biomass displacement reporting (for UNDP filings, CBAM-readiness).
**P9 — Promoter / MD (Mr. Vinod Garg)** — multi-plant roll-up dashboard on phone.

---

## 4. Solution overview

```
┌─────────────────────────────────────────────────────────────┐
│                     JAZZU STEEL (Web + Mobile)              │
│                                                             │
│  M1: Heat Traceability      M2: Spectrometer Integration    │
│  M5: Quality & Auto-MTC     M8: Energy & Biomass / Tonne    │
└──────────▲──────────────────────▲────────────▲──────────────┘
           │                      │            │
    ┌──────┴──────┐        ┌──────┴──────┐  ┌──┴─────────────┐
    │ Shop-floor  │        │ Lab PC      │  │ Energy meters, │
    │ tablets /   │        │ OES         │  │ kWh counters,  │
    │ furnace HMI │        │ (Bruker /   │  │ oil flow,      │
    │             │        │  Spectro /  │  │ biomass weigh  │
    │             │        │  Thermo)    │  │ bridge         │
    └─────────────┘        └─────────────┘  └────────────────┘
```

Jazzu Steel sits on the **plant OT/IT boundary**. Data flows in from shop-floor tablets (operator entry), OES lab PCs (file watcher / RS-232 bridge), and energy sub-meters (Modbus TCP). Data flows out to Tally/SAP (via API) for invoicing, and to customer portals as digital MTCs.

---

## 5. Module M1 — Heat-Number Traceability

### What it does
Every heat tapped from the induction furnace gets a unique, system-generated heat number. Every downstream event (caster billet, reheating furnace charge, rolled bar, bundle, dispatch) is linked to that heat. A customer can scan a bundle tag and see the full genealogy — right back to the DRI batch and the scrap lot.

### Heat number format
```
HT-SRK-20260422-001
│    │       │      └─ Serial number (resets daily per plant)
│    │       └─ Date (YYYYMMDD)
│    └─ Plant code (SRK = Srikalahasti, PDY = Puducherry, LAG = Lagos)
└─ Entity type (HT = heat, BL = billet, BR = rolled bar, BN = bundle)
```

### Mock data — genealogy for heat HT-SRK-20260422-007

```
HEAT: HT-SRK-20260422-007
├── Furnace:       IF-02 (Induction Furnace #2, 10 MT capacity)
├── Tapped at:     2026-04-22 14:32:18
├── Tap weight:    9.82 MT
├── Operator:      Rajesh K. (EMP-0421)
├── Shift:         B (14:00–22:00)
├── Charge mix:
│   ├── Sponge iron (DRI): 7.50 MT (Fe: 88.4%)
│   ├── Scrap (HMS-1):     1.80 MT
│   ├── Ferro-silicon:     12 kg
│   ├── Ferro-manganese:   48 kg
│   └── Carbon (petcoke):  22 kg
├── Tap-to-tap time: 58 min
├── Power consumed:  6,742 kWh (685.5 kWh/tonne)
└── Downstream:
    ├── BL-SRK-20260422-031  (Billet, 125×125×6000 mm, 720 kg)
    ├── BL-SRK-20260422-032  (Billet, 125×125×6000 mm, 721 kg)
    ├── BL-SRK-20260422-033  (Billet, 125×125×6000 mm, 718 kg)
    │   └── BR-SRK-20260422-091  (Rolled, 12mm Fe500D, 1,847 m)
    │       └── BN-SRK-20260422-0412  (Bundle, 2.10 MT)
    │           └── Dispatched to: Sree Constructions, order SO-4781
    ├── BL-SRK-20260422-034  ...
    └── ... (13 billets total from this heat)
```

### Key screens (v1)
- **Heat creation** (tablet at furnace cabin) — one-tap create, charge-mix entry, tap event
- **Heat detail** (web) — full genealogy tree, downstream links
- **Bundle lookup** (web + QR scan from mobile) — paste bundle number, see complete history
- **Shift report** (auto-generated) — all heats in shift, yield %, rejects

### Success criteria
- 100% of heats captured in system within 5 minutes of tapping
- Bundle-to-heat traceability query returns in < 3 seconds
- Operator data entry time: < 90 seconds per heat (measured)

---

## 6. Module M2 — Spectrometer Integration

### What it does
Pulls chemistry readings from the OES **automatically** and attaches them to the correct heat. No re-keying. Flags out-of-spec readings in real time so the operator can correct the heat (add ferro-alloys) before tapping.

### How it integrates
Pulkit's lab uses Optical Emission Spectrometers (likely Bruker Q4 / Spectro MAXx / Thermo ARL — TBD at discovery). These instruments typically output:
- A **CSV or text file** per burn, dropped into a Windows folder, OR
- A **serial (RS-232 / USB-serial)** stream, OR
- A **database** (SQL Server on lab PC) for newer models

Jazzu Steel's **OES Bridge Agent** (a small Windows service running on the lab PC) watches for new readings and POSTs them to the Jazzu API tagged with the heat number the lab chemist selects on screen.

### Mock data — spectrometer reading for heat HT-SRK-20260422-007

```json
{
  "heat_no": "HT-SRK-20260422-007",
  "sample_no": "S2",
  "sampled_at": "2026-04-22T14:18:42+05:30",
  "sample_stage": "pre_tap",
  "instrument": "Bruker Q4 TASMAN, serial 18-4412",
  "burns": 3,
  "elements": {
    "C":  { "value": 0.228, "unit": "%", "spec_min": 0.20, "spec_max": 0.25, "status": "ok" },
    "Mn": { "value": 0.758, "unit": "%", "spec_min": 0.60, "spec_max": 1.50, "status": "ok" },
    "Si": { "value": 0.182, "unit": "%", "spec_min": 0.10, "spec_max": 0.35, "status": "ok" },
    "S":  { "value": 0.042, "unit": "%", "spec_min": 0.00, "spec_max": 0.045, "status": "warn" },
    "P":  { "value": 0.038, "unit": "%", "spec_min": 0.00, "spec_max": 0.045, "status": "ok" },
    "Cu": { "value": 0.21,  "unit": "%", "spec_min": 0.00, "spec_max": 0.40, "status": "ok" },
    "Cr": { "value": 0.11,  "unit": "%", "spec_min": 0.00, "spec_max": 0.30, "status": "ok" },
    "Ni": { "value": 0.08,  "unit": "%", "spec_min": 0.00, "spec_max": 0.30, "status": "ok" }
  },
  "ce_value": 0.398,
  "grade_target": "Fe500D",
  "verdict": "OK — proceed to tap. Sulphur on higher side, monitor next heat."
}
```

### Key screens
- **Lab PC attach screen** — simple: reading arrives → chemist picks which heat it belongs to → one-click attach
- **Heat chemistry view** — all burns for a heat, trend across samples (pre-tap S1, S2, S3)
- **Out-of-spec alert** — SMS/WhatsApp to QA head when any element is outside grade spec
- **Chemistry trend dashboard** — last 100 heats, element-wise, by furnace

### Success criteria
- 100% of heats have chemistry linked within 10 min of burn
- Zero manual re-entry of chemistry data
- Alerts fire within 60 seconds of out-of-spec burn

---

## 7. Module M5 — Quality Tests & Auto-MTC

### What it does
Captures mechanical test results (tensile, bend, rebend, elongation) from sample bars, ties them to the heat + bundle, and **auto-generates the Mill Test Certificate** (MTC) in the customer's preferred format — PDF + digitally signed + QR code for authenticity.

### IS 1786 test requirements (Fe 500D, for reference)
| Test | Requirement |
|---|---|
| Yield Strength (YS) | ≥ 500 N/mm² |
| Ultimate Tensile Strength (UTS) | ≥ 565 N/mm² |
| UTS/YS ratio | ≥ 1.08 |
| Elongation | ≥ 16% |
| Bend test | 3d mandrel — no cracks |
| Rebend test | 5d mandrel — no cracks |

### Mock data — test results for bundle BN-SRK-20260422-0412

```json
{
  "bundle_no": "BN-SRK-20260422-0412",
  "heat_no": "HT-SRK-20260422-007",
  "grade": "Fe500D",
  "diameter_mm": 12,
  "length_m": 12,
  "bundle_weight_kg": 2098,
  "tested_by": "Lakshmi P. (QC-0118)",
  "tested_at": "2026-04-22T19:14:22+05:30",
  "tensile": {
    "yield_strength_mpa":    527,
    "ultimate_tensile_mpa":  614,
    "uts_ys_ratio":          1.165,
    "elongation_pct":        18.4
  },
  "bend_test":   { "mandrel": "3d", "angle": 180, "result": "No cracks — PASS" },
  "rebend_test": { "mandrel": "5d", "angle": 135, "result": "No cracks — PASS" },
  "weight_per_meter_kg": 0.888,
  "mass_variation_pct": -0.3,
  "overall_verdict": "PASS",
  "mtc_no": "MTC-SRK-2026-04871",
  "mtc_generated_at": "2026-04-22T19:15:10+05:30"
}
```

### MTC output (auto-generated PDF — key content)
- Pulkit letterhead + BIS license number + ISO cert
- Customer name, PO number, delivery challan number
- Heat number, grade, size, quantity, bundle numbers
- Chemistry table (from M2)
- Mechanical properties table (above)
- Dimensional check (mass per metre, rib pattern)
- QA head digital signature + QR code linking to Jazzu portal for verification
- Complies with IS 1786 format conventions

### Success criteria
- MTC generation time: < 30 seconds (from "tests complete" to signed PDF)
- Zero typos in MTC (all data from system, none re-typed)
- Customer can verify MTC authenticity by scanning QR

---

## 8. Module M8 — Energy & Biomass / Tonne

### What it does
Captures energy consumption at the **furnace, reheating, and rolling mill** level, attributes it to **heats and product grades**, and produces tonne-level reporting for three purposes:
1. Cost control (₹/tonne breakdown)
2. Sustainability reporting (biomass displacement, CO₂ saved — Pulkit already reports to UNDP/GEF)
3. **CBAM-readiness** — EU's Carbon Border Adjustment Mechanism takes effect 2026; embedded emissions per tonne of steel exported will be taxed. Even if Pulkit doesn't export today, any customer who exports to EU will demand this data.

### Data sources
- **Induction furnace kWh meters** — already installed on most plants for DG/grid billing (Modbus TCP / Schneider PM series / L&T Vega)
- **Furnace oil flow meter** — on the reheating furnace inlet
- **Biomass weighbridge** — at the gasifier (daily input)
- **Grid + DG + captive power meters** — already there for billing

### Mock data — energy rollup, Srikalahasti, 22-Apr-2026, Shift B

```
PLANT: Srikalahasti                        DATE: 22-Apr-2026, Shift B (14:00-22:00)

INDUCTION FURNACE (IF-02)
  Heats completed:              7
  Total tapped weight:          68.74 MT
  Total electrical energy:      47,156 kWh
  Energy per tonne:             685.9 kWh/MT
  Benchmark (plant best month): 672 kWh/MT
  Variance:                     +2.1% (within tolerance)

REHEATING FURNACE
  Billets charged:              87 (62.64 MT)
  Furnace oil consumed:         2,864 L
  Biomass (husk) consumed:      3.2 MT
  Displaced furnace oil (est):  2,240 L  ◄ UNDP claim metric
  Energy per tonne (equiv):     8,142 kcal/MT
  CO₂ avoided (biomass):        6.8 MT CO₂e

ROLLING MILL
  Bars produced:                61.21 MT
  Mill energy:                  4,218 kWh
  Energy per tonne:             68.9 kWh/MT
  Yield (billet → bar):         97.7%
  Scale loss:                   2.3%

SHIFT TOTAL (Heat → Bar)
  Finished output:              61.21 MT
  Total energy (electrical equiv): 51,374 kWh + 2,864 L oil + 3.2 MT biomass
  ₹/MT (energy cost only):      ₹4,812
  kgCO₂/MT (scope 1+2):         1,894 kg  ◄ CBAM-relevant
```

### Key screens
- **Live energy tile** (plant head dashboard) — current kWh/MT, trend line, variance vs best shift
- **Heat-level energy breakdown** — drill into any heat, see kWh consumed for that specific tap
- **Monthly sustainability report** (auto-PDF for UNDP filing) — biomass displaced, oil avoided, CO₂ saved
- **Grade-wise cost card** — Fe500 vs Fe500D vs Fe550 — energy cost per tonne for pricing decisions
- **CBAM export report** (v1.5) — per-tonne embedded emissions, ready for European customer requests

### Success criteria
- Energy data refresh: every 5 minutes
- Heat-level energy attribution accuracy: ±3%
- Monthly sustainability report generated in < 1 minute (vs 2–3 days today)

---

## 9. Cross-cutting: multi-plant & promoter dashboard

All four modules roll up to a **group-level dashboard** for the promoter:

```
PULKIT TMT — GROUP DASHBOARD          Today: 22-Apr-2026, 21:40 IST

┌─────────────────────┬───────────┬───────────┬──────────┐
│ KPI                 │ Srikala.  │ Puduch.   │ Group    │
├─────────────────────┼───────────┼───────────┼──────────┤
│ Production MTD (MT) │ 18,472    │ 14,210    │ 32,682   │
│ Target MTD (MT)     │ 19,000    │ 14,500    │ 33,500   │
│ Achievement %       │ 97.2%     │ 98.0%     │ 97.6%    │
│ Yield (DRI→bar)     │ 91.4%     │ 90.8%     │ 91.1%    │
│ Energy kWh/MT       │ 685.9     │ 694.3     │ 689.5    │
│ MTCs generated MTD  │ 1,241     │ 962       │ 2,203    │
│ Quality rejects MTD │ 0.38%     │ 0.52%     │ 0.44%    │
│ Downtime hrs (mill) │ 14.2      │ 19.8      │ 34.0     │
└─────────────────────┴───────────┴───────────┴──────────┘

🔔 Alerts (last 2 hours):
  • SRK — IF-02 heat HT-SRK-20260422-009: sulphur = 0.047% (OUT OF SPEC)
  • PDY — Rolling mill stop: 42 min (cobble, 12mm line)
```

---

## 10. Roadmap

### Phase 1 — MVP (16 weeks, Srikalahasti)
- M1 Heat Traceability
- M2 Spectrometer Integration
- M5 Quality & Auto-MTC
- M8 Energy & Biomass / Tonne
- Group dashboard (Srikalahasti only, read-only)

### Phase 2 — Rollout (weeks 17–22, Puducherry)
- Same 4 modules, replicated
- Group dashboard goes multi-plant
- QR-code MTC verification portal (customer-facing)

### Phase 3 — Expansion (months 6–12)
- M3 Rolling Mill OEE & downtime analytics
- M4 DRI-to-billet yield loss deep dive
- M6 Dispatch & order-to-ship
- M7 Predictive quality (ML on chemistry → mechanical properties)
- SAP / Tally integration
- CBAM compliance pack (full scope-1+2+3 per tonne, per shipment)

### Phase 4 — Product (month 12+)
- Multi-tenant SaaS version
- Onboard 2nd customer (similar secondary producer)
- Publish on Jazzu website as "Jazzu Steel" product

---

## 11. Business case for Pulkit

| Cost / benefit | Estimate (annual) |
|---|---|
| MTC typing time saved (2,200/mo × 25 min × ₹200/hr) | ₹22 L |
| Complaint resolution time saved (2–3 days → 30 min) | ₹15 L (indirect) |
| Yield improvement from chemistry alerts (0.3% of 6 lakh MT × ₹55,000/MT) | ₹99 L |
| Energy optimization (1% reduction × ₹4,800/MT × 6 lakh MT) | ₹288 L |
| CBAM-readiness (avoided future revenue loss on EU-bound customers) | strategic |
| **Total quantifiable benefit (conservative, year 1)** | **₹4.24 Cr** |
| **Jazzu Steel MVP investment (implementation + year 1 license)** | **₹65–85 L** |
| **Payback** | **~3 months** |

---

## 12. What's explicitly OUT of v1 scope

- Blast furnace / BOF / coke oven / sinter plant (not Pulkit's process)
- Continuous annealing / galvanizing / coating lines (not in scope)
- Full ERP replacement — Jazzu integrates with Tally/SAP, does not replace
- Procurement, HR, finance modules
- Mobile app for customers (Phase 3)
- ML / predictive quality (Phase 3)

---

## 13. Open questions for discovery meeting

1. What OES brand/model is in each plant? (Bruker / Spectro / Thermo / Hitachi)
2. Existing SCADA / PLC brands on induction furnace and rolling mill?
3. Is there an existing MES / ERP? Tally? SAP? In-house?
4. Current digital readiness of operators — are tablets/mobiles acceptable at furnace cabin?
5. Network infrastructure — OT/IT segregation? Internet at plant?
6. Who signs off MTCs today? Digital signature acceptability?
7. Which customers demand digital MTCs already? Any EU-bound shipments?
8. Gasifier operations — who records daily biomass input? Is there a weighbridge printout?
9. Top 3 customer complaints in the last 6 months (to validate M1 priority)
10. Any prior MES/digitalization attempt? What worked / didn't?
