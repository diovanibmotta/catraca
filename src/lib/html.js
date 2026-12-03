// Todo dado vindo do usuário passa por esc() antes de entrar em HTML.
const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

function nav(user) {
  const links = ['<a href="/">Vitrine</a>'];
  if (user?.role === 'participant') links.push('<a href="/my-tickets">Meus ingressos</a>');
  if (user?.role === 'organizer') links.push('<a href="/organizer/events">Área do organizador</a>');
  if (user) {
    links.push(`<span data-testid="whoami">${esc(user.name)}</span>`);
    links.push('<form method="post" action="/logout" style="display:inline"><button type="submit">Sair</button></form>');
  } else {
    links.push('<a href="/login">Entrar</a>', '<a href="/register">Cadastrar</a>');
  }
  return `<nav>${links.join(' · ')}</nav>`;
}

// page(req, título, corpoHtml) -> documento completo
function page(req, title, body) {
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · Catraca</title>
<style>body{font-family:system-ui,sans-serif;max-width:860px;margin:2rem auto;padding:0 1rem;line-height:1.5}
nav{margin-bottom:1.5rem;padding-bottom:.5rem;border-bottom:1px solid #ddd}label{display:block;margin:.5rem 0}
input{padding:.3rem}.error{color:#b00020}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:.3rem .6rem}</style>
</head><body>${nav(req?.user)}<main><h1>${esc(title)}</h1>${body}</main></body></html>`;
}

const formError = (msg) => `<p class="error" data-testid="form-error">${esc(msg)}</p>`;

module.exports = { esc, page, formError };
