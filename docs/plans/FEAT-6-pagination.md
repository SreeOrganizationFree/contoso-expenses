# Plan: FEAT-6 Paginate the expense list

Issue: #6
Status: Approved
Approved-by: @sadigopugmail
Author-agent: Planner

## Goal
Paginate `GET /expenses` while retaining a JSON array response and reporting the total matching expense count.

## Inputs
- [GitHub issue #6](https://github.com/SreeOrganizationFree/contoso-expenses/issues/6) and `docs/backlog.json`: default limit 50 and offset 0; limit capped at 100; non-integer or negative values return 400 with exact text `limit and offset must be non-negative integers`; `x-total-count` is the total matching expenses.
- `docs/architecture.md`, `docs/requirements.md`, `.github/copilot-instructions.md`, and `.github/instructions/test.instructions.md`.
- `src/server.js`, `src/store.js`, `test/server.test.js`, and `docs/handoffs/FEAT-6.md`. No `docs/memory/decisions.md` exists.

## Files in scope
- `docs/plans/FEAT-6-pagination.md`
- `src/server.js`
- `test/feat-6.edge.test.js` (new; Tester)

## Steps
1. Obtain human approval and resolve the contract questions below before implementing affected behavior.
2. In the `GET /expenses` handler, validate both query parameters and return the exact contract error using the existing JSON error convention for invalid values.
3. Apply defaults and the 100-item limit cap, then slice the matching list in its existing order.
4. Set `x-total-count` from the matching list before slicing and return the slice as a JSON array.
5. Add focused HTTP tests in `test/feat-6.edge.test.js`, including the boundaries and regression cases below.
6. Run `npm test` and the applicable plan check after approval; stop if changes outside scope are needed.

## Tests
- Empty store: default request returns 200, `[]`, and `x-total-count: 0`.
- With at least 101 ordered expenses, check default limit 50 and offset 0, explicit limit 49, 50, 51, 99, 100, and 101; verify exact ordered slices and the uncapped total header.
- Check offset 0, an interior offset, the last item, exactly the total, and beyond the total; check limit 0 returns an empty array with the full total.
- For each parameter, test negative integers, fractional values, and nonnumeric values: status 400 and `{ "errors": ["limit and offset must be non-negative integers"] }`. Also test one invalid parameter paired with one valid parameter.
- Verify separate defaulting when only one parameter is supplied; confirm paging does not mutate stored records or change `/expenses/:id` and `/expenses.csv`.
- If FEAT-5 is integrated, test category filtering before slicing and confirm `x-total-count` counts matching records, including zero matches; preserve FEAT-5's unknown-category behavior.
- After human clarification, cover empty, repeated, unusually formatted, and very large parameter values according to the agreed contract.

## Risks
- Counting the sliced page instead of all matching expenses gives incorrect totals; calculate the count before pagination.
- FEAT-5 also changes the list handler and may merge concurrently; preserve both contracts and resolve integration conflicts without silently expanding scope.
- Loose numeric coercion or precision loss can accept invalid inputs or produce incorrect slices; resolve ambiguous representations before implementation.
- The new default intentionally limits lists larger than 50; keep other endpoints and record order unchanged.

## Success criteria
- Issue #6 defaults, cap, error text, JSON array response, and total-count header hold for the agreed input contract.
- Boundary, regression, and applicable category-integration tests pass; `npm test` passes.
- The approved plan passes the applicable plan check and implementation changes remain within scope.

## Escalate to a human if
- Clarification is needed on whether empty values, repeated parameters, whitespace, signs, decimal or exponent notation, or integers beyond JavaScript's safe range are valid, and how repeated values are selected.
- FEAT-5 integration or conflict resolution requires changes outside the listed files, or matching semantics are unclear.
- Any other contract ambiguity arises, a scope change is needed, or tests still fail after two focused attempts.
