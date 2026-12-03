const test = require('node:test');
const assert = require('node:assert/strict');
const { Client, sleep } = require('../helpers/http');
const { sql, close, insertEvent, insertTicket, ORG_A, ORG_B, PARTICIPANT } = require('../helpers/db');

test.after(close);

const org = (email = ORG_A) => new Client().login(email);
const status = async (id) => (await sql('SELECT status FROM tickets WHERE id=$1', [id]))[0].status;
const evStatus = async (id) => (await sql('SELECT status FROM events WHERE id=$1', [id]))[0].status;

test('F06-AC1/AC3 cancela: confirmed->refunded, pending->cancelled, demais intactos', async () => {
  const e = await insertEvent();
  const t = {};
  for (const s of ['confirmed', 'pending', 'declined', 'cancelled', 'refunded']) t[s] = await insertTicket({ eventId: e, status: s });
  const ci = await insertTicket({ eventId: e, status: 'confirmed', checkedIn: true });
  const r = await (await org()).post(`/organizer/events/${e}/cancel`, {});
  assert.equal(r.status, 303);
  assert.equal(r.location, `/organizer/events/${e}`);
  assert.equal(await evStatus(e), 'cancelled');
  assert.equal(await status(t.confirmed.id), 'refunded');
  assert.equal(await status(t.pending.id), 'cancelled');
  assert.equal(await status(t.declined.id), 'declined');
  assert.equal(await status(t.cancelled.id), 'cancelled');
  assert.equal(await status(t.refunded.id), 'refunded');
  assert.equal((await sql('SELECT cancelled_at FROM events WHERE id=$1', [e]))[0].cancelled_at !== null, true);
  assert.equal(await status(ci.id), 'refunded');
});

test('F06-AC1 rascunho e duplo cancelamento -> 409; publish/edit em cancelado -> 409', async () => {
  const o = await org();
  const d = await insertEvent({ status: 'draft' });
  assert.equal((await o.post(`/organizer/events/${d}/cancel`, {})).status, 409);
  assert.equal(await evStatus(d), 'draft');
  const e = await insertEvent();
  assert.equal((await o.post(`/organizer/events/${e}/cancel`, {})).status, 303);
  assert.equal((await o.post(`/organizer/events/${e}/cancel`, {})).status, 409);
  assert.equal((await o.post(`/organizer/events/${e}/publish`, {})).status, 409);
  assert.equal((await o.post(`/organizer/events/${e}/edit`, { name: 'x', startsAt: '2030-01-01T10:00', location: 'l', capacity: '5', price: '10,00' })).status, 409);
  assert.equal(await evStatus(e), 'cancelled');
});

test('F06-AC4 organizador B recebe 404 e visitante/participante são bloqueados', async () => {
  const e = await insertEvent();
  assert.equal((await (await org(ORG_B)).post(`/organizer/events/${e}/cancel`, {})).status, 404);
  assert.notEqual((await new Client().post(`/organizer/events/${e}/cancel`, {})).status, 303);
  assert.notEqual((await (await new Client().login(PARTICIPANT)).post(`/organizer/events/${e}/cancel`, {})).status, 303);
  assert.equal(await evStatus(e), 'published');
});

test('F06 painel: botão só em publicado; cancelado mostra texto e sem edição', async () => {
  const o = await org();
  const e = await insertEvent();
  const before = await o.get(`/organizer/events/${e}`);
  assert.match(before.text, /action="\/organizer\/events\/evt_[^"]+\/cancel"/);
  assert.match(before.text, /irrevers/);
  await o.post(`/organizer/events/${e}/cancel`, {});
  const after = await o.get(`/organizer/events/${e}`);
  assert.match(after.text, /Evento cancelado/);
  assert.doesNotMatch(after.text, /\/cancel"|\/edit"|\/publish"/);
  const d = await insertEvent({ status: 'draft' });
  assert.doesNotMatch((await o.get(`/organizer/events/${d}`)).text, /\/cancel"/);
});

test('F06-AC3 resposta tardia do gateway não altera ticket cancelado/estornado', async () => {
  const e = await insertEvent();
  const p = await insertTicket({ eventId: e, status: 'pending', outcome: 'approved', dueInMs: 1500 });
  const q = await insertTicket({ eventId: e, status: 'pending', outcome: 'declined', dueInMs: 1500 });
  await (await org()).post(`/organizer/events/${e}/cancel`, {});
  await sleep(2800); // passa o due_at; o resolvedor roda a cada 250 ms
  assert.equal(await status(p.id), 'cancelled');
  assert.equal(await status(q.id), 'cancelled');
});

test('F06-AC2 evento cancelado sai da vitrine e recusa compra', async () => {
  const e = await insertEvent();
  const o = await org();
  await o.post(`/organizer/events/${e}/cancel`, {});
  assert.equal((await new Client().get(`/events/${e}`)).status, 404);
  const buyer = await new Client().register('Comprador');
  assert.equal((await buyer.post(`/events/${e}/purchase`, { cardNumber: '4000000000000001' })).status, 404);
  assert.equal((await sql('SELECT count(*)::int n FROM tickets WHERE event_id=$1', [e]))[0].n, 0);
});

for (let round = 1; round <= 3; round++) {
  test(`F06-AC2 corrida 20 compras x cancelamento (rodada ${round})`, async () => {
    const e = await insertEvent({ capacity: 50 });
    const o = await org();
    const buyer = await new Client().register('Corredor');
    const buys = Array.from({ length: 20 }, () => buyer.post(`/events/${e}/purchase`, { cardNumber: '4000000000000001' }));
    const cancel = (async () => { await sleep(5 + round * 10); return o.post(`/organizer/events/${e}/cancel`, {}); })();
    const [c] = await Promise.all([cancel, ...buys]);
    assert.equal(c.status, 303);
    assert.equal(await evStatus(e), 'cancelled');
    const left = (await sql("SELECT count(*)::int n FROM tickets WHERE event_id=$1 AND status IN ('pending','confirmed')", [e]))[0].n;
    assert.equal(left, 0);
  });
}
