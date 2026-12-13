'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateExpense } = require('../src/expenses');
const { createApp } = require('../src/server');

const today = new Date('2026-06-15T12:00:00Z');
const base = { employee: 'ana', category: 'meals', date: '2026-06-01' };
const justificationError = 'justification is required for meals over 60.00';

test('FEAT-2: meal justification threshold boundaries', () => {
  for (const amount of [59.99, 60]) {
    assert.deepEqual(validateExpense({ ...base, amount }, { today }), { valid: true, errors: [] });
  }

  assert.deepEqual(validateExpense({ ...base, amount: 60.01 }, { today }).errors, [justificationError]);
});

test('FEAT-2: requires a string with at least 10 trimmed characters', () => {
  for (const justification of [undefined, null, 123, '', '         ', ' too short ']) {
    assert.deepEqual(
      validateExpense({ ...base, amount: 70, justification }, { today }).errors,
      [justificationError],
    );
  }

  assert.deepEqual(
    validateExpense({ ...base, amount: 70, justification: ' 1234567890 ' }, { today }),
    { valid: true, errors: [] },
  );
});

test('FEAT-2: other categories are not subject to the justification rule', () => {
  assert.deepEqual(
    validateExpense({ ...base, amount: 70, category: 'supplies' }, { today }),
    { valid: true, errors: [] },
  );
});

test('FEAT-2: an 80.00 meal reports both receipt and justification errors', () => {
  assert.deepEqual(
    validateExpense({ ...base, amount: 80 }, { today }).errors,
    [
      'receiptId is required for expenses over 75.00',
      justificationError,
    ],
  );
});

test('FEAT-2: POST stores the justification for GET /expenses/:id', async () => {
  const { server } = createApp();
  await new Promise((resolve) => server.listen(0, resolve));
  const url = `http://127.0.0.1:${server.address().port}/expenses`;
  const justification = '  Client dinner, 3 people  ';

  try {
    const response = await fetch(url, {
      method: 'POST',
      body: JSON.stringify({ ...base, amount: 70, justification }),
    });
    assert.equal(response.status, 201);
    const record = await response.json();
    assert.equal(record.justification, justification);

    const stored = await fetch(`${url}/${record.id}`);
    assert.equal(stored.status, 200);
    assert.equal((await stored.json()).justification, justification);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
