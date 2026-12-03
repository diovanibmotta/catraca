const test = require('node:test');
const assert = require('node:assert/strict');
const { formatReais } = require('../../src/lib/money');

test('dashboard: receita formatada em reais', () => {
  assert.equal(formatReais(35000), 'R$ 350,00');
  assert.equal(formatReais(0), 'R$ 0,00');
});
