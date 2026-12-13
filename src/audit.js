'use strict';

const fields = ['expenseId', 'route', 'decidedBy', 'at'];
const rejectionFields = ['type', 'status', 'categoryValues', 'at'];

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
      const isExpenseEntry = keys.length === fields.length
        && keys.every((key) => fields.includes(key));
      const isRejectionEntry = keys.length === rejectionFields.length
        && keys.every((key) => rejectionFields.includes(key));
      if (!isExpenseEntry && !isRejectionEntry) {
        throw new TypeError('invalid audit entry');
      }
      const expectedFields = isExpenseEntry ? fields : rejectionFields;
      const values = {};
      for (const field of expectedFields) {
        const descriptor = Object.getOwnPropertyDescriptor(entry, field);
        if (!descriptor || !descriptor.enumerable || !('value' in descriptor)) {
          throw new TypeError('invalid audit entry');
        }
        values[field] = descriptor.value;
      }
      if (isExpenseEntry) {
        if (typeof values.expenseId !== 'string' || !values.expenseId.trim()
            || !['auto', 'manager', 'finance'].includes(values.route)
            || values.decidedBy !== 'policy-engine' || !isIsoTimestamp(values.at)) {
          throw new TypeError('invalid audit entry');
        }
      } else {
        const categoryValues = values.categoryValues;
        if (values.type !== 'category_filter_rejected' || values.status !== 'Duplicate'
            || !isIsoTimestamp(values.at) || !Array.isArray(categoryValues)
            || categoryValues.length < 2) {
          throw new TypeError('invalid audit entry');
        }
        const arrayKeys = Reflect.ownKeys(categoryValues);
        if (arrayKeys.length !== categoryValues.length + 1
            || arrayKeys.some((key) => key !== 'length'
              && !(typeof key === 'string' && /^(0|[1-9]\d*)$/.test(key)
                && Number(key) < categoryValues.length))) {
          throw new TypeError('invalid audit entry');
        }
        const copiedValues = [];
        for (let index = 0; index < categoryValues.length; index += 1) {
          const descriptor = Object.getOwnPropertyDescriptor(categoryValues, String(index));
          if (!descriptor || !descriptor.enumerable || !('value' in descriptor)
              || typeof descriptor.value !== 'string') {
            throw new TypeError('invalid audit entry');
          }
          copiedValues.push(descriptor.value);
        }
        values.categoryValues = copiedValues;
      }
      entries.push(values);
    },
    list() {
      return entries.map((entry) => ({
        ...entry,
        ...(entry.categoryValues ? { categoryValues: [...entry.categoryValues] } : {}),
      }));
    },
  };
}

module.exports = { createAuditLog };
