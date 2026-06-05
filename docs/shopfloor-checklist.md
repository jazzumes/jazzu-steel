# Shop-Floor Discovery — Pulkit TMT · Srikalahasti

**Purpose:** Walk out of the plant with enough information to write a scoped, priced proposal within 10 working days.
**Time on site:** 3–4 hours (including the meeting). Don't rush the walk.
**Companion:** bring `prod.md`, `demo.html` (on laptop/tablet), `leave-behind.pdf` (printed × 3).

---

## Before you leave

- [ ] Confirm time and gate pass. Who's your point of contact at the security gate?
- [ ] PPE — ask the CTO if safety shoes / helmets / glasses are provided or BYO.
- [ ] **Devices:** laptop (demo), phone (photos), notebook (paper is faster on a hot shop floor than tablets).
- [ ] Power bank — shop-floor WiFi is unreliable at best, your phone will hunt for signal.
- [ ] Print 3 copies of the leave-behind PDF.
- [ ] Re-read `prod.md` section 13 ("Open questions for discovery meeting") once in the car.
- [ ] Dress: closed shoes, full-sleeved shirt, full trousers. Hot side of the plant is genuinely hot.

**Do not** wear loose clothing, synthetic fabrics (melts near furnace), or open footwear. Don't carry valuables that might fall.

---

## Who you want to meet

Try to meet each of these people (even briefly). Each one tells you a different piece of the truth.

| Role | Likely name | What they care about | What to ask |
|---|---|---|---|
| **Promoter / MD** | Vinod Garg (founder) | Group growth, multi-plant visibility, legacy | What's the #1 metric you check in the morning? |
| **Plant Head, Srikalahasti** | (find out) | Daily production, OEE, downtime | Where do you lose the most tonnes each month? |
| **QA Head** | (find out) | IS 1786 compliance, customer complaints, MTCs | How many complaints last 6 months? How are they resolved today? |
| **Furnace in-charge** | (find out) | Heat yield, tap-to-tap time, chemistry | What do you track per heat today? On paper? |
| **Rolling mill in-charge** | (find out) | Mill speed, cobbles, pass schedule | What causes the most mill stops? |
| **Lab chemist** | (find out) | Spectrometer output, sample turnaround | What OES do you run? How is the data recorded? |
| **Plant IT / Systems guy** | (find out) | Network, ERP, who fixes broken PCs | What's on Tally / SAP today? What's on paper? |
| **Dispatch officer** | (find out) | MTC generation, customer push-back | How long does an MTC take? Any customers demanding digital MTC? |
| **Energy / sustainability manager** | (find out) | kWh/MT, UNDP reporting, biomass | How is the biomass gasifier's daily input recorded? |

**If you can only meet 3:** Plant Head, QA Head, Lab Chemist. They hold 70% of the intelligence you need.

---

## Walkthrough sequence

Ask to walk the plant in **production order** — start at the raw material yard, end at the dispatch gate. This is how you think about data flow.

### Station 1 — Raw material yard (DRI, scrap, ferro-alloys)

**See:** How are lots identified? Stickers? Chalk? Tallies? Is there a weighbridge printout? Do scrap grades actually get separated?

**Ask:**
- How do you track which DRI lot went into which heat?
- Is there a weighbridge ticket that lives anywhere digital?
- How often do you audit ferro-alloy stock?

**Red flags:** No lot identity at all → genealogy M1 will need lot capture built in. If they can't tell you which sponge iron batch went into yesterday's heat, that's actually our *opening*.

**Photo:** the weighbridge PC (if any), the scrap segregation bays.

### Station 2 — DRI kilns

**See:** Kiln instrumentation. Is there a PLC HMI? What's the sponge iron output quality check — lab test? Or eyeball?

**Ask:**
- How is Fe% in DRI output measured? How often?
- Where does that number get recorded?
- What's your sponge iron → billet yield?

**Photo:** kiln HMI screen, any local PC screens.

### Station 3 — Induction furnace (the big one)

*This is the atom of everything we're building. Spend the most time here.*

**See:**
- Is there a cabin/pulpit with a PC? What's on the screen right now?
- Is there a paper heat register? Ask to see it. Photograph one page (with permission).
- How does the operator know which heat number to use?
- Is there a charge-list taped to the wall?
- What PLC brand is on the power supply — Siemens? Allen-Bradley? ABB?
- Tap temperature — how is it measured? Immersion thermocouple? Disposable pin?

**Ask:**
- Walk me through creating a heat today — step by step.
- What happens when you need to re-check last Tuesday's heat?
- What information do you write down that you wish was already recorded?

**Red flags:**
- Operator writes nothing during the heat (= culture problem)
- PC exists but is being used for Solitaire / YouTube (= not operator-trusted)
- Multiple heat registers in multiple cabins with no reconciliation

**Photo:** a page of the heat register, the operator cabin, the PLC panel labels.

### Station 4 — Continuous caster / billet yard

**See:** How are billets numbered? Painted on? Stamped? How is the link back to heat preserved? Is there a cold-billet yard where identity can get lost?

**Ask:**
- How do you know this billet is from heat X?
- What % of billets lose their heat ID by the time they hit the reheating furnace?
- Do you ever mix billets from multiple heats into one rolling campaign?

**Red flags:** Billet IDs get lost → biggest M1 gap. Painted numbers wear off in the yard. This is a genuine operational pain, not just software.

### Station 5 — Reheating furnace

**See:** Fuel feed (furnace oil + biomass). Where's the oil flow meter? Where's the biomass weighed/measured?

**Ask:**
- How is daily biomass input recorded? (expect: paper slip)
- Who reconciles the oil consumption?
- Have you been able to quantify biomass displacement accurately for the UNDP report?

**Red flags:** biomass is "estimated" not weighed → M8 will need weighbridge integration or a simple daily-entry tablet screen.

**Photo:** the biomass gasifier + feed point, the oil flow meter.

### Station 6 — Rolling mill

**See:** Mill speed indicator, stand count, pass schedule chart on wall, cooling bed operators.

**Ask:**
- What causes the most mill stops? (cobbles, roll changes, electricals)
- Do you track stop-cause in writing? Or just in the supervisor's head?
- What's your shift OEE? (They probably don't have a real answer.)

**Red flags:** "We don't really track downtime formally" = Phase 2 M3 (OEE) is a huge opportunity. Note it, don't scope it into v1.

### Station 7 — Cooling bed + Thermex

**See:** The bundling process. How are bars counted into a bundle? How is a bundle identified (tag, paint, RFID)?

**Ask:**
- How is a bundle number assigned? Who creates it?
- Does a bundle ever get cross-contaminated with another heat's bars?
- How do you know when a bundle is ready for test vs dispatch?

### Station 8 — Testing lab

*Second most important station after the IF.*

**See:**
- **OES brand and model** (CRITICAL — photograph the name plate).
- How the lab PC is set up. Network connected? Exports to a folder?
- Universal Testing Machine (UTM) — what brand? Does it have a digital output?
- Do they do bend / rebend manually?

**Ask:**
- After a sample burn, where does the CSV/printout go?
- How many samples per heat? Pre-tap, post-tap, billet?
- Can you show me the last printout from today?
- If I asked you to look up the sulphur value for heat HT-xxx, how many places would you look?

**Red flags:**
- OES is so old it has only RS-232 out, no USB, no file export (= needs the serial bridge mode)
- Lab PC is not on the plant network (= need to fix before integration)
- No one knows where the SQL database for the OES lives (= it might not exist)

**Photo:** OES nameplate, lab PC screen, any printout.

### Station 9 — Dispatch + MTC desk

**See:** MTC template in Word/Excel. Printed test reports. Customer PO files.

**Ask:**
- Walk me through issuing an MTC from start to finish.
- Who signs it? Do they scan and email, or courier hard copy?
- Which customers demand digital MTCs? Any EU exports?
- Have you ever had to re-issue an MTC due to a typo?

**Red flags:** MTC is typed by the dispatch officer (not QA) → then QA signs without verifying = huge risk, easy wedge for us.

---

## Infrastructure / IT checks

These determine how hard integration will be.

- [ ] **OES brand + model** (Bruker / Spectro / Thermo / Hitachi / other) — photograph nameplate
- [ ] **OES output method** — CSV to folder / serial / SQL? Ask to see where a file lands.
- [ ] **PLC brands** on induction furnace, reheating furnace, rolling mill
- [ ] **Network**: is there a plant LAN? Any WiFi in production areas? Any PCs that can reach the internet?
- [ ] **Existing digital systems**: Tally? SAP? Any attendance system? Any in-house Excel that became indispensable?
- [ ] **Power**: is there UPS backup at the lab PC and any cabin we'd install an edge box?
- [ ] **IT person** — is there one on-site or does it come from a third party?
- [ ] **Mobile coverage** inside the plant — can a phone actually reach the internet from the furnace cabin?

---

## Process / culture checks

These determine whether the software will be *used*.

- [ ] How old is the paper heat register in current use? If it's pristine, they don't log heats at all.
- [ ] Ask an operator (not the plant head): "What's the thing you wish someone would fix?"
- [ ] Note: are there QR codes, barcodes, or tags anywhere on the shop floor already? What's their state?
- [ ] Ask about the last time they tried a digital system — what happened?
- [ ] Watch body language when you mention "tablets at furnace cabin". Nods vs sighs.

---

## Commercial discovery (ask these in the meeting, not on the shop floor)

- [ ] **Who signs POs?** The MD himself? Finance director? Plant head (up to what value)?
- [ ] **Budget cycle** — are they in capex season? Has digitalization spend been approved for FY26-27?
- [ ] **Any prior MES attempt?** Which vendor? What went wrong? *(This is critical — learn from their scars.)*
- [ ] **Integration priority** — Tally is almost certainly there. Is SAP on the roadmap? If yes, when?
- [ ] **Customer pressure** — which large customers are pushing for digital MTCs? Any EU exporters in their customer list?
- [ ] **CBAM awareness** — do they know about it? Do their customers ask about embedded emissions?
- [ ] **Decision timeline** — if you deliver a proposal in 10 days, how many weeks before a decision?
- [ ] **Who else evaluates** — CTO is the champion, but who else has veto power?

---

## Red flags that should make you hesitate

1. **"We tried this with XYZ consultant 3 years ago and it didn't work."** Unless you can pin down exactly why, this often repeats.
2. **"Our IT is handled by my son-in-law's company."** Family tech vendors are immovable. Either embrace them or walk.
3. **"We need it live in 8 weeks."** Say no politely. Under-promise or you'll ship broken software.
4. **Nobody can answer a specific question with specific numbers.** Tonnes, costs, kWh — all "roughly". Means data culture is weak and v1 will surface ugly truths people don't want.
5. **The plant head is visibly uncomfortable with the promoter in the room.** The software will be used by people who report to the plant head. If he's not a champion, it dies.
6. **"Can you also do [completely different thing] — like our procurement / our HR?"** Scope expansion. Decline politely, park for Phase 2+.

---

## Discovery meeting agenda (60–90 min)

Propose this structure to the CTO before the meeting.

| Time | Item | Lead |
|---|---|---|
| 0:00–0:05 | Introductions, purpose | CTO / You |
| 0:05–0:15 | You present leave-behind + 5-min demo of the heat genealogy and MTC screens | You |
| 0:15–0:40 | Promoter + plant head walkthrough: how does their plant actually work today? (Let them talk. Take notes. Don't interrupt.) | Them |
| 0:40–1:00 | **Your discovery questions** (use the 10 at the end of `prod.md`, plus any from Commercial Discovery above) | You |
| 1:00–1:20 | Shop-floor walk | Plant head |
| 1:20–1:30 | Back in the office — confirm next steps, timeline, pilot scope | You |

**Key moves in the meeting:**

- **Don't sell.** You're the expert doing due diligence for them. Ask more than you talk.
- When you present the demo, show *three* screens only: (1) the dashboard for 30 seconds, (2) a heat genealogy for 90 seconds, (3) the MTC preview for 60 seconds. Total 3 min. Then stop and let them ask.
- If they ask "can it do [X]?" — if [X] is in v1, say yes. If not, say "that's Phase 2, let me explain why" and pivot back to the four v1 modules.
- If they ask about price, answer with a range tied to scope, not a single number. "₹65–85 lakh for the Srikalahasti pilot, ₹30–40 lakh to add Puducherry, depends on what we find today."
- End the meeting by **reading back to them** what you heard. "To confirm — biggest pain is X, Y, Z. Priority is A. You want to see a proposal by date D." Watch them nod.

---

## What to commit to on the way out

- [ ] Scoped proposal within **10 working days**.
- [ ] Whether you'll visit the Puducherry plant too before proposing (preferred, but not mandatory).
- [ ] A short follow-up note summarising what you heard — send within 24 hours.

**Do not commit** to:
- A final price
- A specific go-live date
- Any feature that wasn't in the v1 scope (M1, M2, M5, M8)

---

## Back at office — within 48 hours

- [ ] Write a one-page "discovery findings" summary — what you saw, what surprised you, what it changes in the plan.
- [ ] Update `prod.md` sections:
  - Section 5 (charge mix fields match reality)
  - Section 6 (actual OES brand + integration mode)
  - Section 13 (check off answered questions, add new ones)
- [ ] Update `spec.md` section 4 with real PLC brands and network topology.
- [ ] Send a thank-you note to the CTO. Specific, not generic — mention something you saw or learned.
- [ ] Draft the scoped commercial proposal. Use the business case table in the leave-behind as the anchor.
- [ ] Make a list of the 5 hardest technical unknowns and assign each one a spike task.

---

## Handy one-liners for awkward moments

- **"So what does this cost?"** — "Between ₹65 L and ₹85 L for the Srikalahasti pilot, including implementation and year-1 support. I'll firm that up in the proposal once I've seen your OES and network — the integration work drives about 30% of the variation."
- **"Our previous attempt with [vendor] didn't work."** — "That's really useful to know. What specifically broke down — was it scope, adoption, or the tech?"
- **"Can you also do [unrelated module]?"** — "It's not in our v1 because we want to get heat traceability and MTC working flawlessly first. But it's a natural Phase 2 once you trust the platform with the basics."
- **"How is this different from SAP ME?"** — "SAP ME is built for multi-site Fortune 500 steelmakers. For a plant your size, the implementation cost alone would be what our entire v1 costs. We're purpose-built for secondary steel on the DRI + IF route — your process is our sweet spot."
- **"We need it in 8 weeks."** — "I want to tell you yes. But honestly, 16 weeks is the fastest I can ship something you'll actually trust. 8 weeks gets you a demo that breaks in production. Want to start now and have Srikalahasti live before the monsoon?"

---

## Reminder

Your biggest competitive advantage today is **you've done MES before (Jazzu MES, Jazzu Stitch)**. Most of the bigger vendors have never shipped to a secondary steel plant this size. You're the right-sized, right-domained, right-priced option. Don't undersell that. But don't oversell it either — they'll figure out quickly if you're BS-ing about steel. Admit what you don't know, promise to learn it.

Good luck. You've got this.
