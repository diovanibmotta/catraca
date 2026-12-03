const test = require('node:test');
const assert = require('node:assert/strict');
const { parseEventForm } = require('../../src/features/events/validate');

const now = new Date('2026-01-01T12:00:00-03:00');
const ok = { name: 'Show', location: 'Bar', capacity: '2', price: '100,00', startsAt: '2026-02-01T20:00' };

test('F02 validação: válido', () => {
  const r = parseEventForm(ok, now);
  assert.equal(r.value.priceCents, 10000);
  assert.equal(r.value.capacity, 2);
});

test('F02 validação: rejeita cada campo inválido', () => {
  for (const patch of [
    { name: '  ' }, { location: '' }, { capacity: '0' }, { capacity: '1.5' }, { capacity: 'abc' }, { capacity: '-1' },
    { price: '0' }, { price: '0,00' }, { price: 'x' }, { startsAt: '2025-12-31T20:00' }, { startsAt: '' }, { startsAt: '2026-02-31T20:00' },
  ]) {
    assert.ok(parseEventForm({ ...ok, ...patch }, now).error, JSON.stringify(patch));
  }
  assert.ok(parseEventForm(undefined, now).error);
});
