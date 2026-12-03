// Cliente HTTP com cookie jar, só com built-ins do Node.
const BASE = process.env.BASE_URL || 'http://localhost:3000';
const KEY = process.env.PARTNER_API_KEY || 'catraca-partner-key';
const PASSWORD = 'catraca123';

class Client {
  constructor(base = BASE) {
    this.base = base;
    this.jar = new Map();
  }

  async request(method, path, { form, json, headers = {} } = {}) {
    const h = { ...headers };
    if (this.jar.size) h.cookie = [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
    let body;
    if (form) {
      h['content-type'] = 'application/x-www-form-urlencoded';
      body = new URLSearchParams(form).toString();
    } else if (json !== undefined) {
      h['content-type'] = 'application/json';
      body = typeof json === 'string' ? json : JSON.stringify(json);
    }
    const res = await fetch(this.base + path, { method, headers: h, body, redirect: 'manual' });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      const name = pair.slice(0, i).trim();
      const value = pair.slice(i + 1).trim();
      if (value === '' || /expires=thu, 01 jan 1970/i.test(c)) this.jar.delete(name);
      else this.jar.set(name, value);
    }
    const text = await res.text();
    let parsed;
    try { parsed = JSON.parse(text); } catch { parsed = undefined; }
    return { status: res.status, headers: res.headers, location: res.headers.get('location'), text, json: parsed };
  }

  get(path, opts) { return this.request('GET', path, opts); }
  post(path, form, opts = {}) { return this.request('POST', path, { form, ...opts }); }

  async login(email, password = PASSWORD) {
    const r = await this.post('/login', { email, password });
    if (r.status !== 303) throw new Error(`login ${email} falhou: ${r.status}`);
    return this;
  }

  async register(name = 'Teste', email = `p${Date.now()}${Math.floor(Math.random() * 1e6)}@example.com`, password = 'segredo123') {
    const r = await this.post('/register', { name, email, password });
    if (r.status !== 303) throw new Error(`register falhou: ${r.status}`);
    this.email = email;
    return this;
  }
}

const partner = (path, { key = KEY, method = 'GET', json, headers = {} } = {}) => {
  const h = { ...headers };
  if (key) h['X-Api-Key'] = key;
  if (json !== undefined) h['content-type'] = 'application/json';
  return fetch(BASE + '/api/partner' + path, { method, headers: h, body: json === undefined ? undefined : (typeof json === 'string' ? json : JSON.stringify(json)) })
    .then(async (r) => { const text = await r.text(); let body; try { body = JSON.parse(text); } catch { body = text; } return { status: r.status, body }; });
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Espera cond() virar verdadeiro (polling) ou estoura.
async function waitFor(cond, { timeoutMs = 15000, everyMs = 200 } = {}) {
  const t0 = Date.now();
  for (;;) {
    const v = await cond();
    if (v) return v;
    if (Date.now() - t0 > timeoutMs) throw new Error('waitFor: tempo esgotado');
    await sleep(everyMs);
  }
}

module.exports = { Client, partner, sleep, waitFor, BASE, KEY, PASSWORD };
