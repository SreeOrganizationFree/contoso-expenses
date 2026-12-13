# Plan: FEAT-3 Export expenses as CSV

Issue: #3
Status: Approved
Approved-by: @sadigopugmail
Author-agent: Planner

## Goal
Provide a spreadsheet-friendly CSV export of expenses in creation order.

## Inputs
- FEAT-3 contract in `docs/backlog.json`; `labs/03-tools-mcp.md` identifies FEAT-3 as issue #3. The live issue was not available in this session.
- `docs/requirements.md`, `docs/architecture.md`, `src/server.js`, `src/expenses.js`, `src/store.js`, `test/server.test.js`, and `.github/instructions/test.instructions.md`.
- No `docs/memory/decisions.md` exists in this workspace.

## Files in scope
- `src/server.js`
- `test/csv.test.js` (new)

## Steps
1. Confirm the live issue contract matches the backlog before implementation.
2. Add CSV serialization in `src/server.js` for the specified fields, preserving store order, formatting amounts with two decimals, and escaping CSV values.
3. Add `GET /expenses.csv` using `store.list()`, returning the required content type and newline-terminated CSV without changing existing routes.
4. Add focused HTTP tests in `test/csv.test.js` for the contract and edge cases below.
5. Run `npm test` and the applicable plan check.

## Tests
- An empty store returns status 200, `content-type: text/csv; charset=utf-8`, and exactly `id,employee,date,category,amount,status,route\n`.
- Multiple created expenses appear in creation order with exactly the specified columns, including status and route, one newline-terminated line per record.
- Amounts including 0.01, 42.50, 75.00, and 75.01 have exactly two decimal places; include a valid large amount such as 1e21 to ensure no exponent notation.
- Employee values containing a comma, a double quote, LF, CR, and combinations are quoted per RFC 4180 with doubled quotes; ordinary values are not unnecessarily altered.
- Existing JSON list and individual expense routes retain their behavior.

## Risks
- Incorrect quoting or embedded newlines can corrupt exported rows; assert the exact response body.
- JavaScript number formatting can emit exponent notation for large values; test the contract's two-decimal requirement beyond the usual `toFixed` range.
- The backlog is a seed contract rather than a verified live issue; do not implement until the live contract is confirmed.

## Success criteria
- The endpoint satisfies the FEAT-3 status, content type, header, order, escaping, amount, and newline requirements exactly.
- `npm test` and the applicable plan check pass; only the files in scope change.
- The implementation PR includes `Plan: docs/plans/FEAT-3-csv-export.md` and `Closes #3`.

## Escalate to a human if
- Does the live issue #3 contract differ from the backlog, or contain additional requirements?
- Does any existing store value prevent the required CSV representation, or does implementation require an out-of-scope file?
- Tests still fail after two attempts.
