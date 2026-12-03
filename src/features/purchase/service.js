const db = require('../../db');
const config = require('../../config');
const { newId, newCode } = require('../../lib/ids');
const { occupiedCount } = require('../../lib/seats');
const { decide } = require('../../lib/gateway');

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

// R07: a linha do evento é travada (FOR UPDATE) → compras do mesmo evento são serializadas.
// Retorna {ok:true, ticket} | {ok:false, error:'invalid_request'|'event_not_available'|'sold_out'}.
async function createPurchase({ eventId, buyerEmail, cardNumber, userId = null, channel = 'storefront' }) {
  if (typeof buyerEmail !== 'string' || !EMAIL_RE.test(buyerEmail)
    || typeof cardNumber !== 'string' || !/^\d{16}$/.test(cardNumber)) {
    return { ok: false, error: 'invalid_request' };
  }
  const { outcome, delayMs } = decide(cardNumber);
  const delay = Math.round(delayMs * config.gatewayDelayScale);
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.tx(async (c) => {
        const ev = (await c.query('SELECT * FROM events WHERE id = $1 FOR UPDATE', [String(eventId)])).rows[0];
        if (!ev || ev.status !== 'published') return { ok: false, error: 'event_not_available' };
        if (await occupiedCount(c, ev.id) >= ev.capacity) return { ok: false, error: 'sold_out' };
        const id = newId('tkt');
        const code = newCode();
        await c.query(
          `INSERT INTO tickets (id, code, event_id, user_id, buyer_email, status, price_cents, channel,
             gateway_outcome, gateway_due_at)
           VALUES ($1,$2,$3,$4,$5,'pending',$6,$7,$8, now() + ($9 || ' milliseconds')::interval)`,
          [id, code, ev.id, userId, buyerEmail, ev.price_cents, channel, outcome, String(delay)],
        );
        return { ok: true, ticket: { id, code, status: 'pending', eventId: ev.id, priceCents: ev.price_cents } };
      });
    } catch (err) {
      // código repetido (unique violation em tickets_code_key): tenta de novo com outro código
      if (err.code === '23505' && attempt < 5) continue;
      throw err;
    }
  }
}

module.exports = { createPurchase };
