# Meeting Playbook — Pulkit CTO Meeting

**Read this once before you leave. Re-skim in the car.**
Companion: `demo.html` (open on laptop), `leave-behind.pdf` (printed × 3).

---

## The mindset

You are not selling. You are a domain expert doing due diligence *for* them.
Ask more than you tell. Let silence do the work.
You already have Jazzu MES and Jazzu Stitch shipped — you don't need to prove you can build software. You need to prove you understand **their** problem. Act accordingly.

---

## 5 minutes before the meeting

- [ ] Open `demo.html` in a browser tab. Navigate to the **Dashboard**. Leave it there. Don't pre-click around — fresh clicks in front of the CTO feel real; rehearsed clicks feel canned.
- [ ] Have the **Bundle Lookup** URL (`#/lookup`) ready in another tab as insurance.
- [ ] Leave-behind printouts on the table when you sit down. Don't hand them out yet.
- [ ] Phone on silent, laptop on full brightness, charger plugged in.
- [ ] Water. Plants are hot.
- [ ] Breathe. You have more domain knowledge in your prep docs than most vendors walk in with after 3 months.

---

## The opening (2 minutes)

**Do not** start with a company intro. Do not start with a slide. Start with a question.

> "Before I show you anything — I've done some homework on Pulkit, but I'd rather hear it from you. What would a successful MES look like for you, one year from now? What would be visibly different?"

Let them answer. Take notes on paper, visibly. Write down 2–3 things they say in their own words — you'll use these back at them later.

Then hand out the leave-behind.

> "I put together a one-pager on what I think Jazzu Steel could look like for Pulkit, specifically. Take 60 seconds to skim it — we'll walk through it together."

Don't speak while they read. Sixty seconds of silence feels long but is a gift — it lets them actually read.

---

## The 3-minute demo

Open the laptop. Resist the urge to explain the architecture. Open the browser.

### Screen 1 — Bundle Lookup (90 seconds)

**Start here.** Not the dashboard. The lookup screen lands the most visceral problem first: customer complaints.

Click **Bundle Lookup** in the sidebar.

> "Imagine a customer calls tomorrow morning. A batch of 12 mm bars from last week has a weld failure on site. They give you a bundle number. Today, tracing that bundle back to a heat, a chemistry, an operator — that's a two-day scavenger hunt. Let me show you what that looks like in Jazzu Steel."

Paste `BN-SRK-20260422-0412`. Click Trace.

> "Zero point one four seconds. Bundle → MTC → bar → billet → heat → charge. Chemistry. Mechanical. Energy. Verdict. This is module M1 — heat-number traceability."

Pause. Let them look.

> "The same lookup works the other way — give me a heat, I'll show you every bundle it became and every customer it went to."

Click the **heat number** in the trace — it navigates to the heat detail.

### Screen 2 — Heat detail (60 seconds)

This is the wall-of-information screen. Don't explain it all — let it land.

> "This is one heat. Ten thousand of these a year at Srikalahasti alone."

Point to the three areas in order:

- *Chemistry panel* — "Three spectrometer samples, auto-captured from the OES. Out-of-spec flagging is real-time. Module M2."
- *Genealogy tree* — "13 billets, 58 bars, 12 bundles, 4 MTCs. All linked. All queryable."
- *Energy panel on the right* — "Furnace kWh, reheating oil displaced by biomass, mill kWh. All attributed to this one heat. Module M8. CBAM-ready from day one."

Don't dwell. Transition.

> "And when it comes time to issue an MTC — "

### Screen 3 — MTC preview (45 seconds)

Click **View MTC** (top-right of the heat detail).

> "Today this takes twenty-five minutes of typing. Every customer complains about typos. The cert that comes out of here is generated in twenty-four seconds, digitally signed, QR-verifiable. Module M5. Thirty-minute problem, thirty-second solution."

Scroll slowly through the MTC, just once. Stop. Close the laptop lid a quarter of the way.

### That's the whole demo

Total time: ~3 minutes. You showed all four modules. You did not over-narrate. You did not show the dashboard or the chemistry deep-dive or the energy screen. **That's deliberate** — you want them asking "can I see more?" not you begging them to look.

If they ask to see more, open the **Dashboard** and let them wander. Sit back. Take notes on what they click on first. *That* is where their pain actually is.

---

## Transition into discovery

After the demo, do not launch into features. Launch into their reality.

> "That's the vision. Now I'd love to understand what actually happens at Srikalahasti today. Can we walk through a normal shift? Say it's yesterday afternoon, 3pm, IF-02..."

Use the questions from `shopfloor-checklist.md`. Listen. Take notes on paper. Ask one follow-up for every statement.

Most important single question to ask:

> "If I dropped by your plant right now, what's the one broken process I would see that frustrates you most?"

Let them answer. Don't fill the silence. The answer to that question tells you what v1 actually needs to solve.

---

## Handling the 8 most likely questions

### Q1: "How much does it cost?"
> "₹65 to 85 lakh for the Srikalahasti pilot — implementation, year-one license, and support. Another ₹30 to 40 lakh to extend to Puducherry once pilot is stable. The range depends on what I find on your OES and network today — that's about 30% of the integration cost variability. I'll firm up the number in the written proposal within 10 working days."

Don't apologise for the price. Steel plants evaluate proposals in crores; this is small.

### Q2: "How is this different from SAP ME / Siemens / Rockwell?"
> "Those are built for Fortune 500 BF-BOF integrated plants. A single-plant SAP ME deployment at Tata or JSW is ₹8 to 15 crore over 18 to 24 months. For a plant your size, the implementation alone costs more than our entire Srikalahasti pilot. We're purpose-built for secondary steel on the DRI plus induction furnace route — which *is* your process. That's the difference."

### Q3: "Can it do [feature X — that's not in v1]?"
> "Not in v1. We're intentionally tight on scope because the biggest risk in MES projects is trying to boil the ocean and shipping nothing. M1, M2, M5, M8 — that's four to six months, live and stable. Once you trust the platform, [feature X] becomes Phase 2 — twelve to sixteen weeks, fixed scope, fixed price. Want me to sketch what Phase 2 could look like?"

### Q4: "We tried digitalisation before and it didn't stick. Why will this work?"
This is the most important question. Do not wave it away.
> "That's really useful to know. Can I ask — when it didn't stick, was it the technology that failed, or did people stop using it? Because those are different problems with different fixes."

Listen to the answer. If tech: "I understand, we'll design around that specifically."
If adoption: "Then the pilot plan matters more than the software. Let me show you how I'd approach week 13 through 16 — that's where most MES projects die."

### Q5: "Who else have you done this for?"
Be honest. Do not fabricate.
> "Jazzu MES and Jazzu Stitch are both deployed, but Pulkit would be our first steel plant. That's part of why I'd be a genuinely committed design partner — your success is our product. If you need a reference customer, I'd rather not be that vendor for you."

This disarms. Most people respect directness; the ones who don't are bad customers.

### Q6: "What if you disappear in a year?"
> "Two things. One — escrow: the code and database schema get deposited with a third party; if we disappear, you get it. Two — the platform is standard tech stack, Postgres plus Node, nothing exotic. Any competent IT shop can pick it up. We'll write that into the contract."

### Q7: "Can it integrate with Tally / SAP?"
> "Tally — yes, v1, we push dispatched bundles and MTC numbers nightly for invoicing. SAP — if and when you migrate, we integrate via IDoc or REST; that's a Phase 2 line item, not v1."

### Q8: "Can we see it running somewhere?"
> "Not yet — you'd be our first steel customer. But I can do two things. One — show you the Jazzu MES deployment via screen-share in the next meeting. Two — propose a two-week paid pilot at Srikalahasti where we capture heats in shadow mode alongside your paper registers. At the end of two weeks, you decide whether to commit to the full pilot. If it's not working, you've spent a few lakh and learned a lot. That de-risks it for you."

---

## Signals to read during the meeting

**Good signs:**
- They introduce you to the plant head or QA head without you asking.
- They show you the current heat register without you asking.
- The promoter walks out for a call and tells the CTO "you guys continue".
- They ask when you can come back.

**Yellow signs:**
- "We need to discuss internally" with no specific next step.
- Only one person in the room engages; others are on their phones.
- They start comparing you feature-by-feature with SAP ME.

**Red signs:**
- "We want to talk to 2–3 other vendors first." (Fine, but means you're not special yet — find the thing that makes you essential.)
- Promoter interrupts plant head repeatedly. (The plant head is the user; if he can't speak, the software won't be used.)
- "Can you do this for free as a POC? We'll pay if it works." (No. Walk out politely. Free work gets zero respect.)

---

## The close (5 minutes before end)

Don't let the meeting peter out. Take control at the 75-minute mark.

> "Can we take 5 minutes to agree on next steps? Three things —
>
> One — I heard your biggest pain is [X], second is [Y], and you want visibility on [Z]. Did I get that right?
>
> Two — I'll send a written summary within 24 hours and a scoped proposal within 10 working days.
>
> Three — what's *your* decision process after that? Who else sees the proposal, and when could we aim for a signed pilot?"

Get the last answer in particular. If they won't tell you the decision process, that's a signal.

---

## Things to never say

- "Just" — "we'll just do X" makes hard work sound trivial. It's insulting and unconvincing.
- "Industry 4.0" — overused, means nothing, everyone's already heard it from five vendors this month.
- "Best practice" — vague. Say specifically what you'll do and why.
- "Our solution" — say "Jazzu Steel" or "the platform". "Our solution" sounds like a brochure.
- "Leverage" / "synergy" / "paradigm shift" — same reason.
- Anything that starts with "Actually,..." when they're explaining their plant. They know their plant better than you do.

---

## After you leave

Back in the car before you start driving:

- [ ] 30 seconds of quiet. Don't check your phone.
- [ ] Write down the 3 things that surprised you.
- [ ] Write down the 1 question you wish you'd asked.
- [ ] Write down the most specific pain point you heard, in their exact words.

Those four items are gold for the proposal. They're also fading from memory by the minute.

Drive safe. Message within 24 hours with a short note — three specific things you heard, one next step, nothing else. Do not attach the proposal yet. Let the note land first.

---

You've got this. Go get them.
