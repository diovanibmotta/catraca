const test = require('node:test');
const assert = require('node:assert/strict');
const { parseReais, formatReais } = require('../../src/lib/money');
const { parseLocalInput, formatOffset } = require('../../src/lib/time');
const { newId, newCode } = require('../../src/lib/ids');

test('parseReais', () => {
  assert.equal(parseReais('100'), 10000);
  assert.equal(parseReais('100,50'), 10050);
  assert.equal(parseReais('100.5'), 10050);
  assert.equal(parseReais('0,01'), 1);
  for (const bad of ['', 'abc', '-5', '1,234', '1.2.3', null]) assert.equal(parseReais(bad), null, String(bad));
});

test('formatReais', () => {
  assert.equal(formatReais(0), 'R$ 0,00');
  assert.equal(formatReais(35000), 'R$ 350,00');
  assert.equal(formatReais(123456), 'R$ 1.234,56');
  assert.equal(formatReais(5), 'R$ 0,05');
});

test('parseLocalInput / formatOffset (-03:00)', () => {
  const d = parseLocalInput('2027-01-15T21:00');
  assert.equal(d.toISOString(), '2027-01-16T00:00:00.000Z');
  assert.equal(formatOffset(d), '2027-01-15T21:00:00-03:00');
  assert.equal(parseLocalInput('2027-02-31T10:00'), null);
  assert.equal(parseLocalInput('15/01/2027'), null);
  assert.equal(parseLocalInput(''), null);
});

test('ids e códigos', () => {
  assert.match(newId('evt'), /^evt_[0-9a-f]{10}$/);
  const codes = new Set(Array.from({ length: 2000 }, newCode));
  assert.equal(codes.size, 2000);
  for (const c of codes) assert.match(c, /^[A-HJ-NP-Z2-9]{8}$/);
});
