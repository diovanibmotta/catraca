const test = require('node:test');
const assert = require('node:assert/strict');
const { availableSeats } = require('../../src/lib/seats');

test('R05: disponíveis = lotação − ocupadas', () => {
  assert.equal(availableSeats({ status: 'published', capacity: 5 }, 3), 2);
  assert.equal(availableSeats({ status: 'published', capacity: 5 }, 0), 5);
  assert.equal(availableSeats({ status: 'draft', capacity: 5 }, 1), 4);
});

test('R05: nunca negativo; cancelado = 0', () => {
  assert.equal(availableSeats({ status: 'published', capacity: 2 }, 9), 0);
  assert.equal(availableSeats({ status: 'cancelled', capacity: 5 }, 0), 0);
  assert.equal(availableSeats({ status: 'cancelled', capacity: 100 }, 3), 0);
});
