'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createAuditLog } = require('../src/audit');
const { createApp } = require('../src/server');

async function withServer(fn, options) {
  const { server } = createApp(options);
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function expense(amount = 42.5, extra = {}) {
  return {
    employee: 'ana',
    amount,
    category: 'travel',
    date: '2026-06-01',
    ...(amount > 75 ? { receiptId: 'receipt-1' } : {}),
    ...extra,
  };
}

async function postExpense(url, body) {
  return fetch(`${url}/expenses`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}

test('FEAT-4: audit log starts empty and exposes append-only snapshots', () => {
  const log = createAuditLog();
  assert.deepEqual(log.list(), []);
  assert.equal(typeof log.record, 'function');
  assert.equal('update' in log, false);
  assert.equal('delete' in log, false);

  const entry = {
    expenseId: 'exp-0001',
    route: 'auto',
    decidedBy: 'policy-engine',
    at: '2026-06-01T12:00:00.000Z',
  };
  log.record(entry);
  entry.route = 'finance';

  const snapshot = log.list();
  assert.equal(snapshot.length, 1);
  assert.equal(snapshot[0].route, 'auto');
  snapshot[0].route = 'manager';
  snapshot.push({ expenseId: 'exp-forged' });
  assert.deepEqual(log.list(), [{
    expenseId: 'exp-0001',
    route: 'auto',
    decidedBy: 'policy-engine',
    at: '2026-06-01T12:00:00.000Z',
  }]);
});

test('FEAT-4: audit log rejects invalid, extra, nested, and accessor fields without recording', () => {
  const log = createAuditLog();
  const valid = {
    expenseId: 'exp-0001',
    route: 'auto',
    decidedBy: 'policy-engine',
    at: '2026-06-01T12:00:00.000Z',
  };
  const hidden = { ...valid };
  Object.defineProperty(hidden, 'extra', { value: 'hidden' });
  const accessor = { ...valid };
  Object.defineProperty(accessor, 'route', { enumerable: true, get: () => 'auto' });
  const symbol = { ...valid, [Symbol('extra')]: 'hidden' };
  const missing = { ...valid };
  delete missing.at;

  const invalid = [
    null, [], 'entry', Object.create(valid), missing, hidden, accessor, symbol,
    { ...valid, extra: 'unexpected' },
    ...Object.keys(valid).map((field) => ({ ...valid, [field]: { nested: true } })),
    { ...valid, expenseId: '' },
    { ...valid, route: 'unknown' },
    { ...valid, decidedBy: 'someone-else' },
    { ...valid, at: 'not-a-date' },
    { ...valid, at: '2026-02-30T12:00:00.000Z' },
  ];
  for (const entry of invalid) {
    assert.throws(() => log.record(entry), TypeError);
    assert.deepEqual(log.list(), []);
  }
  log.record({ ...valid, at: '2026-06-01T14:00:00+02:00' });
  assert.equal(log.list().length, 1);
});

test('FEAT-4: GET /audit returns an empty JSON array and has no mutation endpoints', () =>
  withServer(async (url) => {
    const empty = await fetch(`${url}/audit`);
    assert.equal(empty.status, 200);
    assert.match(empty.headers.get('content-type'), /^application\/json\b/);
    assert.deepEqual(await empty.json(), []);

    for (const method of ['PUT', 'PATCH', 'DELETE']) {
      const response = await fetch(`${url}/audit`, { method });
      assert.equal(response.status, 404);
      assert.deepEqual(await response.json(), { errors: ['not found'] });
    }
    assert.deepEqual(await (await fetch(`${url}/audit`)).json(), []);
  }));

test('FEAT-4: a successful expense creates one exactly shaped audit entry with an ISO timestamp', () =>
  withServer(async (url) => {
    const before = Date.now();
    const response = await postExpense(url, expense());
    const after = Date.now();
    assert.equal(response.status, 201);
    const created = await response.json();

    const auditResponse = await fetch(`${url}/audit`);
    assert.equal(auditResponse.status, 200);
    const entries = await auditResponse.json();
    assert.equal(entries.length, 1);
    const [entry] = entries;
    assert.deepEqual(Object.keys(entry).sort(), ['at', 'decidedBy', 'expenseId', 'route']);
    assert.equal(entry.expenseId, created.id);
    assert.equal(entry.route, created.route);
    assert.equal(entry.decidedBy, 'policy-engine');
    assert.match(entry.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
    assert.equal(new Date(entry.at).toISOString(), entry.at);
    assert.ok(Date.parse(entry.at) >= before && Date.parse(entry.at) <= after);
  }));

test('FEAT-4: audit history returns multiple successful decisions newest first', () =>
  withServer(async (url) => {
    const created = [];
    for (const amount of [25, 250, 1500]) {
      const response = await postExpense(url, expense(amount));
      assert.equal(response.status, 201);
      created.push(await response.json());
    }

    const response = await fetch(`${url}/audit`);
    assert.equal(response.status, 200);
    const entries = await response.json();
    assert.equal(entries.length, created.length);
    assert.deepEqual(entries.map((entry) => entry.expenseId), created.map((item) => item.id).reverse());
    for (const entry of entries) {
      const item = created.find((candidate) => candidate.id === entry.expenseId);
      assert.ok(item);
      assert.equal(entry.route, item.route);
      assert.equal(entry.decidedBy, 'policy-engine');
    }
  }));

test('FEAT-4: empty input, wrong JSON types, invalid expenses, and malformed JSON record no decision', () =>
  withServer(async (url) => {
    const empty = await fetch(`${url}/expenses`, { method: 'POST' });
    assert.equal(empty.status, 400);
    assert.deepEqual(await empty.json(), {
      errors: [
        'employee is required',
        'amount must be a positive number',
        'category must be one of: travel, meals, lodging, supplies, software',
        'date must be an ISO date (YYYY-MM-DD)',
      ],
    });

    const nullBody = await postExpense(url, null);
    assert.equal(nullBody.status, 400);
    assert.deepEqual(await nullBody.json(), { errors: ['body must be a JSON object'] });

    const wrongAmountType = await postExpense(url, expense('42.50'));
    assert.equal(wrongAmountType.status, 400);
    assert.deepEqual(await wrongAmountType.json(), { errors: ['amount must be a positive number'] });

    const malformed = await fetch(`${url}/expenses`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{nope',
    });
    assert.equal(malformed.status, 400);
    assert.deepEqual(await malformed.json(), { errors: ['invalid JSON'] });
    assert.deepEqual(await (await fetch(`${url}/audit`)).json(), []);
  }));

test('FEAT-4: an audit failure returns 500 after storage rather than reporting success', () => {
  const auditLog = {
    record() { throw new Error('audit unavailable'); },
    list() { return []; },
  };
  return withServer(async (url) => {
    const response = await postExpense(url, expense());
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { errors: ['internal error'] });
    assert.equal((await (await fetch(`${url}/expenses`)).json()).length, 1);
    assert.deepEqual(await (await fetch(`${url}/audit`)).json(), []);
  }, { auditLog });
});

test('FEAT-4: all specified routing-threshold amounts receive exactly one matching audit entry', () =>
  withServer(async (url) => {
    const amounts = [99.99, 100, 100.01, 1000, 1000.01];
    const created = [];
    for (const amount of amounts) {
      const response = await postExpense(url, expense(amount));
      assert.equal(response.status, 201, `amount ${amount} should be accepted`);
      created.push(await response.json());
    }

    const entries = await (await fetch(`${url}/audit`)).json();
    assert.equal(entries.length, amounts.length);
    for (const item of created) {
      const matches = entries.filter((entry) => entry.expenseId === item.id);
      assert.equal(matches.length, 1, `expense ${item.id} should have one audit entry`);
      assert.equal(matches[0].route, item.route);
    }
  }));
