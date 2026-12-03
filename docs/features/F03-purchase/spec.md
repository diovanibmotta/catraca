# F03 — purchase · Spec

Módulo `src/features/purchase/`. Consome F01 (auth, db, seats, ids, config) e lê eventos pelo schema (dado de F02).

## Decisões
- **Serviço** `ctx.services.purchase.createPurchase({eventId, buyerEmail, cardNumber, userId, channel})`:
  1. valida e-mail (`/^[^@\s]+@[^@\s]+\.[^@\s]+$/`) e cartão (`/^\d{16}$/`) → `invalid_request` (nada criado);
  2. `db.tx`: `SELECT … FROM events WHERE id=$1 FOR UPDATE`; ausente/`draft`/`cancelled` → `event_not_available`;
  3. `occupiedCount` (pending+confirmed) ≥ capacidade → `sold_out`;
  4. `decide(cardNumber)` (lib/gateway) → `{outcome, delayMs}` com `delayMs × GATEWAY_DELAY_SCALE`; insere ticket `pending`, `price_cents = events.price_cents`, `gateway_outcome`, `gateway_due_at = now()+delay`, código via `newCode()` (retry em violação de unique).
  O lock da linha do evento serializa compras do mesmo evento; esse é o mecanismo de R07 (e o mesmo lock é usado na edição de capacidade e no cancelamento).
- **Gateway simulado** `lib/gateway.js` `decide(card)`: final `0001` aprova 2–5 s; `0002` recusa 2–5 s; `0003` aprova 30–40 s; `0004` recusa 30–40 s; outros recusam 2–5 s; atraso aleatório uniforme na faixa (faixa rápida implementada como 2–4,5 s, subconjunto de 2–5 s, para garantir confirmação visível em ≤ 5 s; resolvedor a cada 100 ms). Função pura (recebe `rand`) → teste unit.
- **Resolvedor** `resolver.js`: `setInterval` 100 ms; `UPDATE tickets SET status = CASE gateway_outcome WHEN 'approved' THEN 'confirmed' ELSE 'declined' END WHERE status='pending' AND gateway_due_at <= now()`. Guarda `status='pending'` = resposta tardia nunca sobrescreve `cancelled/refunded`. Sobrevive a restart (estado no banco). Iniciado no `register`.
- **Vitrine** `GET /`: eventos `status='published'` (sem filtro por data), nome, data, local, preço, vagas (`AVAILABLE_SQL`), link para `/events/:id`; esgotado mostra `Ingressos esgotados`.
- `GET /events/:id`: 404 se não publicado ou cancelado; formulário `cardNumber` se há vaga, senão `Ingressos esgotados` no lugar. `POST /events/:id/purchase`: sem sessão → 302 `/login?next=/events/:id` (nada criado); participante → serviço; `ok` → 303 `/my-tickets`; `sold_out` → `409` página com `Ingressos esgotados`; `invalid_request` → `422`; `event_not_available` → `404`. Organizador logado não compra (403).
- `GET /my-tickets` (`requireRole('participant')`): `tickets WHERE user_id = req.user.id`, linhas `data-testid="ticket-row" data-code=…` com evento, rótulo (`pendente|confirmado|recusado|cancelado|estornado`), código.
- Rótulos de status exportados em `lib/status.js` (reutilizados por quem precisar).
- `GATEWAY_DELAY_SCALE` só reduz atrasos para testes; default 1.

## Testes
Unit: `decide` por final de cartão e faixas. Integração: compra → pending → confirmed (escala 0.1), recusa libera vaga, sold out, **rajada** de 30 compras em lotação 5 (×3 rodadas), cartão inválido sem ticket, visitante não compra, Meus ingressos isolado por usuário.
