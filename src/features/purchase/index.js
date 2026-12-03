const { createPurchase } = require('./service');
const resolver = require('./resolver');
const { AVAILABLE_SQL } = require('../../lib/seats');
const { formatReais } = require('../../lib/money');
const { formatDisplay } = require('../../lib/time');
const { statusLabel } = require('../../lib/status');
const { formError } = require('../../lib/html');

function register(app, ctx) {
  const { db, esc, page } = ctx;
  ctx.services.purchase = { createPurchase };
  resolver.start();

  const loadEvent = async (id) => (await db.query(
    `SELECT e.*, ${AVAILABLE_SQL} AS available FROM events e WHERE e.id = $1 AND e.status = 'published'`, [id])).rows[0];

  const purchaseForm = (ev, error = '') => `${error ? formError(error) : ''}
<form method="post" action="/events/${esc(ev.id)}/purchase">
<label>Número do cartão (16 dígitos) <input name="cardNumber" inputmode="numeric" required></label>
<button type="submit">Comprar</button></form>`;

  const detail = (req, ev, error) => page(req, ev.name, `
<p>${esc(formatDisplay(ev.starts_at))} · ${esc(ev.location)} · ${esc(formatReais(ev.price_cents))}</p>
<p data-testid="seats">Vagas: ${ev.available}</p>
${ev.available > 0 ? purchaseForm(ev, error) : '<p data-testid="sold-out">Ingressos esgotados</p>'}`);

  app.get('/', async (req, res) => {
    const rows = (await db.query(
      `SELECT e.*, ${AVAILABLE_SQL} AS available FROM events e WHERE e.status = 'published' ORDER BY e.starts_at, e.id`)).rows;
    const items = rows.map((e) => `<li data-testid="event-card" data-id="${esc(e.id)}">
<a href="/events/${esc(e.id)}">${esc(e.name)}</a> · ${esc(formatDisplay(e.starts_at))} · ${esc(e.location)}
· ${esc(formatReais(e.price_cents))} ·
${e.available > 0 ? `<span data-testid="available-seats">${e.available}</span> vagas` : 'Ingressos esgotados'}</li>`).join('');
    res.send(page(req, 'Eventos', items ? `<ul>${items}</ul>` : '<p>Nenhum evento disponível.</p>'));
  });

  app.get('/events/:id', async (req, res) => {
    const ev = await loadEvent(req.params.id);
    if (!ev) return res.status(404).send(page(req, 'Não encontrado', '<p>Evento não encontrado.</p>'));
    res.send(detail(req, ev));
  });

  app.post('/events/:id/purchase', async (req, res) => {
    if (!req.user) return res.redirect(302, `/login?next=${encodeURIComponent(`/events/${req.params.id}`)}`);
    if (req.user.role !== 'participant') {
      return res.status(403).send(page(req, 'Acesso negado', '<p>Apenas participantes compram ingressos.</p>'));
    }
    const r = await createPurchase({
      eventId: req.params.id, buyerEmail: req.user.email, cardNumber: String(req.body.cardNumber ?? '').trim(),
      userId: req.user.id, channel: 'storefront',
    });
    if (r.ok) return res.redirect(303, '/my-tickets');
    if (r.error === 'event_not_available') return res.status(404).send(page(req, 'Não encontrado', '<p>Evento indisponível.</p>'));
    const ev = await loadEvent(req.params.id);
    if (r.error === 'sold_out') {
      return res.status(409).send(page(req, ev?.name ?? 'Esgotado', '<p data-testid="sold-out">Ingressos esgotados</p>'));
    }
    if (!ev) return res.status(422).send(page(req, 'Erro', formError('Dados inválidos')));
    res.status(422).send(detail(req, ev, 'Cartão inválido: informe 16 dígitos'));
  });

  app.get('/my-tickets', ctx.auth.requireRole('participant'), async (req, res) => {
    const rows = (await db.query(
      `SELECT t.code, t.status, e.name FROM tickets t JOIN events e ON e.id = t.event_id
       WHERE t.user_id = $1 ORDER BY t.created_at DESC, t.id`, [req.user.id])).rows;
    const trs = rows.map((t) => `<tr data-testid="ticket-row" data-code="${esc(t.code)}"><td>${esc(t.name)}</td>
<td data-testid="ticket-status">${esc(statusLabel(t.status))}</td><td data-testid="ticket-code">${esc(t.code)}</td></tr>`).join('');
    res.send(page(req, 'Meus ingressos', trs
      ? `<table><tr><th>Evento</th><th>Status</th><th>Código</th></tr>${trs}</table>` : '<p>Você ainda não tem ingressos.</p>'));
  });
}

module.exports = { register };
