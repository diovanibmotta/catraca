const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../../src/features/checkin/messages');
const { decide } = require('../../src/features/checkin/service');

test('F05 mensagens exatas', () => {
  assert.deepEqual({ ...M }, {
    INVALID: 'Ingresso inválido para este evento', CANCELLED: 'Evento cancelado', NOT_CONFIRMED: 'Ingresso não confirmado',
    USED: 'Ingresso já utilizado', OK: 'Entrada liberada',
  });
});

test('F05 decide: precedência R10 em todas as combinações', () => {
  for (const evSt of ['draft', 'published', 'cancelled']) {
    assert.equal(decide(null, evSt), M.INVALID);
    for (const st of ['pending', 'confirmed', 'declined', 'cancelled', 'refunded']) {
      for (const checked of [false, true]) {
        const exp = evSt === 'cancelled' ? M.CANCELLED : st !== 'confirmed' ? M.NOT_CONFIRMED : checked ? M.USED : null;
        assert.equal(decide({ status: st, checked_in: checked }, evSt), exp, `${evSt}/${st}/${checked}`);
      }
    }
  }
});
