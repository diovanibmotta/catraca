# F07 — dashboard · Spec

Módulo `src/features/dashboard/`. Consome F01 (seats), F02 (`ctx.panels`, `loadOwnedEvent`), tickets (F03), `checked_in` (F05), `refunded` (F06) — estes dois por contrato de dados.

## Decisões
- `ctx.services.dashboard.metrics(eventId)` — **uma** query agregada (`COUNT(*) FILTER …`, `SUM(price_cents) FILTER …`):
  - `confirmed` = `status='confirmed'` (inclui `checked_in`)
  - `pending` = `status='pending'`
  - `checkins` = `status='confirmed' AND checked_in`
  - `refunded` = `status='refunded'`
  - `revenueCents` = `SUM(tickets.price_cents) WHERE status='confirmed'` (preço do ticket, não o atual do evento)
  - `available` = `seats.availableSeats(event, pending+confirmed)` (0 se cancelado)
- Painel `ctx.panels.add({id:'dashboard', order:10})`: seis células com `data-testid` `dash-confirmed`, `dash-pending`, `dash-checkins`, `dash-available`, `dash-revenue` (`R$ 350,00` via `formatReais`), `dash-refunded`. Renderizado na página de gestão (já protegida por `loadOwnedEvent`), recalculado a cada carregamento.
- Conta ticket de qualquer canal (`channel` irrelevante).

## Testes
Unit: formatação de receita. Integração: cenário do E1 do brief (3 confirmados, preço 100→150, receita 35000 centavos) com tickets via SQL e rotas; check-in; cancelamento.
