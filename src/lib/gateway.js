// Gateway simulado (R08). Faixa rápida 2–4,5 s (dentro dos 2–5 s do brief) para deixar folga ao resolvedor: confirmação visível em ≤ 5 s. Puro: rand() em [0,1) injetável. O chamador multiplica delayMs por config.gatewayDelayScale.
function decide(cardNumber, rand = Math.random) {
  const last4 = String(cardNumber).slice(-4);
  const [outcome, min, max] = {
    '0001': ['approved', 2000, 4500],
    '0003': ['approved', 30000, 40000],
    '0004': ['declined', 30000, 40000],
  }[last4] || ['declined', 2000, 4500];
  return { outcome, delayMs: min + rand() * (max - min) };
}

module.exports = { decide };
