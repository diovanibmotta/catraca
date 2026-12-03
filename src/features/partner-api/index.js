const express = require('express');
const { AVAILABLE_SQL } = require('../../lib/seats');
const { formatOffset } = require('../../lib/time');

function register(app, ctx) {
  const { db, config } = ctx;
  const r = express.Router();

  // 1) chave ANTES de qualquer parse de corpo (F04-AC1)
  r.use((req, res, next) => (req.get('x-api-key') === config.partnerApiKey
    ? next() : res.status(401).json({ error: 'unauthorized' })));
  r.use(express.json());

  r.get('/events', async (req, res) => {
    const rows = (await db.query(
      `SELECT e.id, e.name, e.starts_at, e.price_cents, ${AVAILABLE_SQL} AS available
       FROM events e WHERE e.status = 'published' ORDER BY e.starts_at, e.id`)).rows;
    res.json(rows.map((e) => ({
      id: e.id, name: e.name, startsAt: formatOffset(e.starts_at), priceCents: e.price_cents, availableSeats: e.available,
    })));
  });

  const STATUS = { invalid_request: 422, event_not_available: 404, sold_out: 409 };
  r.post('/events/:id/purchases', async (req, res) => {
    const { buyerEmail, cardNumber } = req.body ?? {};
    const out = await ctx.services.purchase.createPurchase({
      eventId: req.params.id, buyerEmail, cardNumber, userId: null, channel: 'partner',
    });
    if (!out.ok) return res.status(STATUS[out.error] ?? 500).json({ error: out.error });
    res.status(202).json({ ticketId: out.ticket.id, code: out.ticket.code, status: 'pending' });
  });

  r.get('/tickets/:id', async (req, res) => {
    const t = (await db.query(
      'SELECT id, code, event_id, status, checked_in FROM tickets WHERE id = $1', [req.params.id])).rows[0];
    if (!t) return res.status(404).json({ error: 'ticket_not_found' });
    res.json({ ticketId: t.id, code: t.code, eventId: t.event_id, status: t.status, checkedIn: t.checked_in });
  });

  r.use((req, res) => res.status(404).json({ error: 'not_found' }));
  // eslint-disable-next-line no-unused-vars
  r.use((err, req, res, next) => {
    if (err.type === 'entity.parse.failed' || err.status === 400 || err.status === 413) {
      return res.status(422).json({ error: 'invalid_request' });
    }
    next(err);
  });

  app.use('/api/partner', r);
}

module.exports = { register };
