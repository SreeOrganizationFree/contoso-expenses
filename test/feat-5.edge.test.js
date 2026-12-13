'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');
const { createAuditLog } = require('../src/audit');

async function withServer(fn) {
  const { server } = createApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  }
}

async function addExpense(url, category) {
  const response = await fetch(`${url}/expenses`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ employee: 'ana', amount: 10, category, date: '2026-01-01' }),
  });
  assert.equal(response.status, 201);
  return response.json();
}

async function audit(url) {
  const response = await fetch(`${url}/audit`);
  assert.equal(response.status, 200);
  return response.json();
}

function assertRejection(entry, values) {
  assert.deepEqual(Object.keys(entry).sort(), ['at', 'categoryValues', 'status', 'type']);
  assert.equal(entry.type, 'category_filter_rejected');
  assert.equal(entry.status, 'Duplicate');
  assert.deepEqual(entry.categoryValues, values);
  assert.match(entry.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/);
  assert.equal(new Date(entry.at).toISOString(), entry.at);
}

test('FEAT-5: filtering every category retains full matching records and their order', () =>
  withServer(async (url) => {
    const categories = ['travel', 'meals', 'software', 'lodging', 'travel',
      'supplies', 'software', 'meals', 'lodging', 'supplies'];
    const created = [];
    for (const category of categories) created.push(await addExpense(url, category));
    const before = await audit(url);
    for (const category of ['travel', 'meals', 'lodging', 'supplies', 'software']) {
      const response = await fetch(`${url}/expenses?category=${category}`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), created.filter((item) => item.category === category));
    }
    const all = await fetch(`${url}/expenses?other=travel&Category=software`);
    assert.equal(all.status, 200);
    assert.deepEqual(await all.json(), created);
    assert.deepEqual(await audit(url), before);
  }));

test('FEAT-5: absent parameter and valid category on an empty store return empty lists without audit', () =>
  withServer(async (url) => {
    for (const path of ['/expenses', '/expenses?other=', '/expenses?category=travel']) {
      const response = await fetch(url + path);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), []);
    }
    assert.deepEqual(await audit(url), []);
  }));

test('FEAT-5: single empty and unknown categories return exact text and preserve existing audit', () =>
  withServer(async (url) => {
    const created = await addExpense(url, 'travel');
    const before = await audit(url);
    for (const [query, value] of [
      ['category', ''], ['category=', ''], ['category=unknown', 'unknown'],
      ['category=Travel', 'Travel'], ['category=%20travel%20', ' travel '],
      ['category=unknown%2Bvalue', 'unknown+value'],
    ]) {
      const response = await fetch(`${url}/expenses?${query}`);
      assert.equal(response.status, 400, query);
      assert.equal(await response.text(), `unknown category: ${value}`, query);
      assert.deepEqual(await audit(url), before, query);
    }
    assert.deepEqual(await (await fetch(`${url}/expenses`)).json(), [created]);
  }));

test('FEAT-5: duplicate rejection preserves decoded values, empties and duplicates in query order', () =>
  withServer(async (url) => {
    const created = await addExpense(url, 'travel');
    const initial = await audit(url);
    const cases = [
      ['category=travel&category=travel', ['travel', 'travel']],
      ['category=travel&category=software', ['travel', 'software']],
      ['category=unknown&category=software', ['unknown', 'software']],
      ['category=&category=', ['', '']],
      ['category=travel&other=x&category=&category=travel&category=meals',
        ['travel', '', 'travel', 'meals']],
      ['category=a%2Bb&%63ategory=a+b&category=%E2%98%83',
        ['a+b', 'a b', '☃']],
    ];
    const rejections = [];
    for (const [query, values] of cases) {
      const response = await fetch(`${url}/expenses?${query}`);
      assert.equal(response.status, 400, query);
      assert.equal(await response.text(), '{"errors":["Duplicate"]}', query);
      const entries = await audit(url);
      assert.equal(entries.length, initial.length + rejections.length + 1);
      assertRejection(entries[0], values);
      rejections.unshift(entries[0]);
      assert.deepEqual(entries, [...rejections, ...initial]);
    }
    const all = await fetch(`${url}/expenses`);
    assert.equal(all.status, 200);
    assert.deepEqual(await all.json(), [created]);
  }));

test('FEAT-5: mixed expense and rejection events stay newest first with original expense shape', () =>
  withServer(async (url) => {
    const first = await addExpense(url, 'travel');
    const duplicate = await fetch(`${url}/expenses?category=&category=travel`);
    assert.equal(duplicate.status, 400);
    const second = await addExpense(url, 'software');
    const entries = await audit(url);
    assert.equal(entries.length, 3);
    assertRejection(entries[1], ['', 'travel']);
    for (const [entry, item] of [[entries[0], second], [entries[2], first]]) {
      assert.deepEqual(Object.keys(entry).sort(), ['at', 'decidedBy', 'expenseId', 'route']);
      assert.equal(entry.expenseId, item.id);
      assert.equal(entry.route, item.route);
      assert.equal(entry.decidedBy, 'policy-engine');
    }
  }));

test('FEAT-5: rejection audit validation rejects malformed fields and retains existing entries', () => {
  const log = createAuditLog();
  const valid = {
    type: 'category_filter_rejected',
    status: 'Duplicate',
    categoryValues: ['', 'travel'],
    at: '2026-06-01T12:00:00.000Z',
  };
  log.record(valid);
  const before = log.list();
  const missing = { ...valid };
  delete missing.status;
  const hidden = { ...valid };
  Object.defineProperty(hidden, 'type', { value: valid.type, enumerable: false });
  const accessor = { ...valid };
  Object.defineProperty(accessor, 'status', { enumerable: true, get: () => 'Duplicate' });
  const invalid = [
    missing, hidden, accessor, { ...valid, [Symbol('extra')]: true },
    { ...valid, extra: true },
    { ...valid, type: 'other' }, { ...valid, status: 'duplicate' },
    { ...valid, status: 'Bad Request' }, { ...valid, at: 'not-a-date' },
    { ...valid, at: '2026-02-30T00:00:00.000Z' },
    { ...valid, at: 0 }, { ...valid, categoryValues: null },
    { ...valid, categoryValues: 'travel,meals' }, { ...valid, categoryValues: [] },
    { ...valid, categoryValues: ['travel'] }, { ...valid, categoryValues: ['travel', null] },
    { ...valid, categoryValues: ['travel', undefined] },
    { ...valid, categoryValues: ['travel', 2] },
  ];
  for (const entry of invalid) {
    assert.throws(() => log.record(entry), { name: 'TypeError', message: 'invalid audit entry' });
    assert.deepEqual(log.list(), before);
  }
});

test('FEAT-5: rejection audit validation rejects sparse or decorated value arrays', () => {
  const log = createAuditLog();
  const sparse = ['travel', 'meals'];
  delete sparse[1];
  const accessor = ['travel', 'meals'];
  Object.defineProperty(accessor, '1', { enumerable: true, get: () => 'meals' });
  const hidden = ['travel', 'meals'];
  Object.defineProperty(hidden, '1', { value: 'meals', enumerable: false });
  const symbol = ['travel', 'meals'];
  symbol[Symbol('extra')] = true;
  const decorated = Object.assign(['travel', 'software'], { extra: true });
  for (const categoryValues of [sparse, accessor, hidden, symbol, decorated]) {
    assert.throws(() => log.record({
      type: 'category_filter_rejected', status: 'Duplicate', categoryValues,
      at: '2026-06-01T12:00:00.000Z',
    }), { name: 'TypeError', message: 'invalid audit entry' });
    assert.deepEqual(log.list(), []);
  }
});

test('FEAT-5: recording and listing rejection events defensively copy the event and values', () => {
  const log = createAuditLog();
  const entry = {
    type: 'category_filter_rejected', status: 'Duplicate',
    categoryValues: ['', '', 'travel', 'travel'], at: '2026-06-01T12:00:00.000Z',
  };
  const expected = { ...entry, categoryValues: [...entry.categoryValues] };
  log.record(entry);
  entry.categoryValues.splice(0, 4, 'changed');
  entry.status = 'changed';
  const snapshot = log.list();
  assert.deepEqual(snapshot, [expected]);
  snapshot[0].categoryValues.push('changed');
  snapshot[0].type = 'changed';
  snapshot.push({});
  assert.deepEqual(log.list(), [expected]);
});
