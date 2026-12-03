const db = require('../../db');
const { newId } = require('../../lib/ids');
const seats = require('../../lib/seats');

const LOCK = 'SELECT * FROM events WHERE id=$1 AND organizer_id=$2 FOR UPDATE';

const listByOrganizer = (organizerId) => db.query(
  `SELECT e.*, ${seats.AVAILABLE_SQL} AS available FROM events e WHERE e.organizer_id = $1 ORDER BY e.starts_at`,
  [organizerId],
).then((r) => r.rows);

const getById = (id) => db.query('SELECT * FROM events WHERE id = $1', [id]).then((r) => r.rows[0] || null);

const getOwned = (id, organizerId) => db.query(
  'SELECT * FROM events WHERE id = $1 AND organizer_id = $2', [id, organizerId],
).then((r) => r.rows[0] || null);

async function create(organizerId, v) {
  const id = newId('evt');
  await db.query(
    `INSERT INTO events (id, organizer_id, name, starts_at, location, capacity, price_cents, status)
     VALUES ($1,$2,$3,$4,$5,$6,$7,'draft')`,
    [id, organizerId, v.name, v.startsAt, v.location, v.capacity, v.priceCents],
  );
  return id;
}

// Transação com lock da linha do evento (R07: disputa com a compra). Retorna {code, error?}.
async function update(id, organizerId, v) {
  return db.tx(async (client) => {
    const ev = (await client.query(LOCK, [id, organizerId])).rows[0];
    if (!ev) return { code: 404 };
    if (ev.status === "cancelled") return { code: 409 };
    if (v.capacity < await seats.occupiedCount(client, id)) {
      return { code: 422, error: "A lotação não pode ser menor que as vagas já ocupadas" };
    }
    await client.query(
      "UPDATE events SET name=$2, starts_at=$3, location=$4, capacity=$5, price_cents=$6 WHERE id=$1",
      [id, v.name, v.startsAt, v.location, v.capacity, v.priceCents],
    );
    return { code: 303 };
  });
}

// draft -> published, só se futuro. Retorna {code, error?}.
async function publish(id, organizerId, now = new Date()) {
  return db.tx(async (client) => {
    const ev = (await client.query(LOCK, [id, organizerId])).rows[0];
    if (!ev) return { code: 404 };
    if (ev.status !== "draft") return { code: 409 };
    if (new Date(ev.starts_at) <= now) return { code: 422, error: "A data do evento deve ser futura para publicar" };
    await client.query("UPDATE events SET status='published' WHERE id=$1", [id]);
    return { code: 303 };
  });
}

module.exports = { listByOrganizer, getById, getOwned, create, update, publish };
