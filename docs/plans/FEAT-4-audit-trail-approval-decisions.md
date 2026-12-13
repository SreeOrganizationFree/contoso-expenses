# Plan: FEAT-4 Audit trail for approval decisions

Issue: #4
Status: Approved
Approved-by: @sadigopugmail
Author-agent: Planner

## Goal
Record every successful expense routing decision in an append-only audit log and expose the entries through `GET /audit`, newest first.

## Inputs
- GitHub issue #4, FEAT-4: Audit trail for approval decisions.
- `docs/architecture.md` and `docs/requirements.md`.
- `src/server.js`, `src/store.js`, and `src/policy.js`.
- Existing HTTP conventions in `test/server.test.js`.
- Test conventions in `.github/instructions/test.instructions.md`.
- `docs/handoffs/FEAT-4.md`.
- No `docs/memory/decisions.md` file is present.

## Files in scope
- `src/audit.js`
- `src/server.js`
- `test/feat-4.edge.test.js` (new; Tester will create it)

## Steps
1. Add `createAuditLog()` in `src/audit.js` with `record(entry)` and `list()` methods, preserving insertion order internally and returning entries without update or delete operations.
2. Extend application setup in `src/server.js` to create or accept an audit log alongside the existing store without changing existing expense routes.
3. After a successful `POST /expenses` has been stored and routed, record exactly `expenseId`, `route`, `decidedBy: "policy-engine"`, and an ISO timestamp in the audit log.
4. Add `GET /audit` returning status `200` and the audit entries in reverse insertion order as a JSON array; return an empty array when no decisions exist.
5. Add FEAT-4 HTTP and module tests in `test/feat-4.edge.test.js`, including the boundary cases and append-only behavior below.
6. Run `npm test` and the applicable plan validation after implementation; keep all changes within the files in scope.

## Tests
- `createAuditLog()` starts empty, `record()` appends an entry, and `list()` returns entries without exposing update or delete APIs.
- A successful `POST /expenses` creates exactly one audit entry containing the created expense ID, the response route, `decidedBy` exactly `"policy-engine"`, and an ISO timestamp.
- A failed or malformed `POST /expenses` creates no audit entry.
- `GET /audit` returns `200`, JSON array content, and `[]` for an empty log.
- Multiple successful posts are returned newest first, while each entry retains its own expense ID and route.
- Exercise routing-threshold boundaries with amounts one cent below, exactly at, and one cent above `100.00`, plus `1000.00` and `1000.01`; verify each successful post has one matching audit entry.
- Verify the audit response has no update or delete endpoint and that earlier entries remain unchanged after later records are added.
- Existing `GET /expenses`, `GET /expenses/:id`, and successful expense creation behavior remain unchanged.

## Risks
- Recording before the expense is successfully stored could create orphaned audit entries; record only after `store.add()` and routing succeed.
- Returning the internal array could allow callers to mutate history; `list()` should return a safe snapshot while preserving entry values.
- Reversing entries in the HTTP response must not reverse the log's append order or alter stored history.
- The existing policy implementation has a known `100.00` boundary defect tracked separately as BUG-7; this feature should not silently change `src/policy.js`.

## Success criteria
- `src/audit.js` exports the specified factory and supports append-only recording.
- Every successful `POST /expenses` produces one correctly shaped audit entry, and unsuccessful posts produce none.
- `GET /audit` returns the complete audit history newest first with the required status and JSON shape.
- Boundary and empty-state tests pass, including all required threshold edges.
- `npm test` passes and no files outside the listed scope are changed.

## Escalate to a human if
- The FEAT-4 contract requires changing routing behavior in `src/policy.js`, especially the known `100.00` BUG-7 defect.
- The desired dependency-injection or audit-log lifetime semantics conflict with the existing `createApp()` API.
- The contract requires audit persistence beyond the current in-memory service or an audit-entry schema beyond the four specified fields.
- Tests still fail after two focused implementation attempts.
