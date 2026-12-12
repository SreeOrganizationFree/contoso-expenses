'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { validateExpense, normalizeExpense } = require('../src/expenses');
const { createApp } = require('../src/server');

const today = new Date('2026-06-15T12:00:00Z');
const base = { employee: 'ana', amount: 100, category: 'travel', date: '2026-01-10' };
const error = 'receiptId is required for expenses over 75.00';

test('requires a non-blank receipt above 75.00', () => {
  for (const receiptId of [undefined, '', '   ', null, 123]) {
    assert.deepEqual(validateExpense({ ...base, receiptId }, { today }), {
      valid: false, errors: [error],
    });
  }
  assert.deepEqual(validateExpense({ ...base, amount: 75.01 }, { today }).errors, [error]);
});

test('accepts expenses at or below 75.00 without a receipt', () => {
  for (const amount of [50, 75]) {
    assert.deepEqual(validateExpense({ ...base, amount }, { today }), { valid: true, errors: [] });
  }
});

test('preserves receipts when normalizing expenses', () => {
  for (const amount of [50, 100]) {
    const expense = normalizeExpense({ ...base, amount, receiptId: 'RCP-001' }, { today });
    assert.equal(expense.receiptId, 'RCP-001');
  }
  assert.equal('receiptId' in normalizeExpense({ ...base, amount: 50 }, { today }), false);
});

test('POST /expenses validates and stores receipts', async () => {
  const { server } = createApp();
  await new Promise((resolve) => server.listen(0, resolve));
  const url = `http://127.0.0.1:${server.address().port}/expenses`;
  try {
    const post = (expense) => fetch(url, { method: 'POST', body: JSON.stringify(expense) });
    const rejected = await post(base);
    assert.equal(rejected.status, 400);
    assert.deepEqual(await rejected.json(), { errors: [error] });

    const boundary = await post({ ...base, amount: 75 });
    assert.equal(boundary.status, 201);

    const created = await post({ ...base, receiptId: 'RCP-001' });
    assert.equal(created.status, 201);
    const record = await created.json();
    assert.equal(record.receiptId, 'RCP-001');
    const stored = await fetch(`${url}/${record.id}`);
    assert.equal(stored.status, 200);
    assert.equal((await stored.json()).receiptId, 'RCP-001');
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
