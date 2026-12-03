const crypto = require('crypto');
const { promisify } = require('util');
const db = require('./db');
const { newId } = require('./lib/ids');
const { esc, page, formError } = require('./lib/html');

const scrypt = promisify(crypto.scrypt);
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = (await scrypt(password, salt, 64)).toString('hex');
  return `${salt}:${hash}`;
}

async function verifyPassword(password, stored) {
  const [salt, hash] = String(stored).split(':');
  if (!salt || !hash) return false;
  const actual = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

function parseCookies(header) {
  const out = {};
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

// Preenche req.user = {id,name,email,role} ou null.
async function attachUser(req, res, next) {
  req.user = null;
  const sid = parseCookies(req.headers.cookie).sid;
  if (sid) {
    const r = await db.query(
      'SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id = $1',
      [sid],
    );
    req.user = r.rows[0] || null;
  }
  next();
}

// Guard de papel. Visitante -> 302 /login; papel errado -> 403 sem dados.
function requireRole(role) {
  return (req, res, next) => {
    if (!req.user) {
      const next_ = req.method === 'GET' ? `?next=${encodeURIComponent(req.originalUrl)}` : '';
      return res.redirect(302, `/login${next_}`);
    }
    if (req.user.role !== role) {
      return res.status(403).send(page(req, 'Acesso negado', '<p>Você não tem acesso a esta área.</p>'));
    }
    next();
  };
}

async function startSession(res, userId) {
  const sid = crypto.randomBytes(24).toString('hex');
  await db.query('INSERT INTO sessions (id, user_id) VALUES ($1, $2)', [sid, userId]);
  res.cookie('sid', sid, { httpOnly: true, sameSite: 'lax', path: '/' });
}

const safeNext = (n) => (typeof n === 'string' && /^\/(?!\/)/.test(n) ? n : null);
const homeFor = (role) => (role === 'organizer' ? '/organizer/events' : '/');

function loginForm(req, error = '', next = '') {
  return page(req, 'Entrar', `${error ? formError(error) : ''}
<form method="post" action="/login">
<input type="hidden" name="next" value="${esc(next)}">
<label>E-mail <input name="email" type="email" required></label>
<label>Senha <input name="password" type="password" required></label>
<button type="submit">Entrar</button></form>
<p>Sem conta? <a href="/register">Cadastre-se</a></p>`);
}

function registerForm(req, error = '', v = {}) {
  return page(req, 'Cadastrar', `${error ? formError(error) : ''}
<form method="post" action="/register">
<label>Nome <input name="name" value="${esc(v.name)}" required></label>
<label>E-mail <input name="email" type="email" value="${esc(v.email)}" required></label>
<label>Senha (mín. 6) <input name="password" type="password" required></label>
<button type="submit">Criar conta</button></form>`);
}

function registerRoutes(app) {
  app.get('/login', (req, res) => res.send(loginForm(req, '', req.query.next || '')));

  app.post('/login', async (req, res) => {
    const { email = '', password = '', next = '' } = req.body;
    const r = await db.query('SELECT * FROM users WHERE lower(email) = lower($1)', [String(email).trim()]);
    const user = r.rows[0];
    if (!user || !(await verifyPassword(String(password), user.password_hash))) {
      return res.status(401).send(loginForm(req, 'E-mail ou senha inválidos', next));
    }
    await startSession(res, user.id);
    res.redirect(303, safeNext(next) || homeFor(user.role));
  });

  app.get('/register', (req, res) => res.send(registerForm(req)));

  app.post('/register', async (req, res) => {
    const name = String(req.body.name ?? '').trim();
    const email = String(req.body.email ?? '').trim();
    const password = String(req.body.password ?? '');
    const v = { name, email };
    if (!name) return res.status(422).send(registerForm(req, 'Informe o nome', v));
    if (!EMAIL_RE.test(email)) return res.status(422).send(registerForm(req, 'E-mail inválido', v));
    if (password.length < 6) return res.status(422).send(registerForm(req, 'A senha precisa ter ao menos 6 caracteres', v));
    const id = newId('usr');
    const inserted = await db.query(
      `INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, 'participant')
       ON CONFLICT DO NOTHING RETURNING id`,
      [id, name, email, await hashPassword(password)],
    );
    if (!inserted.rowCount) return res.status(409).send(registerForm(req, 'Este e-mail já está cadastrado', v));
    await startSession(res, id);
    res.redirect(303, '/');
  });

  app.post('/logout', async (req, res) => {
    const sid = parseCookies(req.headers.cookie).sid;
    if (sid) await db.query('DELETE FROM sessions WHERE id = $1', [sid]);
    res.clearCookie('sid', { path: '/' });
    res.redirect(303, '/login');
  });
}

module.exports = { hashPassword, verifyPassword, attachUser, requireRole, registerRoutes };
