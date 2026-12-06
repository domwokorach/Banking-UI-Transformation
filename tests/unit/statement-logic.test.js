import { describe, it, expect } from 'vitest';
import { filterTransactions, sortTransactions } from '../../src/js/pages/statement.js';

const txns = [
  { id: 'a', date: '2026-03-03', description: 'Harbour Coffee', type: 'DD', moneyIn: null, moneyOut: 10, balance: 90 },
  { id: 'b', date: '2026-03-01', description: 'Salary', type: 'CR', moneyIn: 100, moneyOut: null, balance: 100 },
  { id: 'c', date: '2026-03-02', description: 'britannia Gas', type: 'DD', moneyIn: null, moneyOut: 30, balance: null },
];
const none = { from: '', to: '', type: '', q: '' };
const ids = (list) => list.map((t) => t.id);

describe('filterTransactions', () => {
  it('returns everything when no filter is set', () => {
    expect(ids(filterTransactions(txns, none))).toEqual(['a', 'b', 'c']);
  });
  it('treats the date range as inclusive at both ends', () => {
    expect(ids(filterTransactions(txns, { ...none, from: '2026-03-02', to: '2026-03-03' }))).toEqual(['a', 'c']);
    expect(ids(filterTransactions(txns, { ...none, from: '2026-03-03' }))).toEqual(['a']);
    expect(ids(filterTransactions(txns, { ...none, to: '2026-03-01' }))).toEqual(['b']);
  });
  it('filters by exact type', () => {
    expect(ids(filterTransactions(txns, { ...none, type: 'DD' }))).toEqual(['a', 'c']);
  });
  it('matches descriptions case-insensitively after trimming the query', () => {
    expect(ids(filterTransactions(txns, { ...none, q: '  BRITANNIA ' }))).toEqual(['c']);
  });
  it('combines all filters and can return nothing', () => {
    expect(ids(filterTransactions(txns, { from: '2026-03-01', to: '2026-03-03', type: 'DD', q: 'coffee' }))).toEqual(['a']);
    expect(filterTransactions(txns, { ...none, q: 'nothing like this' })).toEqual([]);
  });
});

describe('sortTransactions', () => {
  it('sorts by date in both directions without mutating the input', () => {
    const before = ids(txns);
    expect(ids(sortTransactions(txns, { key: 'date', dir: 'asc' }))).toEqual(['b', 'c', 'a']);
    expect(ids(sortTransactions(txns, { key: 'date', dir: 'desc' }))).toEqual(['a', 'c', 'b']);
    expect(ids(txns)).toEqual(before);
  });
  it('sorts descriptions case-insensitively', () => {
    expect(ids(sortTransactions(txns, { key: 'description', dir: 'asc' }))).toEqual(['c', 'a', 'b']);
  });
  it('sorts by type and keeps source order for equal values (stable)', () => {
    expect(ids(sortTransactions(txns, { key: 'type', dir: 'asc' }))).toEqual(['b', 'a', 'c']);
    expect(ids(sortTransactions(txns, { key: 'type', dir: 'desc' }))).toEqual(['a', 'c', 'b']);
  });
  it('sorts money columns with empty values below any amount', () => {
    expect(ids(sortTransactions(txns, { key: 'in', dir: 'desc' }))[0]).toBe('b');
    expect(ids(sortTransactions(txns, { key: 'out', dir: 'desc' }))).toEqual(['c', 'a', 'b']);
  });
  it('treats a missing balance as zero', () => {
    expect(ids(sortTransactions(txns, { key: 'balance', dir: 'asc' }))).toEqual(['c', 'a', 'b']);
  });
});
