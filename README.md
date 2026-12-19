# Contoso Expense Service (GH-600 lab repository)

A small Node.js service that validates expense claims and routes them to an approver. In the GH-600 labs a team of GitHub Copilot agents (planner, implementer, tester, reviewers, an orchestrator) extends it feature by feature, under the guardrails you configure.

## Labs

Start with **[labs/00-setup.md](labs/00-setup.md)**, then follow the labs in order: [labs/README.md](labs/README.md).

Students: do not clone this repository directly. Select **Use this template > Create a new repository** to make your own public copy, then clone that copy (the setup guide walks you through it).

## Quick start

```bash
npm ci      # no dependencies; creates nothing but proves npm works
npm test    # 20 tests should pass
npm start   # http://localhost:3000/health
```

Try it:

```bash
curl -s -X POST localhost:3000/expenses -H 'content-type: application/json' \
  -d '{"employee":"ana","amount":42.5,"category":"travel","date":"2026-01-10"}'
```

## API

| Method and route | Body or query parameters | Response |
| --- | --- | --- |
| `GET /health` | None | `200` with `{"status":"ok"}`. |
| `GET /expenses` | Optional `category`, `limit`, and `offset` query parameters; see below. | `200` with an array of expenses. Unfiltered responses include the `x-total-count` header. |
| `GET /expenses.csv` | None | `200` with all expenses as CSV, with columns `id,employee,date,category,amount,status,route`. |
| `GET /expenses/:id` | `id` is a path parameter containing word characters or hyphens; no body or query parameters. | `200` with the expense, or `404` with `{"errors":["not found"]}`. |
| `POST /expenses` | JSON body described below; no query parameters. | `201` with the created expense, or `400` with an `errors` array. |
| `GET /audit` | None | `200` with audit entries, newest first. |

For `GET /expenses`, `category` may occur once and must be `travel`, `meals`,
`lodging`, `supplies`, or `software`. A valid category returns all matching
expenses without pagination or `x-total-count`; `limit` and `offset` are ignored
when `category` is present. A repeated `category` returns `400` with
`{"errors":["Duplicate"]}`. An unknown category returns `400` as plain text:
`unknown category: <category>`, with the supplied value in place of `<category>`.

Without `category`, `limit` and `offset` must each occur at most once and contain
only digits representing a safe integer. They default to `50` and `0`; `limit`
is capped at `100`. Invalid values return `400` with
`{"errors":["limit and offset must be non-negative integers"]}`.

The `POST /expenses` body accepts:

- `employee`: required non-empty string, trimmed before storage.
- `amount`: required positive number with at most two decimal places.
- `category`: required; one of `travel`, `meals`, `lodging`, `supplies`, or `software`.
- `date`: required valid `YYYY-MM-DD` date, not in the future.
- `description`: optional string of at most 200 characters.
- `receiptId`: required as a non-empty string when `amount` is over `75.00`.
- `justification`: required as a string of at least 10 characters after trimming
  when `category` is `meals` and `amount` is over `60.00`.

The server returns the following exact validation error texts in the `errors`
array; multiple errors may be returned together:

- `body must be a JSON object`
- `employee is required`
- `amount must be a positive number`
- `amount must have at most 2 decimal places`
- `receiptId is required for expenses over 75.00`
- `justification is required for meals over 60.00`
- `category must be one of: travel, meals, lodging, supplies, software`
- `date must be an ISO date (YYYY-MM-DD)`
- `date cannot be in the future`
- `description must be a string of at most 200 characters`

Malformed JSON returns `invalid JSON`, and a request body over 1,000,000
JavaScript string code units returns `payload too large`, each in a `400`
`errors` array. Unknown routes or unsupported methods return `404` with
`{"errors":["not found"]}`. Unexpected server errors return `500` with
`{"errors":["internal error"]}`.

## Lab tooling

| Command | Used in | What it does |
| --- | --- | --- |
| `node scripts/seed-issues.js` | Setup | Creates the backlog issues FEAT-1 to DOCS-8 in your repository (needs `gh`) |
| `npm run check-plan -- --plan <file>` | Labs 1-2 | Validates a plan file; in CI it also checks scope against the PR diff |
| `npm run eval -- --plan <file>` | Lab 5 | Evaluation scorecard: tests, spec golden cases, secrets, plan, scope |
| `node scripts/agent-policy.js` | Lab 6 | `preToolUse` hook that blocks risky agent actions |
| `node scripts/catch-up.js <lab> --owner <login>` | Any | Copies reference solutions for labs 1..N |
| `bash instructor/verify-labs.sh` | Instructors | Replays all six labs end to end with the reference files (73 checks) |

See `docs/architecture.md` and `docs/requirements.md`.
