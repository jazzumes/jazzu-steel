# Srikalahasti cutover runbook

Matches the four-week plan in `spec.md §6`. Read all the way through
before touching a single switch on the plant floor.

## 0. Before you travel

- [ ] `infra/aws/staging` applied; `staging.jazzu.steel` green on `/healthz`.
- [ ] Secrets Manager populated: `database_url`, `service_keys`, `oidc_client`.
- [ ] Cognito users provisioned for each persona with `custom:emp_id` + `custom:roles`.
- [ ] ECR images built + pushed (CI on main). Verify:
      `aws ecr describe-images --repository-name jazzu/api | jq '.imageDetails | length'`
- [ ] Edge image QCOW2 built (`infra/edge-image/packer`) and tested on
      a laptop VM round-tripping to staging. The OES CSV drop test and
      a Modbus fake-meter tick both land in staging's DB.
- [ ] QA head has reviewed + signed off the sample MTC PDF.
- [ ] Plant IT supplied: OT VLAN CIDR, IF-01/02 kWh meter IPs, RHF oil
      flow meter config, a port in the IT switch for the edge box.

## 1. Week 13 — install + network cutover

**On-site ~2 days with plant IT. Jazzu tech lead + integration engineer.**

- [ ] Rack the NUC; attach UPS; connect to IT VLAN only (no OT VLAN direct).
- [ ] Boot the prepared QCOW2 on the NUC's hypervisor with cloud-init
      user-data (plant-specific `bootstrap.env` + UFW allow rule for the
      ops IP range).
- [ ] `systemctl status jazzu-oes-watcher jazzu-modbus-poller` — both
      running, no `Restart=` loop.
- [ ] Plant IT opens firewall exceptions:
  - Inbound **into OT zone**: none (R8).
  - Outbound **from edge box**: 443/tcp to `*.jazzu.steel`, 502/tcp to
    each listed meter IP, serial passthrough to `/dev/ttyUSB0`.
- [ ] Confirm from edge box: `curl -v https://api.jazzu.steel/api/v1/healthz` → 200.
- [ ] Tail `journalctl -u jazzu-modbus-poller -f` while plant IT
      power-cycles a breaker at IF-02. Totaliser counter on
      `https://staging.jazzu.steel/energy?plant=SRK` should move.

**Back-out:** power down the NUC. No plant systems are modified; the
cutover is safe to abort at any moment during this week.

## 2. Week 14 — shadow mode

**Operators use paper AND Jazzu. Daily parity-check.**

- [ ] Enable a daily cron on staging that emails QA head a CSV:
      `heats_registered_in_jazzu_yesterday` vs. the paper log QA
      transcribes at end-of-shift. We expect ≥99% match within 48 hours.
- [ ] Each persona logs into the web app with their Cognito credentials:
  - Operator (`EMP-0421`, role `operator`): creates a heat at the
    furnace cabin tablet, adds charge, records tap.
  - Lab chemist (`EMP-0503`, role `lab_chemist`): samples the OES, the
    Bruker Q4 drops a CSV, watcher picks it up, chemistry lands on the
    heat detail page within 10 s.
  - QC tech (`EMP-0118`, role `qc_tech`): submits a mech test for a
    bundle.
  - QA head (`EMP-0009`, role `qa_head`): generates an MTC, verifies the
    QR code on a phone.
- [ ] Daily stand-up with plant head at 09:00 IST to review yesterday's
      parity report + any operator gripes.

**Exit criteria:** 48 consecutive hours with zero missing heats and
zero out-of-spec chemistry alerts missed.

**Back-out:** operators keep writing on paper; we take Jazzu offline
and regroup. No data loss — the paper register is authoritative.

## 3. Week 15 — partial stop

**Paper stopped for heats + chemistry. MTC still hand-typed.**

- [ ] Announce at the 08:00 toolbox talk: "heat cards no longer filled
      in on paper — Jazzu only."
- [ ] Furnace-cabin tablets switch to full-screen PWA; a laminated
      cheat-sheet for the 5 common tablet errors lives on the wall.
- [ ] Lab chemist holds a printed chemistry list in reserve at the
      cabin — but does not re-enter anything.
- [ ] MTCs still typed by dispatch officer in Word. Reason: QA head
      wants one more week of observation before signing digitally.
- [ ] Incident channel: dedicated Slack + on-call phone for 24/7 week-15
      coverage (Jazzu tech lead primary; integration engineer backup).

**Back-out:** revert to paper for one shift at the operator's request;
we investigate the root cause overnight.

## 4. Week 16 — go-live

**MTC auto-generation ON. Paper logs retired.**

- [ ] Morning of Monday: QA head clicks "Generate MTC" for the first
      dispatch of the day; PDF lands in <30 s; signs digitally.
- [ ] Dispatch workflow becomes: create bundle in Jazzu → enter mech
      test → generate MTC → print MTC (or email directly to customer) →
      hand challan + MTC with the truck.
- [ ] First dispatch goes out with a QR-verified MTC. Customer receiving
      clerk scans the QR; verify page loads in under 2 seconds.
- [ ] End-of-shift retrospective: list any paper fallbacks used; pick
      the top two and assign owners by next morning.

**Exit criteria (defined in `prompt.md §10`):**
1. 100% of heats created in Jazzu within 5 min of tapping (measured).
2. 100% of heats have chemistry attached within 10 min of burn.
3. 100% of dispatches have an auto-generated MTC.
4. Daily energy/tonne report auto-generated by 08:00 next day.
5. QA head + plant head both confirm they've stopped using paper
   registers for heats, chemistry, MTCs, and energy.

If the above five hold for two consecutive weeks, we green-light
Puducherry onboarding (phase 2).

## 5. Rollback playbook

| Severity | Trigger | Action |
|---|---|---|
| **Nuisance** | One persona reports UI glitch | Log ticket. Keep going. |
| **Shift-level** | >20 min of heat-creation failures on a single shift | Revert that shift to paper. Fix within 24 h. |
| **Day-level** | Energy attribution is systematically wrong for >1 hour | Take `/energy` page offline (403); operators keep charging. Diagnose. |
| **Plant-wide** | MTC generation fails for >30 min with trucks waiting | `aws ecs update-service --cluster jazzu-staging --service jazzu-staging-api --task-definition <previous-task-def>` — re-deploy previous image. QA head switches to Word template + handwritten log until resolved. |
| **Data-integrity** | Prisma migration applied incorrectly (mis-typed schema) | `aws rds restore-db-instance-to-point-in-time --source-db-instance-identifier jazzu-staging-postgres --target-db-instance-identifier jazzu-staging-postgres-restore --restore-time $ISO` — confirm time stamp from audit_log before reinstating. |

## 6. On-call matrix (weeks 13–16)

| Role | Name | Phone | Secondary |
|---|---|---|---|
| Tech lead (primary on-call) | _<tbd>_ | _<tbd>_ | Backend engineer |
| Integration engineer (edge) | _<tbd>_ | _<tbd>_ | Tech lead |
| QA head (plant-side) | _<tbd, Pulkit>_ | _<tbd>_ | Plant head |
| Plant head (escalation) | _<tbd, Pulkit>_ | _<tbd>_ | Promoter |

Fill this in before travel.

## 7. Quick commands

```bash
# SSH into the edge box (from ops VPN):
ssh ubuntu@<edge-ip>
sudo systemctl restart jazzu-oes-watcher
sudo journalctl -u jazzu-modbus-poller -n 200 --no-pager

# Force re-attribute recent heats (cloud):
# The energy-attrib worker ticks every 60s; manual trigger:
aws ecs run-task --cluster jazzu-staging --task-definition jazzu-staging-worker \
  --overrides '{"containerOverrides":[{"name":"worker","command":["node","dist/cli/backfill-attribution.js","--since","24h"]}]}'

# Tail API logs:
aws logs tail /ecs/jazzu-staging/api --follow

# Verify an MTC end-to-end by QR token:
curl -s https://api.jazzu.steel/api/v1/verify/<token> | jq .
```
