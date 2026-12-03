const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('../helpers/http');
const { sql, close, insertEvent, insertTicket, ORG_A, ORG_B, PARTICIPANT } = require('../helpers/db');

test.after(close);

const future = (days = 30) => new Date(Date.now() - 3 * 3600000 + days * 86400000).toISOString().slice(0, 16);
const valid = (o = {}) => ({ name: 'Evento F02', startsAt: future(), location: 'Local', capacity: '2', price: '100,00', ...o });
const as = (email) => new Client().login(email);

test('F02-AC1 criação inválida => 422, nada gravado', async () => {
  const a = await as(ORG_A);
  const name = `Inv-${Date.now()}`;
  const yesterday = future(-1);
  for (const patch of [{ startsAt: yesterday }, { capacity: '0' }, { price: '0' }, { capacity: '1.5' }, { name: '' }]) {
    const r = await a.post('/organizer/events/new', valid({ name, ...patch }));
    assert.equal(r.status, 422, JSON.stringify(patch));
    assert.match(r.text, /data-testid="form-error"/);
  }
  assert.equal((await sql('SELECT 1 FROM events WHERE name=$1', [name])).length, 0);
});

test('F02-AC1/AC2 criação válida => rascunho, publicar uma vez só', async () => {
  const a = await as(ORG_A);
  const r = await a.post('/organizer/events/new', valid());
  assert.equal(r.status, 303);
  const id = r.location.split('/').pop();
  assert.match(id, /^evt_/);
  const [e] = await sql('SELECT * FROM events WHERE id=$1', [id]);
  assert.equal(e.status, 'draft');
  assert.equal(e.price_cents, 10000);
  assert.equal((await a.post(`/organizer/events/${id}/publish`, {})).status, 303);
  assert.equal((await sql('SELECT status FROM events WHERE id=$1', [id]))[0].status, 'published');
  assert.equal((await a.post(`/organizer/events/${id}/publish`, {})).status, 409);
});

test('F02-AC3 capacidade vs vagas ocupadas (pending+confirmed), com lock', async () => {
  const a = await as(ORG_A);
  const id = await insertEvent({ capacity: 3 });
  await insertTicket({ eventId: id, status: 'pending' });
  await insertTicket({ eventId: id, status: 'confirmed' });
  await insertTicket({ eventId: id, status: 'declined' });
  await insertTicket({ eventId: id, status: 'cancelled' });
  const edit = (capacity) => a.post(`/organizer/events/${id}/edit`, valid({ capacity }));
  assert.equal((await edit('1')).status, 422);
  assert.equal((await sql('SELECT capacity FROM events WHERE id=$1', [id]))[0].capacity, 3);
  assert.equal((await edit('2')).status, 303);
  assert.equal((await edit('5')).status, 303);
  assert.equal((await sql('SELECT capacity FROM events WHERE id=$1', [id]))[0].capacity, 5);
});

test('F02-AC4 mudar preço não altera ticket existente', async () => {
  const a = await as(ORG_A);
  const id = await insertEvent({ priceCents: 10000 });
  const t = await insertTicket({ eventId: id, priceCents: 10000 });
  assert.equal((await a.post(`/organizer/events/${id}/edit`, valid({ capacity: '5', price: '150' }))).status, 303);
  assert.equal((await sql('SELECT price_cents FROM events WHERE id=$1', [id]))[0].price_cents, 15000);
  assert.equal((await sql('SELECT price_cents FROM tickets WHERE id=$1', [t.id]))[0].price_cents, 10000);
});

test('F02 edição com data passada => 422, dados inalterados', async () => {
  const a = await as(ORG_A);
  const id = await insertEvent({ name: 'Original' });
  const r = await a.post(`/organizer/events/${id}/edit`, valid({ name: 'Mudou', startsAt: future(-2) }));
  assert.equal(r.status, 422);
  assert.equal((await sql('SELECT name FROM events WHERE id=$1', [id]))[0].name, 'Original');
});

test('F02-AC5 página de gestão: dados, formulário e publicar (rascunho)', async () => {
  const a = await as(ORG_A);
  const id = await insertEvent({ status: 'draft', name: 'Gestao X' });
  const r = await a.get(`/organizer/events/${id}`);
  assert.equal(r.status, 200);
  assert.match(r.text, /Gestao X/);
  assert.match(r.text, new RegExp(`action="/organizer/events/${id}/edit"`));
  assert.match(r.text, new RegExp(`action="/organizer/events/${id}/publish"`));
  assert.match((await a.get('/organizer/events')).text, /Gestao X/);
});

test('F02-AC6 isolamento A x B e guards', async () => {
  const id = await insertEvent({ name: 'Segredo-do-A', capacity: 7 });
  const b = await as(ORG_B);
  assert.doesNotMatch((await b.get('/organizer/events')).text, /Segredo-do-A/);
  const g = await b.get(`/organizer/events/${id}`);
  assert.equal(g.status, 404);
  assert.doesNotMatch(g.text, /Segredo-do-A/);
  const missing = await b.get('/organizer/events/evt_naoexiste');
  assert.equal(missing.text, g.text);
  const before = await sql('SELECT name, status, capacity FROM events WHERE id=$1', [id]);
  assert.equal((await b.post(`/organizer/events/${id}/edit`, valid({ name: 'Hack' }))).status, 404);
  assert.equal((await b.post(`/organizer/events/${id}/publish`, {})).status, 404);
  assert.deepEqual(await sql('SELECT name, status, capacity FROM events WHERE id=$1', [id]), before);
  for (const c of [new Client(), await as(PARTICIPANT)]) {
    for (const p of ['/organizer/events', `/organizer/events/${id}`]) {
      const r = await c.get(p);
      assert.ok([302, 403].includes(r.status));
      assert.doesNotMatch(r.text, /Segredo-do-A/);
    }
  }
});

test('F02-AC7 evento cancelado => 409 e sem formulário', async () => {
  const a = await as(ORG_A);
  const id = await insertEvent({ status: 'draft' });
  await sql("UPDATE events SET status='cancelled' WHERE id=$1", [id]);
  assert.equal((await a.post(`/organizer/events/${id}/edit`, valid())).status, 409);
  assert.equal((await a.post(`/organizer/events/${id}/publish`, {})).status, 409);
  assert.doesNotMatch((await a.get(`/organizer/events/${id}`)).text, /\/edit"/);
});

test('F02 XSS: nome escapado na lista e na gestão', async () => {
  const a = await as(ORG_A);
  const id = await insertEvent({ name: '<script>x</script>', location: '<b>l</b>' });
  for (const p of ['/organizer/events', `/organizer/events/${id}`]) {
    const t = (await a.get(p)).text;
    assert.doesNotMatch(t, /<script>x<\/script>/);
    assert.match(t, /&lt;script&gt;x&lt;\/script&gt;/);
  }
});
