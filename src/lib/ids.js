const crypto = require('crypto');

// Código de ingresso: 8 chars sem caracteres ambíguos (sem I, O, 0, 1).
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

// evt_3fa91c04be — 40 bits aleatórios em hex minúsculo
function newId(prefix) {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

function newCode() {
  let out = '';
  for (let i = 0; i < 8; i++) out += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return out;
}

module.exports = { newId, newCode, CODE_ALPHABET };
