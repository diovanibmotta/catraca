// "100", "100.5", "100,50" -> centavos inteiros; null se inválido. Quem chama valida > 0.
function parseReais(input) {
  const s = String(input ?? '').trim();
  const m = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(s);
  if (!m) return null;
  const cents = Number(m[1]) * 100 + Number((m[2] || '').padEnd(2, '0') || 0);
  return Number.isSafeInteger(cents) && cents <= 2_000_000_000 ? cents : null;
}

// 35000 -> "R$ 350,00"; 123456 -> "R$ 1.234,56"
function formatReais(cents) {
  const n = Number(cents);
  const neg = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  const reais = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const frac = String(abs % 100).padStart(2, '0');
  return `${neg}R$ ${reais},${frac}`;
}

module.exports = { parseReais, formatReais };
