'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');

async function withServer(fn, items = [
    { id: 'exp-0001' },
    { id: 'exp-0002' },
    { id: 'exp-0003' },
  ]) {
  const { server } = createApp({
    store: { list: () => items, get: (id) => items.find((item) => item.id === id) || null },
  });
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

const pagingError = {
  errors: ['limit and offset must be non-negative integers'],
};

function queryUrl(base, parameter, value, otherParameter, otherValue) {
  const query = new URLSearchParams();
  query.append(parameter, value);
  if (otherParameter) query.append(otherParameter, otherValue);
  return `${base}/expenses?${query}`;
}

async function assertInvalid(response, message) {
  assert.equal(response.status, 400, message);
  assert.deepEqual(await response.json(), pagingError, message);
}

test('FEAT-6 rejects empty, malformed, wrongly typed, and unsafe query values', () =>
  withServer(async (url) => {
    const invalidValues = [
      ['', 'empty'],
      ['+1', 'explicit plus sign'],
      ['-1', 'negative sign'],
      ['1.5', 'fractional value'],
      ['abc', 'nonnumeric value'],
      [' ', 'whitespace only'],
      [' 1', 'leading whitespace'],
      ['1 ', 'trailing whitespace'],
      ['1.0', 'decimal notation'],
      ['1e0', 'exponent notation'],
      ['true', 'boolean-like value'],
      ['null', 'null-like value'],
      ['NaN', 'NaN'],
      ['Infinity', 'infinity'],
      ['0x10', 'hexadecimal notation'],
      ['9007199254740992', 'one above the safe integer range'],
      ['999999999999999999999999999999', 'much larger than the safe integer range'],
    ];

    for (const [value, description] of invalidValues) {
      for (const [parameter, otherParameter, otherValue] of [
        ['limit', 'offset', '0'],
        ['offset', 'limit', '1'],
      ]) {
        const response = await fetch(queryUrl(url, parameter, value, otherParameter, otherValue));
        await assertInvalid(response, `${parameter} with ${description}`);
      }
    }
  }));

test('FEAT-6 returns an empty page and zero total for an empty store', () =>
  withServer(async (url) => {
    const response = await fetch(`${url}/expenses`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('x-total-count'), '0');
    assert.deepEqual(await response.json(), []);
  }, []));

test('FEAT-6 pages ordered expenses with independent defaults and an uncapped total', () => {
  const items = Array.from({ length: 105 }, (_, index) => ({ id: `exp-${index + 1}` }));
  return withServer(async (url) => {
    const cases = [
      ['', 0, 50],
      ...[49, 50, 51, 99, 100, 101].map((limit) =>
        [`?limit=${limit}`, 0, Math.min(limit, 100)]),
      ['?limit=0', 0, 0],
      ['?offset=0', 0, 50],
      ['?offset=10', 10, 60],
      ['?offset=104', 104, 105],
      ['?offset=105', 105, 105],
      ['?offset=106', 106, 106],
      ['?limit=2&offset=10', 10, 12],
    ];
    for (const [query, start, end] of cases) {
      const response = await fetch(`${url}/expenses${query}`);
      assert.equal(response.status, 200, query);
      assert.equal(response.headers.get('x-total-count'), '105', query);
      assert.deepEqual(await response.json(), items.slice(start, end), query);
    }
  }, items);
});

test('FEAT-6 paging does not mutate records or alter detail and CSV endpoints', () => {
  const items = Array.from({ length: 105 }, (_, index) => ({
    id: `exp-${String(index + 1).padStart(4, '0')}`,
    employee: `employee ${index + 1}`,
    date: '2026-01-10',
    category: 'travel',
    amount: 42.5,
    status: 'approved',
    route: 'auto',
  }));
  const original = structuredClone(items);
  return withServer(async (url) => {
    const csvBefore = await fetch(`${url}/expenses.csv`);
    assert.equal(csvBefore.status, 200);
    const csv = await csvBefore.text();
    assert.equal(csv.trimEnd().split('\n').length, 106);

    const page = await fetch(`${url}/expenses?limit=2&offset=10`);
    assert.equal(page.status, 200);
    assert.deepEqual(await page.json(), original.slice(10, 12));
    assert.deepEqual(items, original);

    const detail = await fetch(`${url}/expenses/${original[104].id}`);
    assert.equal(detail.status, 200);
    assert.deepEqual(await detail.json(), original[104]);
    const csvAfter = await fetch(`${url}/expenses.csv?limit=1&offset=10`);
    assert.equal(csvAfter.status, 200);
    assert.equal(await csvAfter.text(), csv);
    assert.deepEqual(items, original);
  }, items);
});

test('FEAT-6 rejects repeated limit or offset parameters with the exact error contract', () =>
  withServer(async (url) => {
    for (const query of [
      'limit=1&limit=2',
      'offset=0&offset=1',
      'limit=1&limit=1',
      'offset=0&offset=0',
    ]) {
      const response = await fetch(`${url}/expenses?${query}`);
      await assertInvalid(response, query);
    }
  }));

test('FEAT-6 accepts zero and safe-integer boundaries without losing total-count semantics', () =>
  withServer(async (url) => {
    const cases = [
      {
        query: 'limit=0&offset=0',
        expected: [],
      },
      {
        query: 'limit=0002&offset=0001',
        expected: [{ id: 'exp-0002' }, { id: 'exp-0003' }],
      },
      {
        query: 'limit=9007199254740991&offset=0',
        expected: [{ id: 'exp-0001' }, { id: 'exp-0002' }, { id: 'exp-0003' }],
      },
      {
        query: 'limit=1&offset=9007199254740991',
        expected: [],
      },
    ];

    for (const { query, expected } of cases) {
      const response = await fetch(`${url}/expenses?${query}`);
      assert.equal(response.status, 200, query);
      assert.equal(response.headers.get('x-total-count'), '3', query);
      assert.deepEqual(await response.json(), expected, query);
    }
  }));
