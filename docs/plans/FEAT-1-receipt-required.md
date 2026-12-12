# Plan: FEAT-1 Require a receipt for expenses over $75.00

Issue: #1
Status: Approved
Approved-by: @sadigopugmail
Author-agent: Plan agent

## Goal
Reject `POST /expenses` requests with `amount` greater than 75.00 that lack a non-empty `receiptId` field, returning 400 with the exact error text `receiptId is required for expenses over 75.00`. Amounts of exactly 75.00 do not require a receipt.

## Inputs
- FEAT-1 contract from docs/backlog.json
- GitHub issue #1 requirements
- docs/requirements.md (FR-1 through FR-6)
- src/expenses.js (validateExpense and normalizeExpense functions)
- Existing test examples in test/expenses.test.js

## Files in scope
- src/expenses.js
- test/receipts.test.js

## Steps
1. Add receiptId validation logic to `validateExpense` function: check if `amount > 75.00` and `receiptId` is missing or empty string
2. When validation fails, add the error message `receiptId is required for expenses over 75.00` to the errors array
3. Update `normalizeExpense` to preserve the `receiptId` field when present in the input
4. Create test/receipts.test.js with test cases for all scenarios

## Tests
- Boundary: 75.00 with no receiptId → passes validation
- Boundary: 75.01 with no receiptId → fails with error "receiptId is required for expenses over 75.00"
- Error: 100.00 with receiptId = "" → fails with error "receiptId is required for expenses over 75.00"
- Error: 100.00 with receiptId = "   " (whitespace) → fails with error "receiptId is required for expenses over 75.00"
- Error: 100.00 with receiptId missing → fails with error "receiptId is required for expenses over 75.00"
- Success: 100.00 with receiptId = "RCP-001" → passes, receiptId stored on record
- Success: 50.00 with no receiptId → passes (below threshold, receipt not required)
- HTTP 201 response includes receiptId when provided

## Risks
- Error text is part of the API contract and must match exactly: "receiptId is required for expenses over 75.00"
- Validation must distinguish between missing, empty, and whitespace-only receiptId
- Must not affect other validation rules (employee, amount, category, date)
- receiptId must be stored when present, unlike some optional fields that are dropped

## Success criteria
- npm test passes (all 20+ existing tests plus new receipts tests)
- Error message is exactly "receiptId is required for expenses over 75.00" (word for word)
- Boundary test passes: 75.00 → no receipt needed, 75.01 → receipt required
- All blank receiptId variants (undefined, "", "   ") rejected for amounts > 75.00
- receiptId is correctly stored on the expense record when provided
- No files changed outside src/expenses.js and test/receipts.test.js
- plan-check validation passes

## Escalate to a human if
- Contract is ambiguous or contradicts docs/requirements.md
- Changes required to src/policy.js or other files outside scope
- npm test fails after 2 implementation attempts
- Cannot match the exact error text word-for-word