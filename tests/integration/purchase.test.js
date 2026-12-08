const test = require('node:test');
const assert = require('node:assert/strict');
const { Client, waitFor, sleep } = require('../helpers/http');
const { sql, close, insertEvent, insertTicket } = require('../helpers/db');

test.after(close);

const CARD_OK = '4000000000000001';
const CARD_SLOW = '4000000000000004';
const count = async (eventId, where = '') => (await sql(`SELECT count(*)::int n FROM tickets WHERE event_id=$1 ${where}`, [eventId]))[0].n;
const buyer = () => new Client().register('Comprador');
const buy = (c, e, card = CARD_OK) => c.post(`/events/${e}/purchase`, { cardNumber: card });

test('F03-AC1 vitrine lista só publicados', async () => {
  const [d, p, c] = [await insertEvent({ status: 'draft', name: 'Rascunho-X' }),
    await insertEvent({ name: 'Publicado-X', capacity: 3 }), await insertEvent({ status: 'cancelled', name: 'Cancelado-X' })];
  const r = await new Client().get('/');
  assert.equal(r.status, 200);
  assert.match(r.text, /Publicado-X/);
  assert.doesNotMatch(r.text, /Rascunho-X|Cancelado-X/);
  assert.equal((await new Client().get(`/events/${d}`)).status, 404);
  assert.equal((await new Client().get(`/events/${c}`)).status, 404);
  assert.equal((await new Client().get(`/events/${p}`)).status, 200);
});

test('F03-AC2/AC7 compra nasce pending, rápida, e vira confirmed; recusa libera vaga', async () => {
  const e = await insertEvent({ capacity: 2 });
  const c = await buyer();
  const t0 = Date.now();
  const r = await buy(c, e, CARD_SLOW);
  assert.equal(r.status, 303);
  assert.equal(r.location, '/my-tickets');
  assert.ok(Date.now() - t0 < 1000);
  assert.match((await c.get('/my-tickets')).text, /pendente/);
  assert.match((await new Client().get('/')).text, new RegExp(`data-id="${e}"[\\s\\S]*?available-seats">1<`));
  const ok = await buy(c, e, CARD_OK);
  assert.equal(ok.status, 303);
  await waitFor(async () => (await count(e, "AND status='confirmed'")) === 1);
  assert.match((await c.get('/my-tickets')).text, /confirmado/);
  // recusa: cartão ...0004 declina e libera a vaga
  const e2 = await insertEvent({ capacity: 1 });
  const c2 = await buyer();
  await buy(c2, e2, CARD_SLOW); // recusa lenta: a vaga ainda está ocupada na checagem de 409
  assert.equal((await buy(await buyer(), e2)).status, 409);
  await waitFor(async () => (await count(e2, "AND status='declined'")) === 1);
  assert.equal((await buy(await buyer(), e2)).status, 303);
});

test('F03-AC3 cartão inválido: 422 e nenhum ticket', async () => {
  const e = await insertEvent();
  const c = await buyer();
  for (const card of ['123', '4000', '', 'abcdabcdabcdabcd', '40000000000000011']) {
    assert.equal((await buy(c, e, card)).status, 422);
  }
  assert.equal(await count(e), 0);
});

test('F03-AC4 esgotado: página e compra 409', async () => {
  const e = await insertEvent({ capacity: 1 });
  await insertTicket({ eventId: e, status: 'pending' });
  assert.match((await new Client().get(`/events/${e}`)).text, /Ingressos esgotados/);
  assert.match((await new Client().get('/')).text, /Ingressos esgotados/);
  const r = await buy(await buyer(), e);
  assert.equal(r.status, 409);
  assert.match(r.text, /Ingressos esgotados/);
  assert.equal(await count(e), 1);
});

test('F03-AC5 rajada: 30 simultâneas em lotação 5, 3 rodadas', async () => {
  for (let round = 0; round < 3; round++) {
    const e = await insertEvent({ capacity: 5 });
    const clients = await Promise.all(Array.from({ length: 30 }, buyer));
    const rs = await Promise.all(clients.map((c) => buy(c, e, CARD_SLOW)));
    assert.equal(rs.filter((r) => r.status === 303).length, 5);
    assert.equal(rs.filter((r) => r.status === 409).length, 25);
    assert.equal(await count(e, "AND status IN ('pending','confirmed')"), 5);
  }
});

test('F03-AC8 Meus ingressos isolado, códigos distintos', async () => {
  const e = await insertEvent({ capacity: 10 });
  const [p1, p2] = [await buyer(), await buyer()];
  await buy(p1, e, CARD_SLOW);
  await buy(p2, e, CARD_SLOW);
  const codes = (t) => [...t.matchAll(/data-code="([A-Z2-9]{8})"/g)].map((m) => m[1]);
  const [c1, c2] = [codes((await p1.get('/my-tickets')).text), codes((await p2.get('/my-tickets')).text)];
  assert.equal(c1.length, 1);
  assert.equal(c2.length, 1);
  assert.notEqual(c1[0], c2[0]);
  assert.equal((await new Client().get('/my-tickets')).status, 302);
});

test('F03-AC9 preço gravado na compra', async () => {
  const e = await insertEvent({ priceCents: 12345 });
  await buy(await buyer(), e, CARD_SLOW);
  await sql('UPDATE events SET price_cents = 99900 WHERE id=$1', [e]);
  await buy(await buyer(), e, CARD_SLOW);
  const rows = await sql('SELECT price_cents FROM tickets WHERE event_id=$1 ORDER BY created_at', [e]);
  assert.deepEqual(rows.map((r) => r.price_cents), [12345, 99900]);
});

test('F03-AC10 evento draft/cancelled: 404 e sem ticket', async () => {
  const c = await buyer();
  for (const status of ['draft', 'cancelled']) {
    const e = await insertEvent({ status });
    assert.equal((await buy(c, e)).status, 404);
    assert.equal(await count(e), 0);
  }
});

test('F03-AC10 resolvedor respeita guarda: cancelled/refunded não voltam', async () => {
  const e = await insertEvent();
  const a = await insertTicket({ eventId: e, status: 'cancelled', dueInMs: -1000 });
  const b = await insertTicket({ eventId: e, status: 'refunded', dueInMs: -1000 });
  const p = await insertTicket({ eventId: e, status: 'pending', dueInMs: -1000 });
  await waitFor(async () => (await sql('SELECT status FROM tickets WHERE id=$1', [p.id]))[0].status === 'confirmed');
  await sleep(800);
  const st = async (t) => (await sql('SELECT status FROM tickets WHERE id=$1', [t.id]))[0].status;
  assert.equal(await st(a), 'cancelled');
  assert.equal(await st(b), 'refunded');
});

test('F03-AC11 visitante e organizador não compram', async () => {
  const e = await insertEvent();
  const r = await new Client().post(`/events/${e}/purchase`, { cardNumber: CARD_OK });
  assert.equal(r.status, 302);
  assert.match(r.location, /^\/login/);
  const org = await new Client().login('organizador.a@catraca.test');
  assert.equal((await buy(org, e)).status, 403);
  assert.equal(await count(e), 0);
});

test('X13 resposta tardia do gateway não altera ticket cancelado', async () => {
  const e = await insertEvent();
  await buy(await buyer(), e, '4000000000000003'); // aprova em 30-40s x escala
  const [t] = await sql('SELECT id, gateway_due_at FROM tickets WHERE event_id=$1', [e]);
  await sql("UPDATE tickets SET status='cancelled' WHERE id=$1", [t.id]);
  await sql("UPDATE tickets SET gateway_due_at = now() + interval '1 second' WHERE id=$1", [t.id]);
  await sleep(2500);
  assert.equal((await sql('SELECT status FROM tickets WHERE id=$1', [t.id]))[0].status, 'cancelled');
});
