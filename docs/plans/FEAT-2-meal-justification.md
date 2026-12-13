# Plan: FEAT-2 Meals over the $60.00 per-diem need a justification

Issue: #2
Status: Approved
Approved-by: @sadigopugmail
Author-agent: Planner

## Goal
Require a justification for meal expenses above 60.00, with at least 10 characters after trimming, and return the exact contract error when it is missing or too short. Preserve a provided justification on the normalized expense record.

## Inputs
- FEAT-2 contract in `docs/backlog.json` and GitHub issue #2
- `docs/requirements.md` (especially FR-6: return every validation problem)
- `src/expenses.js` (`validateExpense` and `normalizeExpense`)
- `test/meals.test.js` conventions in `.github/instructions/test.instructions.md`
- Existing FEAT-1 behavior and test coverage in `src/expenses.js` and `test/receipts.test.js`

## Files in scope
- `src/expenses.js`
- `test/meals.test.js`

## Steps
1. Add validation in `validateExpense` for `category === 'meals'` and `amount > 60`: `justification` must be a string whose trimmed length is at least 10; otherwise add `justification is required for meals over 60.00`.
2. Update `normalizeExpense` to preserve `justification` when provided, consistent with the existing optional expense fields.
3. Add FEAT-2 tests for the threshold boundaries, justification length and type, unaffected categories, FEAT-1 interaction, and persistence through `POST /expenses` and `GET /expenses/:id`.

## Tests
- Boundary: a meal at 59.99 and exactly 60.00 is valid without a justification.
- Boundary: a meal at 60.01 without a justification returns exactly `justification is required for meals over 60.00`.
- A meal above 60.00 with a non-string justification or fewer than 10 characters after trimming returns the exact contract error.
- A meal above 60.00 with exactly 10 characters after trimming is valid.
- An above-threshold non-meal expense is not subject to the justification rule.
- An 80.00 meal missing both `receiptId` and `justification` reports both exact errors, without one rule masking the other.
- A provided justification is preserved on the normalized expense and in the stored expense returned by `GET /expenses/:id`.

## Risks
- The validation must use a strict `amount > 60` comparison so exactly 60.00 remains exempt.
- The trimmed length determines validity; do not silently accept whitespace padding as part of the 10-character minimum.
- FEAT-1 remains independent: a meal over 75.00 without either required field must report both errors.
- Do not add a justification requirement for other categories.

## Success criteria
- `npm test` passes with the FEAT-2 tests.
- The exact contract error is returned for invalid justifications, alongside any other validation errors.
- Boundary cases at 59.99, 60.00, and 60.01 behave as specified.
- A provided justification remains on the stored expense record.
- Plan-check accepts the approved plan before implementation; no files outside the listed scope are changed.

## Escalate to a human if
- The implementation requires changes to `src/policy.js` or any file outside the listed scope.
- The contract conflicts with existing validation behavior in a way that cannot be resolved without changing the contract.
- `npm test` still fails after two focused implementation attempts.
