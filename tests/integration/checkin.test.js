const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('../helpers/http');
const { sql, close, insertEvent, insertTicket, ORG_A, ORG_B, PARTICIPANT } = require('../helpers/db');
const M = require('../../src/features/checkin/messages');

test.after(close);

const msg = (r) => /data-testid="checkin-message">([^<]*)</.exec(r.text)?.[1].replace(/&#39;|&amp;/g, '');
const checkin = (c, ev, code) => c.post(`/organizer/events/${ev}/checkin`, { code });
const flag = async (id) => (await sql('SELECT checked_in, status FROM tickets WHERE id=$1', [id]))[0];

test('F05 as 5 mensagens, normalização e outro evento', async () => {
  const a = await new Client().login(ORG_A);
  const ev = await insertEvent();
  const other = await insertEvent();
  const ok = await insertTicket({ eventId: ev, status: 'confirmed' });
  const r1 = await checkin(a, ev, ` ${ok.code.toLowerCase()} `);
  assert.equal(r1.status, 200);
  assert.equal(msg(r1), M.OK);
  assert.deepEqual(await flag(ok.id), { checked_in: true, status: 'confirmed' });
  assert.equal(msg(await checkin(a, ev, ok.code)), M.USED);
  for (const status of ['pending', 'declined', 'cancelled', 'refunded']) {
    const t = await insertTicket({ eventId: ev, status });
    assert.equal(msg(await checkin(a, ev, t.code)), M.NOT_CONFIRMED, status);
    assert.equal((await flag(t.id)).checked_in, false);
  }
  const foreign = await insertTicket({ eventId: other, status: 'confirmed' });
  assert.equal(msg(await checkin(a, ev, foreign.code)), M.INVALID);
  assert.equal((await flag(foreign.id)).checked_in, false);
  assert.equal(msg(await checkin(a, ev, 'ZZZZZZZZ')), M.INVALID);
  assert.equal(msg(await checkin(a, ev, '')), M.INVALID);
});

test('F05 evento cancelado: painel disponível e precedência', async () => {
  const a = await new Client().login(ORG_A);
  const ev = await insertEvent({ status: 'cancelled' });
  const t = await insertTicket({ eventId: ev, status: 'confirmed' });
  assert.match((await a.get(`/organizer/events/${ev}`)).text, /name="code"/);
  assert.equal(msg(await checkin(a, ev, t.code)), M.CANCELLED);
  assert.equal((await flag(t.id)).checked_in, false);
  assert.equal(msg(await checkin(a, ev, 'ZZZZZZZZ')), M.INVALID);
});

test('F05 check-ins simultâneos: 1 liberado, demais já utilizado', async () => {
  const a = await new Client().login(ORG_A);
  for (let i = 0; i < 3; i++) {
    const ev = await insertEvent();
    const t = await insertTicket({ eventId: ev, status: 'confirmed' });
    const rs = (await Promise.all([checkin(a, ev, t.code), checkin(a, ev, t.code), checkin(a, ev, t.code)])).map(msg);
    assert.equal(rs.filter((m) => m === M.OK).length, 1, rs.join());
    assert.equal(rs.filter((m) => m === M.USED).length, 2, rs.join());
  }
});

test('F05 acesso: B => 404, participante e visitante bloqueados', async () => {
  const ev = await insertEvent();
  const t = await insertTicket({ eventId: ev, status: 'confirmed' });
  const b = await new Client().login(ORG_B);
  assert.equal((await checkin(b, ev, t.code)).status, 404);
  assert.equal((await flag(t.id)).checked_in, false);
  for (const c of [await new Client().login(PARTICIPANT), new Client()]) {
    const r = await checkin(c, ev, t.code);
    assert.notEqual(r.status, 200);
    assert.equal((await flag(t.id)).checked_in, false);
  }
});
