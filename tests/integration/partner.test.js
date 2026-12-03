const test = require('node:test');
const assert = require('node:assert/strict');
const { partner, waitFor } = require('../helpers/http');
const { sql, close, insertEvent, insertTicket } = require('../helpers/db');

test.after(close);

const OK = { buyerEmail: 'a@b.co', cardNumber: '4000000000000001' };
const buy = (e, json = OK, opts = {}) => partner(`/events/${e}/purchases`, { method: 'POST', json, ...opts });

test('F04-AC1 sem chave / chave errada: 401 nas 3 rotas, inclusive POST com corpo inválido', async () => {
  const e = await insertEvent();
  for (const key of [null, 'errada']) {
    for (const [p, m, json] of [['/events', 'GET'], [`/events/${e}/purchases`, 'POST', '{lixo'], ['/tickets/x', 'GET']]) {
      const r = await partner(p, { key, method: m, json });
      assert.equal(r.status, 401);
      assert.deepEqual(r.body, { error: 'unauthorized' });
    }
  }
});

test('F04-AC2 listagem: só publicado, campos exatos, startsAt -03:00, vagas', async () => {
  const [d, p, c] = [await insertEvent({ status: 'draft' }), await insertEvent({ capacity: 3 }), await insertEvent({ status: 'cancelled' })];
  await insertTicket({ eventId: p, status: 'confirmed' });
  const r = await partner('/events');
  assert.equal(r.status, 200);
  const ids = r.body.map((x) => x.id);
  assert.ok(ids.includes(p) && !ids.includes(d) && !ids.includes(c));
  const ev = r.body.find((x) => x.id === p);
  assert.deepEqual(Object.keys(ev).sort(), ['availableSeats', 'id', 'name', 'priceCents', 'startsAt']);
  assert.equal(ev.priceCents, 10000);
  assert.equal(ev.availableSeats, 2);
  assert.match(ev.startsAt, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}-03:00$/);
});

test('F04-AC3/AC5 compra 202 pending e consulta do ticket', async () => {
  const e = await insertEvent();
  const t0 = Date.now();
  const r = await buy(e);
  assert.equal(r.status, 202);
  assert.ok(Date.now() - t0 < 1000);
  assert.deepEqual(Object.keys(r.body).sort(), ['code', 'status', 'ticketId']);
  assert.equal(r.body.status, 'pending');
  const q = await partner(`/tickets/${r.body.ticketId}`);
  assert.deepEqual(q.body, { ticketId: r.body.ticketId, code: r.body.code, eventId: e, status: q.body.status, checkedIn: false });
  await waitFor(async () => (await partner(`/tickets/${r.body.ticketId}`)).body.status === 'confirmed');
  const other = await insertTicket({ eventId: e, channel: 'storefront' });
  assert.equal((await partner(`/tickets/${other.id}`)).body.code, other.code);
  const miss = await partner('/tickets/tkt_nao');
  assert.equal(miss.status, 404);
  assert.deepEqual(miss.body, { error: 'ticket_not_found' });
});

test('F04-AC4 erros em ordem 422 -> 404 -> 409', async () => {
  const e = await insertEvent({ capacity: 1 });
  for (const j of [undefined, {}, { cardNumber: OK.cardNumber }, { ...OK, buyerEmail: 'x' }, { ...OK, cardNumber: '123' }, '{quebrado']) {
    const r = await buy(e, j);
    assert.equal(r.status, 422, JSON.stringify(j));
    assert.deepEqual(r.body, { error: 'invalid_request' });
  }
  assert.equal((await buy('evt_nao', { ...OK, cardNumber: '1' })).status, 422);
  for (const id of ['evt_nao', await insertEvent({ status: 'draft' }), await insertEvent({ status: 'cancelled' })]) {
    const r = await buy(id);
    assert.equal(r.status, 404);
    assert.deepEqual(r.body, { error: 'event_not_available' });
  }
  assert.equal((await buy(e)).status, 202);
  const full = await buy(e);
  assert.equal(full.status, 409);
  assert.deepEqual(full.body, { error: 'sold_out' });
  assert.equal((await partner('/nada')).status, 404);
});

test('F04-AC6 rajada 30x em lotação 5, 3 rodadas, eventos novos', async () => {
  for (let round = 0; round < 3; round++) {
    const e = await insertEvent({ capacity: 5 });
    const rs = await Promise.all(Array.from({ length: 30 }, () => buy(e)));
    assert.equal(rs.filter((r) => r.status === 202).length, 5);
    assert.equal(rs.filter((r) => r.status === 409).length, 25);
    assert.equal((await sql("SELECT count(*)::int n FROM tickets WHERE event_id=$1 AND channel='partner'", [e]))[0].n, 5);
  }
});
