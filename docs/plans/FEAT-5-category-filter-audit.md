# Plan: FEAT-5 Filter expenses by category with audit handling
Issue: #5
Status: Approved
Approved-by: @sadigopugmail
Author-agent: Planner

## Goal
Allow `GET /expenses?category=<name>` to filter expenses as defined by FEAT-5, while preserving the existing behavior for requests without a category parameter. Treat an explicitly empty category as an unknown category, reject repeated category query values, and record each repeated-value rejection specifically in the audit trail.

## Inputs
The GitHub issue FEAT-5 (#5) contract: a single category filters expenses, an unknown category returns `400` with exact text `unknown category: <name>`, and no parameter leaves behavior unchanged. Inputs also include `docs/architecture.md`, `docs/requirements.md`, `src/expenses.js`, the FEAT-4 audit contract in `src/audit.js` and `test/feat-4.edge.test.js`, and the user decisions: a single empty category is unknown and not audited; repeated category query values are rejected with HTTP 400, the body says `Duplicate`, and the audit event retains all repeated values in request order. The category allowlist remains `travel`, `meals`, `lodging`, `supplies`, and `software`.

Proposed for human approval, following the existing error and audit conventions:
- Duplicate response: `{ "errors": ["Duplicate"] }`.
- Distinct rejection event: `{ type: "category_filter_rejected", status: "Duplicate", categoryValues: [...all repeated values in request order...], at: <ISO timestamp> }`.
- Preserve FEAT-4 successful expense entries exactly as `{ expenseId, route, decidedBy, at }` and retain their existing validation. The new event is a separate validated shape.

## Files in scope
- `src/server.js`
- `src/audit.js`
- `test/feat-5.edge.test.js` (new)
- `test/feat-4.edge.test.js`

These four implementation/test files are sufficient based on the current server, exported category allowlist, and audit module; the plan file itself is the only file changed in this planning update.

## Steps
1. Update the `GET /expenses` handler to distinguish an absent parameter, one supplied value, and repeated supplied values.
2. Use the existing exported allowlist to filter a valid single category; leave an absent parameter unfiltered.
3. Reject a single `category=` or other unknown category with HTTP 400 and the issue-defined text; record no audit event.
4. Once the proposed schemas are human-approved, reject repeated `category` parameters before single-value filtering with HTTP 400 and the proposed JSON body.
5. Record one proposed rejection event per repeated request, including every parsed category value in request order, even empty values.
6. Extend `src/audit.js` with separate validation for the approved rejection shape, retaining FEAT-4 validation and append-only behavior; copy the values array on record and list to protect audit snapshots.
7. Add FEAT-5 HTTP and audit tests and extend FEAT-4 regression tests as listed below.
8. Run `npm test` and verify implementation changes stay within the four files in scope.

## Tests
- With expenses in multiple allowed categories, request each allowed category and verify only matching expenses are returned in their existing order; include `travel` and `software` as allowlist boundary examples.
- Verify no category parameter returns all expenses unchanged, including an empty store.
- Verify a single `category=` returns HTTP 400 with FEAT-5 error text `unknown category: ` and does not change the audit log.
- Verify a single unknown value such as `category=unknown` returns HTTP 400 with `unknown category: unknown` and does not change the audit log.
- Verify repeated category parameters return HTTP 400 and exactly `{ "errors": ["Duplicate"] }` under the proposed response schema, for identical values, distinct values, exactly two values, and more than two.
- Verify one event per repeated rejection is visible in `/audit`, with exactly the proposed fields, `status: "Duplicate"`, a valid ISO timestamp, and all parsed values in request order, including duplicates and empty values.
- Verify invalid rejection events are rejected without appending; check the minimum array length of two, string values, exact fields and timestamp, and defensive copying on record and list.
- Verify repeated values do not leak filtered results or create successful-expense audit entries.
- Retain regression coverage for exactly shaped successful expense audit entries, newest-first audit order including mixed event types, and existing audit-entry validation.

## Risks
- The proposed response and distinct event schemas require human approval before implementation; the issue does not specify either schema.
- The existing audit log accepts only successful expense decision entries; introducing another shape must not weaken that validation.
- The event contains a mutable array, so record and list snapshots must not expose stored values to mutation.
- Requests with a single empty category must not generate audit entries.
- Repeated requests take the duplicate path even when a value is empty; clarify with a human if the single-empty decision is intended to override the repeated-value decision.
- Query handling must distinguish an absent parameter from an explicitly empty one and must not change unfiltered results or mutate stored expenses.

## Success criteria
- A single allowed category returns only matching expenses; absent category keeps current list behavior.
- A single empty or unknown category is rejected as specified by FEAT-5 and creates no audit event.
- Repeated category values return HTTP 400 with the proposed `{ "errors": ["Duplicate"] }` body and create one proposed rejection event retaining every value in request order, subject to human schema approval.
- Existing successful expense audit behavior and audit-entry validation continue to pass.
- Boundary and edge cases listed above are tested, `npm test` passes, and only the four files listed in scope change.

## Escalate to a human if
- The proposed response or rejection-event schema is not approved, or the human requires a different schema.
- The empty-category decision is intended to override duplicate handling when a repeated query contains an empty value.
- It is proposed to put the repeated-category audit event on an entry shape that conflicts with the existing FEAT-4 audit contract.
- The agreed audit event cannot be supported while preserving existing audit validation without changing files outside this scope.
- Tests fail after two attempts or implementation appears to require any file outside the scope above.
