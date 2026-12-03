const { cancelEvent } = require('./service');

function register(app, ctx) {
  const { esc, page } = ctx;
  ctx.services.cancellation = { cancelEvent };

  ctx.panels.add({
    id: 'cancel',
    order: 90,
    render: (ev) => {
      if (ev.status === 'cancelled') return '<h2>Cancelamento</h2><p data-testid="cancelled">Evento cancelado</p>';
      if (ev.status !== 'published') return '';
      return `<h2>Cancelamento</h2>
<form method="post" action="/organizer/events/${esc(ev.id)}/cancel">
<p>Atenção: cancelar é irreversível. Ingressos confirmados serão estornados e os pendentes, cancelados.</p>
<button type="submit" data-testid="cancel-event">Cancelar evento</button></form>`;
    },
  });

  app.post('/organizer/events/:id/cancel', async (req, res) => {
    const ev = await ctx.services.events.loadOwnedEvent(req, res);
    if (!ev) return;
    const r = await cancelEvent(ev.id);
    if (!r.ok) return res.status(409).send(page(req, 'Não cancelável', '<p>Só eventos publicados podem ser cancelados.</p>'));
    res.redirect(303, `/organizer/events/${ev.id}`);
  });
}

module.exports = { register };
