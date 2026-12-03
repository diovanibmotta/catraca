// Rótulos de status do ticket (pt-BR).
const STATUS_LABELS = {
  pending: 'pendente', confirmed: 'confirmado', declined: 'recusado', cancelled: 'cancelado', refunded: 'estornado',
};
const statusLabel = (s) => STATUS_LABELS[s] || s;

module.exports = { STATUS_LABELS, statusLabel };
