# Plan: FEAT-5 Filter expenses by category

Issue: #5
Status: Approved
Approved-by: @sadigopugmail
Author-agent: Planner

## Goal
Allow `GET /expenses?category=<name>` to return only expenses in the requested category, while preserving the existing unfiltered response and returning the contract's exact error for an unknown category.

## Inputs
The GitHub issue FEAT-5 (#5) and its contract; `docs/architecture.md`; `docs/requirements.md`; current `src/server.js`, `src/expenses.js`, and `src/store.js`; and existing server/edge test conventions. The requirements allow `travel`, `meals`, `lodging`, `supplies`, and `software`. No decision record was consulted.

## Files in scope
- `src/server.js`
- `test/feat-5.edge.test.js`

## Steps
1. Review the resolved contract questions below before implementation; do not make behavior choices for unspecified query cases.
2. Update the `GET /expenses` handler to validate a requested category against the allowed categories and return only matching expenses when a valid category is provided.
3. Return HTTP 400 with `{ "errors": ["unknown category: <name>"] }` for an unknown category, preserving the exact requested value in the error text.
4. Add focused HTTP edge tests in `test/feat-5.edge.test.js` for category filtering, unknown-category errors, and unchanged unfiltered results.
5. Run the test suite and verify that only the files in scope changed.

## Tests
- With expenses in multiple allowed categories, request each valid category and assert the response contains only matching expenses.
- Verify the exact allowed-category boundaries: `travel` and `software` are accepted, while nearby invalid values such as `Travel` and `softwarex` return 400 with the exact error text.
- With no category query parameter, verify all expenses are returned as before; also verify an empty store returns an empty array.
- Verify the unknown-category error's status, JSON shape, exact message, and use of the requested category text.
- The behavior of an empty `category` value and repeated `category` query parameters must be clarified before writing their tests.

## Risks
- Incorrectly validating against a divergent category list could reject supported categories or accept unsupported ones; use the existing allowed-category source.
- Filtering must not alter stored expenses, ordering, or the behavior of requests without the category parameter.
- The issue does not define semantics for empty or repeated category parameters; choosing behavior without clarification could break the API contract.

## Success criteria
- Valid category requests return only matching expenses, with their existing order preserved.
- An unknown category returns HTTP 400 and the exact message `unknown category: <name>`.
- Requests without `category` retain existing behavior.
- `npm test` passes, and only the two files listed in scope change.

## Escalate to a human if
- Clarification is needed on whether `category=` is an unknown category and how repeated `category` parameters should be handled.
- The existing category definitions or URL parsing behavior do not support implementing the issue contract without changing an out-of-scope file.
- Tests fail after two attempts or implementation appears to require any file outside the scope above.
