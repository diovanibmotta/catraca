const db = require('../../db');
const M = require('./messages');

// Decisão pura na ordem de R10. ticket = null quando inexistente/de outro evento.
// Devolve a mensagem final ou null quando o check-in pode ser efetivado.
function decide(ticket, eventStatus) {
  if (!ticket) return M.INVALID;
  if (eventStatus === 'cancelled') return M.CANCELLED;
  if (ticket.status !== 'confirmed') return M.NOT_CONFIRMED;
  if (ticket.checked_in) return M.USED;
  return null;
}

async function run(eventId, code) {
  const { rows: [row] } = await db.query(
    `SELECT t.id, t.status, t.checked_in, e.status AS event_status
       FROM events e LEFT JOIN tickets t ON t.event_id = e.id AND t.code = $2
      WHERE e.id = $1`, [eventId, code]);
  if (!row) return M.INVALID;
  const early = decide(row.id ? row : null, row.event_status);
  if (early) return early;
  // Guarda atômica: na corrida, só um UPDATE afeta a linha.
  const upd = await db.query(
    `UPDATE tickets SET checked_in = true
      WHERE id = $1 AND status = 'confirmed' AND checked_in = false
        AND EXISTS (SELECT 1 FROM events WHERE id = $2 AND status <> 'cancelled')`, [row.id, eventId]);
  if (upd.rowCount === 1) return M.OK;
  const { rows: [again] } = await db.query(
    `SELECT t.status, t.checked_in, e.status AS event_status FROM tickets t JOIN events e ON e.id = t.event_id WHERE t.id = $1`, [row.id]);
  return decide(again, again.event_status) ?? M.USED;
}

module.exports = { decide, run };
