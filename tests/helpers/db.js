// Acesso direto ao banco para montar cenários (independe das telas de outras features).
const { Pool } = require('pg');
const { newId, newCode } = require('../../src/lib/ids');

const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 5, idleTimeoutMillis: 1000 });

async function sql(text, params) {
  return (await pool.query(text, params)).rows;
}

async function userId(email) {
  const rows = await sql('SELECT id FROM users WHERE lower(email) = lower($1)', [email]);
  return rows[0]?.id;
}

const ORG_A = 'organizador.a@catraca.test';
const ORG_B = 'organizador.b@catraca.test';
const PARTICIPANT = 'participante@catraca.test';

async function insertEvent({ organizer = ORG_A, name = 'Evento de teste', capacity = 5, priceCents = 10000,
  status = 'published', startsInDays = 30, location = 'Bar do Teste' } = {}) {
  const id = newId('evt');
  const startsAt = new Date(Date.now() + startsInDays * 86400000);
  await sql(
    `INSERT INTO events (id, organizer_id, name, starts_at, location, capacity, price_cents, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [id, await userId(organizer), name, startsAt, location, capacity, priceCents, status],
  );
  return id;
}

async function insertTicket({ eventId, status = 'pending', checkedIn = false, priceCents = 10000, channel = 'partner',
  outcome = 'approved', dueInMs = 3600000, userId: uid = null, email = 'comprador@example.com' }) {
  const id = newId('tkt');
  const code = newCode();
  await sql(
    `INSERT INTO tickets (id, code, event_id, user_id, buyer_email, status, checked_in, price_cents, channel,
       gateway_outcome, gateway_due_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now() + ($11 || ' milliseconds')::interval)`,
    [id, code, eventId, uid, email, status, checkedIn, priceCents, channel, outcome, String(dueInMs)],
  );
  return { id, code };
}

const close = () => pool.end();

module.exports = { pool, sql, userId, insertEvent, insertTicket, close, ORG_A, ORG_B, PARTICIPANT };
