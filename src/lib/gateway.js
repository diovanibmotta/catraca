// Gateway simulado (R08). Puro: rand() em [0,1) injetável. O chamador multiplica delayMs por config.gatewayDelayScale.
function decide(cardNumber, rand = Math.random) {
  const last4 = String(cardNumber).slice(-4);
  const [outcome, min, max] = {
    '0001': ['approved', 2000, 5000],
    '0003': ['approved', 30000, 40000],
    '0004': ['declined', 30000, 40000],
  }[last4] || ['declined', 2000, 5000];
  return { outcome, delayMs: min + rand() * (max - min) };
}

module.exports = { decide };
