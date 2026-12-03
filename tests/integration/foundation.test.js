const test = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('../helpers/http');
const { sql, close, ORG_A, ORG_B, PARTICIPANT } = require('../helpers/db');
const seed = require('../../src/seed');

test.after(close);

test('F01-AC1 /health responde 200', async () => {
  const r = await new Client().get('/health');
  assert.equal(r.status, 200);
  assert.equal(r.json.status, 'ok');
});

test('F01-AC2 seed: 2 organizadores + 1 participante, idempotente', async () => {
  await seed.run();
  await seed.run();
  const rows = await sql(
    "SELECT role, count(*)::int n FROM users WHERE email LIKE '%@catraca.test' GROUP BY role ORDER BY role",
  );
  assert.deepEqual(rows, [{ role: 'organizer', n: 2 }, { role: 'participant', n: 1 }]);
  for (const email of [ORG_A, ORG_B, PARTICIPANT]) await new Client().login(email);
});

test('F01-AC3 cadastro, logout e e-mail repetido', async () => {
  const c = new Client();
  await c.register('Ana');
  const rows = await sql('SELECT password_hash FROM users WHERE lower(email)=lower($1)', [c.email]);
  assert.ok(!rows[0].password_hash.includes('segredo123'));
  assert.match(rows[0].password_hash, /^[0-9a-f]{32}:[0-9a-f]{128}$/);
  const dup = await new Client().post('/register', { name: 'X', email: c.email, password: 'segredo123' });
  assert.equal(dup.status, 409);
  assert.match(dup.text, /form-error/);
  assert.equal((await c.post('/logout', {})).status, 303);
  assert.equal(c.jar.has('sid'), false);
});

test('F01-AC3 login com senha errada é rejeitado e sem cookie', async () => {
  const c = new Client();
  const r = await c.post('/login', { email: ORG_A, password: 'errada' });
  assert.equal(r.status, 401);
  assert.equal(c.jar.has('sid'), false);
});

test('F01-AC3 cadastro valida campos', async () => {
  const c = new Client();
  assert.equal((await c.post('/register', { name: '', email: 'a@b.co', password: 'segredo123' })).status, 422);
  assert.equal((await c.post('/register', { name: 'A', email: 'ruim', password: 'segredo123' })).status, 422);
  assert.equal((await c.post('/register', { name: 'A', email: 'a@b.co', password: '123' })).status, 422);
});

test('F01-AC4 guard: área do organizador (R13)', async () => {
  const visitor = await new Client().get('/organizer/events');
  // Sem a feature F02 a rota nem existe (404); com ela, visitante vai ao login.
  assert.ok([302, 404].includes(visitor.status), String(visitor.status));
  const guard = require('../../src/auth').requireRole('organizer');
  const calls = {};
  const res = { redirect: (s, l) => { calls.redirect = [s, l]; }, status(s) { calls.status = s; return this; }, send() { calls.sent = true; } };
  guard({ user: null, method: 'GET', originalUrl: '/organizer/events' }, res, () => { calls.next = true; });
  assert.deepEqual(calls.redirect, [302, '/login?next=%2Forganizer%2Fevents']);
  const calls2 = {};
  const res2 = { redirect() {}, status(s) { calls2.status = s; return this; }, send() { calls2.sent = true; } };
  guard({ user: { role: 'participant' }, method: 'GET' }, res2, () => { calls2.next = true; });
  assert.equal(calls2.status, 403);
  assert.equal(calls2.next, undefined);
  const ok = {};
  guard({ user: { role: 'organizer' }, method: 'GET' }, res, () => { ok.next = true; });
  assert.equal(ok.next, true);
});

test('login redireciona por papel e respeita next seguro', async () => {
  const org = new Client();
  const r = await org.post('/login', { email: ORG_A, password: 'catraca123' });
  assert.equal(r.location, '/organizer/events');
  const evil = await new Client().post('/login', { email: PARTICIPANT, password: 'catraca123', next: '//evil.com' });
  assert.equal(evil.location, '/');
});

test('XSS: nome do usuário é escapado na navegação', async () => {
  const c = await new Client().register('<script>alert(1)</script>');
  const r = await c.get('/login');
  assert.ok(!r.text.includes('<script>alert(1)</script>'));
  assert.ok(r.text.includes('&lt;script&gt;'));
});
