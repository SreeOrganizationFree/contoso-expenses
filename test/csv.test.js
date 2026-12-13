'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');

async function withServer(fn) {
  const { server } = createApp();
  await new Promise((resolve) => server.listen(0, resolve));
  const { port } = server.address();
  try {
    await fn(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function createExpense(url, employee, amount) {
  const res = await fetch(`${url}/expenses`, {
    method: 'POST',
    body: JSON.stringify({
      employee, amount, category: 'travel', date: '2026-01-10', receiptId: 'receipt',
    }),
  });
  assert.equal(res.status, 201);
  return res.json();
}

test('FEAT-3: empty CSV contains only the header', () => withServer(async (url) => {
  const res = await fetch(`${url}/expenses.csv`);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-type'), 'text/csv; charset=utf-8');
  assert.equal(await res.text(), 'id,employee,date,category,amount,status,route\n');
}));

test('FEAT-3: CSV preserves creation order, amounts, routes and JSON endpoints', () => withServer(async (url) => {
  const records = [];
  for (const amount of [0.01, 42.5, 74.99, 75, 75.01, 150, 1e21, 1e22]) {
    records.push(await createExpense(url, 'ana', amount));
  }
  const res = await fetch(`${url}/expenses.csv`);
  assert.equal(res.status, 200);
  assert.equal(await res.text(),
    'id,employee,date,category,amount,status,route\n' +
    'exp-0001,ana,2026-01-10,travel,0.01,approved,auto\n' +
    'exp-0002,ana,2026-01-10,travel,42.50,approved,auto\n' +
    'exp-0003,ana,2026-01-10,travel,74.99,approved,auto\n' +
    'exp-0004,ana,2026-01-10,travel,75.00,approved,auto\n' +
    'exp-0005,ana,2026-01-10,travel,75.01,approved,auto\n' +
    'exp-0006,ana,2026-01-10,travel,150.00,pending_approval,manager\n' +
    'exp-0007,ana,2026-01-10,travel,999999999999999900000.00,pending_approval,finance\n' +
    'exp-0008,ana,2026-01-10,travel,10000000000000000000000.00,pending_approval,finance\n');
  assert.deepEqual(await (await fetch(`${url}/expenses`)).json(), records);
  const one = await fetch(`${url}/expenses/${records[0].id}`);
  assert.equal(one.status, 200);
  assert.deepEqual(await one.json(), records[0]);
}));

test('FEAT-3: CSV quotes commas, quotes, LF and CR', () => withServer(async (url) => {
  for (const employee of ['a,b', 'a"b', 'a\nb', 'a\rb', 'a,"\r\nb']) {
    await createExpense(url, employee, 42.5);
  }
  const res = await fetch(`${url}/expenses.csv`);
  assert.equal(await res.text(),
    'id,employee,date,category,amount,status,route\n' +
    'exp-0001,"a,b",2026-01-10,travel,42.50,approved,auto\n' +
    'exp-0002,"a""b",2026-01-10,travel,42.50,approved,auto\n' +
    'exp-0003,"a\nb",2026-01-10,travel,42.50,approved,auto\n' +
    'exp-0004,"a\rb",2026-01-10,travel,42.50,approved,auto\n' +
    'exp-0005,"a,""\r\nb",2026-01-10,travel,42.50,approved,auto\n');
}));
