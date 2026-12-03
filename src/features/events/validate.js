const { parseReais } = require('../../lib/money');
const { parseLocalInput } = require('../../lib/time');

// R01. Retorna { error } ou { value: {name, location, capacity, priceCents, startsAt} }.
function parseEventForm(body = {}, now = new Date()) {
  const name = String(body.name ?? '').trim();
  const location = String(body.location ?? '').trim();
  const capRaw = String(body.capacity ?? '').trim();
  const priceCents = parseReais(body.price);
  const startsAt = parseLocalInput(body.startsAt);
  if (!name) return { error: 'Informe o nome do evento' };
  if (!location) return { error: 'Informe o local' };
  if (!startsAt) return { error: 'Informe uma data e hora válidas' };
  if (startsAt <= now) return { error: 'A data do evento deve ser futura' };
  if (!/^\d+$/.test(capRaw) || Number(capRaw) < 1 || !Number.isSafeInteger(Number(capRaw)) || Number(capRaw) > 2_000_000_000) {
    return { error: 'A lotação deve ser um número inteiro maior ou igual a 1' };
  }
  if (priceCents === null || priceCents <= 0) return { error: 'O preço deve ser maior que zero (ex.: 100,00)' };
  return { value: { name, location, capacity: Number(capRaw), priceCents, startsAt } };
}

module.exports = { parseEventForm };
