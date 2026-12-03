// ÚNICA definição de R05. Nenhuma outra feature reimplementa essa conta.
// Vagas ocupadas = tickets pending + confirmed. Disponíveis = lotação − ocupadas; evento cancelado = 0.

const OCCUPIED_STATUSES = ['pending', 'confirmed'];

// q = pool ou client de transação (qualquer objeto com .query)
async function occupiedCount(q, eventId) {
  const r = await q.query(
    "SELECT count(*)::int AS n FROM tickets WHERE event_id = $1 AND status IN ('pending', 'confirmed')",
    [eventId],
  );
  return r.rows[0].n;
}

function availableSeats(event, occupied) {
  if (event.status === 'cancelled') return 0;
  return Math.max(0, event.capacity - occupied);
}

// Para listagens: expressão SQL sobre a tabela `events e`.
const AVAILABLE_SQL = `(CASE WHEN e.status = 'cancelled' THEN 0 ELSE GREATEST(0, e.capacity - (
  SELECT count(*) FROM tickets t WHERE t.event_id = e.id AND t.status IN ('pending', 'confirmed')
)) END)::int`;

module.exports = { OCCUPIED_STATUSES, occupiedCount, availableSeats, AVAILABLE_SQL };
