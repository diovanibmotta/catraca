// Fuso fixo -03:00 (fora de escopo: fusos). Entrada de formulário: "YYYY-MM-DDTHH:mm".
const OFFSET_MS = -3 * 3600 * 1000;
const pad = (n, w = 2) => String(n).padStart(w, '0');

function formatOffset(date) {
  const d = new Date(new Date(date).getTime() + OFFSET_MS);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}-03:00`;
}

// Valor para <input type="datetime-local">
function toInputValue(date) {
  return formatOffset(date).slice(0, 16);
}

// "YYYY-MM-DDTHH:mm" (hora de Brasília) -> Date, ou null se inválido (inclui 31/02).
function parseLocalInput(s) {
  const str = String(s ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(str)) return null;
  const date = new Date(`${str}:00-03:00`);
  if (Number.isNaN(date.getTime())) return null;
  return toInputValue(date) === str ? date : null;
}

// Exibição amigável: "15/01/2027 21:00"
function formatDisplay(date) {
  const s = formatOffset(date);
  return `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)} ${s.slice(11, 16)}`;
}

module.exports = { formatOffset, toInputValue, parseLocalInput, formatDisplay };
