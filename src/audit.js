'use strict';

const fields = ['expenseId', 'route', 'decidedBy', 'at'];

function isIsoTimestamp(value) {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|[+-](\d{2}):(\d{2}))$/.exec(value);
  if (!match) return false;
  const [, year, month, day, hour, minute, second, , offsetHour = '0', offsetMinute = '0'] = match;
  const leap = Number(year) % 4 === 0 && (Number(year) % 100 !== 0 || Number(year) % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return Number(month) >= 1 && Number(month) <= 12
    && Number(day) >= 1 && Number(day) <= days[Number(month) - 1]
    && Number(hour) <= 23 && Number(minute) <= 59 && Number(second) <= 59
    && Number(offsetHour) <= 23 && Number(offsetMinute) <= 59
    && Number.isFinite(Date.parse(value));
}

function createAuditLog() {
  const entries = [];

  return {
    record(entry) {
      if (entry === null || typeof entry !== 'object'
          || ![Object.prototype, null].includes(Object.getPrototypeOf(entry))) {
        throw new TypeError('invalid audit entry');
      }
      const keys = Reflect.ownKeys(entry);
      if (keys.length !== fields.length || keys.some((key) => !fields.includes(key))) {
        throw new TypeError('invalid audit entry');
      }
      const values = {};
      for (const field of fields) {
        const descriptor = Object.getOwnPropertyDescriptor(entry, field);
        if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
          throw new TypeError('invalid audit entry');
        }
        values[field] = descriptor.value;
      }
      if (typeof values.expenseId !== 'string' || !values.expenseId.trim()
          || !['auto', 'manager', 'finance'].includes(values.route)
          || values.decidedBy !== 'policy-engine' || !isIsoTimestamp(values.at)) {
        throw new TypeError('invalid audit entry');
      }
      entries.push(values);
    },
    list() {
      return entries.map((entry) => ({ ...entry }));
    },
  };
}

module.exports = { createAuditLog };
