// Única fonte de configuração. Não existe chave de pagamento real: o gateway é sempre simulado.
module.exports = {
  port: Number(process.env.PORT || 3000),
  databaseUrl: process.env.DATABASE_URL || 'postgres://catraca:catraca@localhost:5432/catraca',
  partnerApiKey: process.env.PARTNER_API_KEY || 'catraca-partner-key',
  // Só para testes: divide os atrasos do gateway simulado. Modo padrão (avaliador) = 1.
  gatewayDelayScale: Number(process.env.GATEWAY_DELAY_SCALE ?? 1),
};
