const repo = require('./repo');
const { parseEventForm } = require('./validate');
const seats = require('../../lib/seats');
const { formatReais } = require('../../lib/money');
const { toInputValue, formatDisplay } = require('../../lib/time');

const STATUS = { draft: 'Rascunho', published: 'Publicado', cancelled: 'Cancelado' };

function register(app, ctx) {
  const { esc, page } = ctx;
  const { formError } = require('../../lib/html');

  // R13: 404 uniforme para inexistente e alheio; sem nome nem números.
  async function loadOwnedEvent(req, res) {
    const ev = await repo.getOwned(req.params.id, req.user.id);
    if (!ev) {
      res.status(404).send(page(req, 'Não encontrado', '<p>Evento não encontrado.</p>'));
      return null;
    }
    return ev;
  }
  ctx.services.events = { loadOwnedEvent, getById: repo.getById };

  const form = (action, v = {}, submit = 'Salvar') => `<form method="post" action="${esc(action)}">
<label>Nome <input name="name" value="${esc(v.name)}"></label>
<label>Data e hora <input name="startsAt" type="datetime-local" value="${esc(v.startsAt)}"></label>
<label>Local <input name="location" value="${esc(v.location)}"></label>
<label>Lotação <input name="capacity" value="${esc(v.capacity)}"></label>
<label>Preço (R$) <input name="price" value="${esc(v.price)}"></label>
<button type="submit">${esc(submit)}</button></form>`;

  const valuesOf = (b = {}) => ({ name: b.name, startsAt: b.startsAt, location: b.location, capacity: b.capacity, price: b.price });
  const valuesOfEvent = (e) => ({
    name: e.name, startsAt: toInputValue(e.starts_at), location: e.location, capacity: e.capacity,
    price: (e.price_cents / 100).toFixed(2).replace('.', ','),
  });

  async function managePage(req, res, ev, status = 200, error = '') {
    const available = seats.availableSeats(ev, await seats.occupiedCount(ctx.db, ev.id));
    const editable = ev.status !== 'cancelled';
    const body = `${error ? formError(error) : ''}
<p><a href="/organizer/events">&larr; Meus eventos</a></p>
<ul>
<li>Status: <span data-testid="event-status">${esc(STATUS[ev.status])}</span></li>
<li>Data: ${esc(formatDisplay(ev.starts_at))}</li>
<li>Local: ${esc(ev.location)}</li>
<li>Lotação: ${esc(ev.capacity)}</li>
<li>Preço: ${esc(formatReais(ev.price_cents))}</li>
<li>Vagas disponíveis: <span data-testid="available">${esc(available)}</span></li>
</ul>
${ev.status === 'draft' ? `<form method="post" action="/organizer/events/${esc(ev.id)}/publish"><button type="submit">Publicar</button></form>` : ''}
${editable ? `<h2>Editar</h2>${form(`/organizer/events/${ev.id}/edit`, error ? ev.__form : valuesOfEvent(ev))}` : '<p>Evento cancelado: não pode ser editado.</p>'}
${await ctx.panels.render(ev, req)}`;
    res.status(status).send(page(req, ev.name, body));
  }

  app.get('/organizer/events', async (req, res) => {
    const rows = await repo.listByOrganizer(req.user.id);
    const trs = rows.map((e) => `<tr><td><a href="/organizer/events/${esc(e.id)}">${esc(e.name)}</a></td><td>${esc(formatDisplay(e.starts_at))}</td><td>${esc(STATUS[e.status])}</td><td>${esc(e.available)}/${esc(e.capacity)}</td></tr>`).join('');
    res.send(page(req, 'Meus eventos', `<p><a href="/organizer/events/new">Novo evento</a></p>
${rows.length ? `<table><tr><th>Evento</th><th>Data</th><th>Status</th><th>Vagas</th></tr>${trs}</table>` : '<p>Você ainda não tem eventos.</p>'}`));
  });

  app.get('/organizer/events/new', (req, res) => res.send(page(req, 'Novo evento', form('/organizer/events/new', {}, 'Criar'))));

  app.post('/organizer/events/new', async (req, res) => {
    const r = parseEventForm(req.body);
    if (r.error) return res.status(422).send(page(req, 'Novo evento', formError(r.error) + form('/organizer/events/new', valuesOf(req.body), 'Criar')));
    res.redirect(303, `/organizer/events/${await repo.create(req.user.id, r.value)}`);
  });

  app.get('/organizer/events/:id', async (req, res) => {
    const ev = await loadOwnedEvent(req, res);
    if (ev) await managePage(req, res, ev);
  });

  // Edição/publicação: o repo trava a linha e devolve 404/409/422/303.
  async function outcome(req, res, r) {
    if (r.code === 404) return loadOwnedEvent(req, res); // reaproveita o 404 uniforme
    const ev = await repo.getOwned(req.params.id, req.user.id);
    if (r.code === 303) return res.redirect(303, `/organizer/events/${ev.id}`);
    ev.__form = valuesOf(req.body);
    const msg = r.code === 409 ? 'Evento não pode ser alterado neste status' : r.error;
    return managePage(req, res, ev, r.code, msg);
  }

  app.post('/organizer/events/:id/edit', async (req, res) => {
    const ev = await loadOwnedEvent(req, res);
    if (!ev) return;
    if (ev.status === 'cancelled') return outcome(req, res, { code: 409 });
    const p = parseEventForm(req.body);
    if (p.error) return outcome(req, res, { code: 422, error: p.error });
    return outcome(req, res, await repo.update(ev.id, req.user.id, p.value));
  });

  app.post('/organizer/events/:id/publish', async (req, res) => {
    const ev = await loadOwnedEvent(req, res);
    if (!ev) return;
    return outcome(req, res, await repo.publish(ev.id, req.user.id));
  });
}

module.exports = { register };
