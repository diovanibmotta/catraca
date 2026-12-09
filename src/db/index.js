const fs = require('fs');
const path = require('path');
const { Pool } = require('pg');
const config = require('../config');

const pool = new Pool({ connectionString: config.databaseUrl, max: 20, idleTimeoutMillis: 5000 });

// Sem estes listeners, perder o banco (restart, rede) derruba o processo; o pool reconecta na próxima query.
const logLost = (err) => console.error('[db] conexão perdida:', err.message);
pool.on('error', logLost); // conexões ociosas
pool.on('connect', (client) => client.on('error', () => {})); // em uso: a query pendente já rejeita

const query = (text, params) => pool.query(text, params);

// Executa fn(client) em transação. Qualquer erro faz ROLLBACK.
async function tx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try { await client.query('ROLLBACK'); } catch { /* conexão já caiu */ }
    throw err;
  } finally {
    client.release();
  }
}

// Migração idempotente; o advisory lock evita corrida se dois processos subirem juntos.
async function migrate() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  let lastErr;
  for (let i = 0; i < 40; i++) {
    try {
      await tx(async (c) => {
        await c.query('SELECT pg_advisory_xact_lock(727274)');
        await c.query(sql);
      });
      return;
    } catch (err) {
      lastErr = err;
      await new Promise((r) => setTimeout(r, 500));
    }
  }
  throw lastErr;
}

module.exports = { pool, query, tx, migrate };
