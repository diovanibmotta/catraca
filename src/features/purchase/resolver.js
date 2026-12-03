const db = require('../../db');

// Resolve tickets cujo gateway "respondeu". A guarda status='pending' impede resposta tardia de
// sobrescrever cancelled/refunded. Estado todo no banco: sobrevive a restart.
const SQL = `UPDATE tickets SET status = CASE gateway_outcome WHEN 'approved' THEN 'confirmed' ELSE 'declined' END
  WHERE status = 'pending' AND gateway_due_at <= now()`;

function start(intervalMs = 100) {
  let running = false;
  const timer = setInterval(async () => {
    if (running) return;
    running = true;
    try { await db.query(SQL); } catch (err) { console.error('[resolver]', err.message); } finally { running = false; }
  }, intervalMs);
  timer.unref?.();
  return timer;
}

module.exports = { start, SQL };
