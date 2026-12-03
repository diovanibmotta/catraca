const fs = require('fs');
const path = require('path');
const express = require('express');
const config = require('./config');
const db = require('./db');
const auth = require('./auth');
const seed = require('./seed');
const { esc, page } = require('./lib/html');

// Painéis da página de gestão do evento. Cada feature registra o seu: ctx.panels.add({id, order, render(event, req)}).
function createPanels() {
  const list = [];
  return {
    add(panel) {
      list.push(panel);
      list.sort((a, b) => (a.order ?? 50) - (b.order ?? 50));
    },
    async render(event, req) {
      let out = '';
      for (const p of list) out += `<section id="panel-${esc(p.id)}">${await p.render(event, req)}</section>`;
      return out;
    },
  };
}

function loadFeatures(app, ctx) {
  const dir = path.join(__dirname, 'features');
  const names = fs.readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  for (const name of names) {
    const file = path.join(dir, name, 'index.js');
    if (!fs.existsSync(file)) continue;
    require(file).register(app, ctx);
    console.log(`[feature] ${name} carregada`);
  }
}

async function main() {
  await db.migrate();
  await seed.run();

  const app = express();
  app.disable('x-powered-by');
  app.use(express.urlencoded({ extended: false }));
  // Express 5 deixa req.body undefined sem corpo; formulários podem assumir objeto.
  app.use((req, res, next) => { if (req.body === undefined && !req.is('application/json')) req.body = {}; next(); });
  app.use(auth.attachUser);

  const ctx = { db, config, esc, page, auth, panels: createPanels(), services: {} };

  app.get('/health', async (req, res) => {
    await db.query('SELECT 1');
    res.json({ status: 'ok' });
  });
  auth.registerRoutes(app, ctx);
  // Guard central da área do organizador (R13): vale para TODA rota /organizer/*, de qualquer feature.
  app.use('/organizer', auth.requireRole('organizer'));
  app.get('/organizer', (req, res) => res.send(page(req, 'Área do organizador',
    '<p><a href="/organizer/events">Meus eventos</a></p>')));
  loadFeatures(app, ctx);

  app.use((req, res) => {
    if (req.path.startsWith('/api/')) return res.status(404).json({ error: 'not_found' });
    res.status(404).send(page(req, 'Não encontrado', '<p>Página não encontrada.</p>'));
  });
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    console.error(err);
    if (res.headersSent) return;
    if (req.path.startsWith('/api/')) return res.status(500).json({ error: 'internal_error' });
    res.status(500).send(page(req, 'Erro', '<p>Erro interno.</p>'));
  });

  app.listen(config.port, () => console.log(`Catraca ouvindo na porta ${config.port}`));
}

main().catch((err) => { console.error(err); process.exit(1); });
