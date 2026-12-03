// Seed idempotente: 2 organizadores + 1 participante. Roda no boot e pode rodar de novo sem erro.
const db = require('./db');
const { hashPassword } = require('./auth');

const PASSWORD = 'catraca123';
const USERS = [
  { id: 'usr_seed_orga', name: 'Organizador A', email: 'organizador.a@catraca.test', role: 'organizer' },
  { id: 'usr_seed_orgb', name: 'Organizador B', email: 'organizador.b@catraca.test', role: 'organizer' },
  { id: 'usr_seed_part', name: 'Participante Seed', email: 'participante@catraca.test', role: 'participant' },
];

async function run() {
  for (const u of USERS) {
    const exists = await db.query('SELECT 1 FROM users WHERE id = $1 OR lower(email) = lower($2)', [u.id, u.email]);
    if (exists.rowCount) continue;
    await db.query(
      'INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5) ON CONFLICT DO NOTHING',
      [u.id, u.name, u.email, await hashPassword(PASSWORD), u.role],
    );
  }
}

module.exports = { run, USERS, PASSWORD };

if (require.main === module) {
  db.migrate().then(run).then(() => { console.log('seed ok'); return db.pool.end(); })
    .catch((e) => { console.error(e); process.exit(1); });
}
