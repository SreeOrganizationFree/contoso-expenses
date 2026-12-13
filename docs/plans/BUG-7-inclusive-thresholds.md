# Plan: BUG-7 Inclusive approval thresholds

Issue: #7
Status: Approved
Approved-by: @sadigopugmail
Author-agent: Planner

## Goal
Route expenses of 100.00 to `auto`, 100.01 and 1000.00 to `manager`, and 1000.01 to `finance`, without changing threshold values.

## Inputs
- Issue #7 and [requirements](../requirements.md), FR-3 through FR-5.
- [Architecture](../architecture.md), [policy](../../src/policy.js), and [existing policy tests](../../test/policy.test.js).
- [Test conventions](../../.github/instructions/test.instructions.md) and [code owners](../../.github/CODEOWNERS).
- [Decision memory](../memory/decisions.md): D-003 and D-004 describe inclusive thresholds and policy review. The requirements and project instructions independently establish these rules.
- The [reference progress file](../../solutions/lab-05/docs/progress/BUG-7.md) describes a separate lab solution; it is not evidence that this branch has been fixed.

## Files in scope
- `src/policy.js`
- `test/policy-boundaries.test.js`

## Steps
1. After a human approves this plan, add BUG-7 policy boundary tests and confirm that the 100.00 case fails before the fix.
2. Change the `AUTO_APPROVE_MAX` comparison from `<` to `<=`; retain both threshold values and the existing manager comparison.
3. Run the boundary tests and `npm test`; verify the expected routes and statuses.
4. Run `npm run check-plan -- --plan docs/plans/BUG-7-inclusive-thresholds.md` and obtain code-owner review for the policy change.

## Tests
- Assert route and status for 99.99 and 100.00: `auto`, `approved`.
- Assert route and status for 100.01, 999.99, and 1000.00: `manager`, `pending_approval`.
- Assert route and status for 1000.01: `finance`, `pending_approval`.
- Use `node:test` and `node:assert/strict`, and prefix test names with `BUG-7`.

## Risks
- The policy is compliance-sensitive: do not change threshold values or unrelated routing behavior; require an approved plan and code-owner review.
- The 1000.00 boundary already works and must remain inclusive.

## Success criteria
- All six boundary amounts produce the specified route and status.
- `npm test` and the approved-plan check pass; only the listed product files change.
- A code owner reviews the policy change.

## Escalate to a human if
- D-003 and D-004 need to be relied on
- A threshold value or contract appears incorrect, or a product file outside the listed scope must change.
- Tests still fail after two focused implementation attempts.
