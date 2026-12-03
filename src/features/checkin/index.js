const { run } = require('./service');
const M = require('./messages');

function register(app, ctx) {
  const { esc, page } = ctx;
  ctx.services.checkin = { run };

  ctx.panels.add({
    id: 'checkin', order: 20,
    render: (ev, req) => `<h2>Check-in</h2>
<form method="post" action="/organizer/events/${esc(ev.id)}/checkin">
<label>Código do ingresso <input name="code" autocomplete="off"></label>
<button type="submit">Validar</button></form>
${req.checkinMessage ? `<p data-testid="checkin-message">${esc(req.checkinMessage)}</p>` : ''}`,
  });

  app.post('/organizer/events/:id/checkin', async (req, res) => {
    const ev = await ctx.services.events.loadOwnedEvent(req, res);
    if (!ev) return;
    const code = String(req.body.code ?? '').trim().toUpperCase();
    req.checkinMessage = code ? await ctx.services.checkin.run(ev.id, code) : M.INVALID;
    res.send(page(req, ev.name, `<p><a href="/organizer/events/${esc(ev.id)}">&larr; Gestão do evento</a></p>
${await ctx.panels.render(ev, req)}`));
  });
}

module.exports = { register };
