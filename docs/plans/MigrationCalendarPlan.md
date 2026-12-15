# Plan: MIGRATION-CALENDAR Sweden Central schedule

Issue: N/A (user-requested migration plan)
Status: Draft
Approved-by:
Author-agent: Migration Planner

## Goal
Create a business-day migration schedule for Sweden Central only, with application/server task dates, assigned resources, dependencies, exceptions, and the final replication completion date.

## Inputs
- `eval/MigrationCalendar.JSON`: 260 source rows and 1892 server entries; all proposed dates ignored.
- `eval/InScopeDrMigrateAppNServers.JSON`: used only to reconcile exact server-name matches; no NonSweden calendar is being built.
- `docs/plans/TEMPLATE.md`, `docs/architecture.md`, `docs/requirements.md`, `docs/memory/decisions.md`, and `.github/agents/MigrationPlanner.agent.md` reviewed. D-001 through D-004 do not govern migration scheduling.
- Inventory reconciliation: 1888 Sweden server names match baseline and 4 do not. Blocked application rows: 0; duplicate tuples: 0.
- Supplied Hyderabad holiday list used for 2027; supplied 2028 month/day list repeats in later years as an estimate.
- Local ExcelJS writer and reader are available; workbook was created and reopened for verification.

## Files in scope
- `docs/plans/MigrationCalendarPlan.md`
- `docs/plans/MigrationCalendarPlan.xlsx`

## Steps
1. Start Sweden Central interviews on 2027-01-11, follow source wave and application order, and keep unmapped servers in one separate final wave.
2. Assign all six consultants to interviews, with up to six applications interviewed concurrently for three business days.
3. Assign the two architects to target architecture for one business day per application, queuing by readiness and source order.
4. Complete CR approval for one business day, then infrastructure automation for one business day, after each preceding task completes.
5. Start server replication the next business day after infrastructure automation; preserve application/server input order and cap at 40 VMs per business day.
6. Review workbook Exceptions and Reconciliation before migration execution; resolve source-only server and application-label mappings.
7. Recalculate both artifacts if mappings, blockers, resource availability, dependencies, capacity, or holiday assumptions change.

### Sweden Central schedule summary

| Wave | Applications | Servers | First interview | Latest replication |
| --- | ---: | ---: | --- | --- |
| EWave00 | 9 | 33 | 2027-01-11 | 2027-01-28 |
| EWave01 | 1 | 3 | 2027-01-21 | 2027-02-01 |
| EWave02 | 4 | 9 | 2027-01-27 | 2027-02-05 |
| EWave03 | 18 | 38 | 2027-02-01 | 2027-02-19 |
| EWave04 | 2 | 44 | 2027-02-12 | 2027-02-23 |
| EWave05 | 29 | 174 | 2027-02-17 | 2027-03-19 |
| EWave06 | 13 | 159 | 2027-03-12 | 2027-04-02 |
| EWave07 | 21 | 249 | 2027-03-29 | 2027-04-26 |
| EWave08 | 43 | 243 | 2027-04-20 | 2027-05-28 |
| EWave09 | 42 | 164 | 2027-05-25 | 2027-07-01 |
| EWave11 | 69 | 245 | 2027-06-24 | 2027-08-20 |
| Unmapped (separate wave) | 1 | 531 | 2027-08-16 | 2027-09-13 |

- Sweden Central total: **252 applications, 1892 servers**.
- Latest application/server completion: **2027-09-13**.
- Only the Sweden Central calendar is included; NonSweden inventory is not scheduled.

## Tests
- Reopened the genuine XLSX with ExcelJS and verified row counts: Application Summary 253; SwedenCentralAppsNServers 1893; Exceptions 60; Reconciliation 17; Assumptions 19; Daily Capacity 146; Validation 14.
- Interview three-business-day boundary: PASS (Jan 11 plus 3 business days ends 2027-01-13.)
- One-business-day architecture and CR: PASS (Architecture and CR approval each take one business day.)
- 2027 holidays excluded: PASS (Supplied January holidays are non-working days.)
- Recurring holiday assumption applied: PASS (Recurring month/day holiday list applied from 2028 onward.)
- 40/41 VM replication boundary: PASS (The 40th VM fits; the 41st moves to the next business day.)
- All schedule boundaries are business days: PASS (All task boundaries avoid weekends and supplied holidays.)
- Task dependency chain: PASS (Each dependent task begins after the prior task completes.)
- Architect concurrency <= 2: PASS (Both architects are assigned without overlap beyond capacity.)
- Consultant concurrency <= 6: PASS (All six consultants are assigned without overlap beyond capacity.)
- Replication daily limit <= 40: PASS (Peak observed is 40/40 VMs per business day.)
- Sweden totals: PASS (252 applications; 1892 servers.)
- Source servers accounted: PASS (1892 source entries; 4 absent from baseline and listed.)
- Application end equals latest server replication: PASS (Each application ends on its latest server replication date.)
- No application code changed; `npm test` was not run because only planning artifacts changed.

## Risks
- 4 source server names are not in baseline inventory but remain scheduled from the Sweden source.
- 55 Sweden application labels do not exactly match baseline application names; exact server-name matching is used for reconciliation.
- The supplied 2028 holiday list is approximate when repeated after 2028.
- CR approval and infrastructure team capacity were not specified; dates assume availability as soon as predecessors complete.
- Replication uses the stated 40 VMs per business day; no monthly cap was specified or applied.
- Per the request to dedicate all staff to Sweden Central, six consultants are scheduled to cover up to six interviews concurrently.

## Success criteria
- Status remains Draft and Approved-by is empty; only the two requested plan artifacts are outputs.
- Workbook contains Sweden application summary, server-level schedule, exceptions, reconciliation, assumptions, daily capacity, and validation; no NonSweden calendar is included.
- Coverage is 252 applications and 1892 servers; all scheduled task boundaries are business days.
- Dependencies and six-consultant/two-architect limits are respected; no business day exceeds 40 VM replications.
- Latest Sweden Central replication completion is 2027-09-13.

## Escalate to a human if
- Reconcile the 4 source-only server names: SESKWFLXUTIL02, SESKWSPJH02, SESKWUTIL04, SESKLZIAVZEN01.
- Review 55 Sweden application labels without exact baseline application-name matches.
- Confirm whether an additional monthly replication limit or CR/infrastructure throughput limit applies.
- Confirm the recurring 2028 holiday assumption for later years and whether a different holiday calendar applies.
