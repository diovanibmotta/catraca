const seats = require('../../lib/seats');
const { formatReais } = require('../../lib/money');

function register(app, ctx) {
  const { esc } = ctx;

  // Uma única query agregada (R12). Receita = preço pago no ticket, não o atual do evento.
  async function metrics(eventId) {
    const [ev] = (await ctx.db.query('SELECT status, capacity FROM events WHERE id = $1', [eventId])).rows;
    const [m] = (await ctx.db.query(
      `SELECT count(*) FILTER (WHERE status = 'confirmed')::int AS confirmed,
              count(*) FILTER (WHERE status = 'pending')::int AS pending,
              count(*) FILTER (WHERE status = 'confirmed' AND checked_in)::int AS checkins,
              count(*) FILTER (WHERE status = 'refunded')::int AS refunded,
              COALESCE(sum(price_cents) FILTER (WHERE status = 'confirmed'), 0)::bigint AS revenue
         FROM tickets WHERE event_id = $1`, [eventId])).rows;
    return {
      confirmed: m.confirmed, pending: m.pending, checkins: m.checkins, refunded: m.refunded,
      revenueCents: Number(m.revenue),
      available: seats.availableSeats(ev, m.confirmed + m.pending),
    };
  }
  ctx.services.dashboard = { metrics };

  ctx.panels.add({
    id: 'dashboard',
    order: 10,
    async render(event) {
      const m = await metrics(event.id);
      const cell = (id, label, v) => `<li>${label}: <strong data-testid="dash-${id}">${esc(v)}</strong></li>`;
      return `<h2>Painel</h2><ul>${cell('confirmed', 'Confirmados', m.confirmed)}${cell('pending', 'Pendentes', m.pending)}${cell('checkins', 'Check-ins', m.checkins)}${cell('available', 'Vagas', m.available)}${cell('revenue', 'Receita', formatReais(m.revenueCents))}${cell('refunded', 'Estornados', m.refunded)}</ul>`;
    },
  });
}

module.exports = { register };
