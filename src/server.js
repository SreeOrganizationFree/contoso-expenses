'use strict';

const http = require('node:http');
const { createAuditLog } = require('./audit');
const { CATEGORIES, normalizeExpense, ValidationError } = require('./expenses');
const { approvalRoute, statusForRoute } = require('./policy');
const { createStore } = require('./store');

function send(res, status, body, headers = {}) {
  const isText = typeof body === 'string';
  res.writeHead(status, {
    'content-type': isText ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    ...headers,
  });
  res.end(isText ? body : JSON.stringify(body));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk) => {
      data += chunk;
      if (data.length > 1e6) reject(new Error('payload too large'));
    });
    req.on('end', () => {
      try {
        resolve(data ? JSON.parse(data) : {});
      } catch {
        reject(new SyntaxError('invalid JSON'));
      }
    });
    req.on('error', reject);
  });
}

function csvValue(value) {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function expensesCsv(items) {
  const rows = ['id,employee,date,category,amount,status,route'];
  for (const item of items) {
    const amount = item.amount.toLocaleString('en-US', {
      useGrouping: false,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    rows.push([item.id, item.employee, item.date, item.category, amount, item.status, item.route]
      .map(csvValue).join(','));
  }
  return `${rows.join('\n')}\n`;
}

function createApp({ store = createStore(), auditLog = createAuditLog() } = {}) {
  async function handler(req, res) {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;

    if (req.method === 'GET' && path === '/health') {
      return send(res, 200, { status: 'ok' });
    }

    if (req.method === 'GET' && path === '/expenses') {
      const categoryValues = url.searchParams.getAll('category');
      if (categoryValues.length > 1) {
        auditLog.record({
          type: 'category_filter_rejected',
          status: 'Duplicate',
          categoryValues,
          at: new Date().toISOString(),
        });
        return send(res, 400, { errors: ['Duplicate'] });
      }
      if (categoryValues.length === 1) {
        const [category] = categoryValues;
        if (!CATEGORIES.includes(category)) {
          return send(res, 400, `unknown category: ${category}`);
        }
        return send(res, 200, store.list().filter((item) => item.category === category));
      }
      const items = store.list();
      const readPageParameter = (name, fallback) => {
        const values = url.searchParams.getAll(name);
        if (values.length === 0) return fallback;
        if (values.length !== 1 || !/^[0-9]+$/.test(values[0])) return null;
        const value = Number(values[0]);
        return Number.isSafeInteger(value) ? value : null;
      };
      const limit = readPageParameter('limit', 50);
      const offset = readPageParameter('offset', 0);
      if (limit === null || offset === null) {
        return send(res, 400, { errors: ['limit and offset must be non-negative integers'] });
      }

      const page = items.slice(offset, offset + Math.min(limit, 100));
      return send(res, 200, page, { 'x-total-count': String(items.length) });
    }

    if (req.method === 'GET' && path === '/expenses.csv') {
      return send(res, 200, expensesCsv(store.list()), { 'content-type': 'text/csv; charset=utf-8' });
    }

    if (req.method === 'GET' && path === '/audit') {
      return send(res, 200, auditLog.list().reverse());
    }

    if (req.method === 'POST' && path === '/expenses') {
      let body;
      try {
        body = await readJson(req);
      } catch (err) {
        return send(res, 400, { errors: [err.message] });
      }
      try {
        const expense = normalizeExpense(body);
        const route = approvalRoute(expense);
        const record = store.add({ ...expense, route, status: statusForRoute(route) });
        auditLog.record({
          expenseId: record.id,
          route,
          decidedBy: 'policy-engine',
          at: new Date().toISOString(),
        });
        return send(res, 201, record);
      } catch (err) {
        if (err instanceof ValidationError) return send(res, 400, { errors: err.errors });
        throw err;
      }
    }

    const match = path.match(/^\/expenses\/([\w-]+)$/);
    if (req.method === 'GET' && match) {
      const record = store.get(match[1]);
      return record ? send(res, 200, record) : send(res, 404, { errors: ['not found'] });
    }

    return send(res, 404, { errors: ['not found'] });
  }

  const server = http.createServer((req, res) => {
    handler(req, res).catch((err) => {
      console.error(err);
      send(res, 500, { errors: ['internal error'] });
    });
  });
  return { server, store, auditLog };
}

if (require.main === module) {
  const port = Number(process.env.PORT) || 3000;
  createApp().server.listen(port, () => {
    console.log(`Contoso Expense Service listening on http://localhost:${port}`);
  });
}

module.exports = { createApp };
