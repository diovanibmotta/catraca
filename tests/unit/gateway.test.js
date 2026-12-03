const test = require('node:test');
const assert = require('node:assert/strict');
const { decide } = require('../../src/lib/gateway');
const { statusLabel } = require('../../src/lib/status');

const CASES = [
  ['4000000000000001', 'approved', 2000, 4500],
  ['4000000000000002', 'declined', 2000, 4500],
  ['4000000000000003', 'approved', 30000, 40000],
  ['4000000000000004', 'declined', 30000, 40000],
  ['4000000000009999', 'declined', 2000, 4500],
];

for (const [card, outcome, min, max] of CASES) {
  test(`F03-AC6 decide ${card.slice(-4)} -> ${outcome} ${min}-${max}ms`, () => {
    assert.deepEqual(decide(card, () => 0), { outcome, delayMs: min });
    assert.equal(decide(card, () => 0.5).delayMs, (min + max) / 2);
    const hi = decide(card, () => 0.999999).delayMs;
    assert.ok(hi >= min && hi < max);
    for (let i = 0; i < 50; i++) { const d = decide(card).delayMs; assert.ok(d >= min && d < max); }
  });
}

test('rótulos de status', () => {
  assert.deepEqual(['pending', 'confirmed', 'declined', 'cancelled', 'refunded'].map(statusLabel),
    ['pendente', 'confirmado', 'recusado', 'cancelado', 'estornado']);
});
