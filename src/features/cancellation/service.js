const db = require('../../db');

// Mesmo lock de createPurchase (FOR UPDATE no evento): nenhuma compra entra depois do cancelamento.
// Retorna {ok:true} | {ok:false, error:'not_cancellable'|'not_found'}.
async function cancelEvent(eventId) {
  return db.tx(async (c) => {
    const ev = (await c.query('SELECT status FROM events WHERE id = $1 FOR UPDATE', [String(eventId)])).rows[0];
    if (!ev) return { ok: false, error: 'not_found' };
    if (ev.status !== 'published') return { ok: false, error: 'not_cancellable' };
    await c.query("UPDATE events SET status = 'cancelled', cancelled_at = now() WHERE id = $1", [eventId]);
    // Só pending/confirmed mudam; declined/cancelled/refunded/checked_in ficam como estão.
    await c.query(
      `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END
       WHERE event_id = $1 AND status IN ('pending','confirmed')`, [eventId]);
    return { ok: true };
  });
}

module.exports = { cancelEvent };
