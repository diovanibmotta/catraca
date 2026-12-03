const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('../helpers/http');
const { sql, close, insertEvent, insertTicket, ORG_A, ORG_B, PARTICIPANT } = require('../helpers/db');

test.after(close);

async function dash(eventId, who = ORG_A) {
  const r = await (await new Client().login(who)).get(`/organizer/events/${eventId}`);
  assert.equal(r.status, 200);
  const o = {};
  for (const m of r.text.matchAll(/data-testid="dash-(\w+)">([^<]*)</g)) o[m[1]] = m[2];
  return o;
}
const T = (eventId, o) => insertTicket({ eventId, ...o });

test('F07-C01 evento sem tickets', async () => {
  const id = await insertEvent({ capacity: 5 });
  assert.deepEqual(await dash(id), { confirmed: '0', pending: '0', checkins: '0', available: '5', revenue: 'R$ 0,00', refunded: '0' });
});

test('F07-C02/C03/C04/C07 combinações de status, check-in e canal', async () => {
  const id = await insertEvent({ capacity: 10 });
  await T(id, { status: 'confirmed', channel: 'storefront' });
  const c2 = await T(id, { status: 'confirmed', channel: 'partner' });
  await T(id, { status: 'pending', checkedIn: false });
  for (const status of ['declined', 'cancelled']) await T(id, { status });
  await T(id, { status: 'refunded' });
  assert.deepEqual(await dash(id), { confirmed: '2', pending: '1', checkins: '0', available: '7', revenue: 'R$ 200,00', refunded: '1' });
  await sql('UPDATE tickets SET checked_in = true WHERE id = $1', [c2.id]);
  const d = await dash(id);
  assert.equal(d.checkins, '1');
  assert.equal(d.confirmed, '2');
  // reflete a mudança ao recarregar (C12) e check-in em não-confirmado não conta
  await sql("UPDATE tickets SET checked_in = true WHERE event_id = $1 AND status = 'pending'", [id]);
  assert.equal((await dash(id)).checkins, '1');
});

test('F07-C05/C06 E1: preço pago, não o atual', async () => {
  const id = await insertEvent({ capacity: 3, priceCents: 10000 });
  await T(id, { status: 'confirmed', priceCents: 10000 });
  await T(id, { status: 'confirmed', priceCents: 10000 });
  await T(id, { status: 'confirmed', priceCents: 15000 });
  await sql('UPDATE events SET price_cents = 99900 WHERE id = $1', [id]);
  assert.deepEqual(await dash(id), { confirmed: '3', pending: '0', checkins: '0', available: '0', revenue: 'R$ 350,00', refunded: '0' });
});

test('F07 evento cancelado: vagas 0', async () => {
  const id = await insertEvent({ capacity: 4, status: 'cancelled' });
  await T(id, { status: 'refunded' });
  const d = await dash(id);
  assert.equal(d.available, '0');
  assert.equal(d.refunded, '1');
});

test('F07-C08 B não vê o painel de A; participante bloqueado', async () => {
  const id = await insertEvent({ capacity: 2 });
  await T(id, { status: 'confirmed' });
  const b = await (await new Client().login(ORG_B)).get(`/organizer/events/${id}`);
  assert.equal(b.status, 404);
  assert.doesNotMatch(b.text, /dash-/);
  const p = await (await new Client().login(PARTICIPANT)).get(`/organizer/events/${id}`);
  assert.notEqual(p.status, 200);
  assert.doesNotMatch(p.text, /dash-/);
  assert.notEqual((await new Client().get(`/organizer/events/${id}`)).status, 200);
});
