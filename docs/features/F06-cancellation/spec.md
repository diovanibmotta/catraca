# F06 — cancellation · Spec

Módulo `src/features/cancellation/`. Consome F01, F02 (`loadOwnedEvent`, `ctx.panels`) e o schema de tickets (F03).

## Decisões
- `ctx.services.cancellation.cancelEvent(eventId)` em **uma transação**:
  1. `SELECT … FROM events WHERE id=$1 FOR UPDATE` (mesmo lock da compra: nenhuma compra entra depois);
  2. `status <> 'published'` ⇒ erro `not_cancellable` (rascunho ou já cancelado);
  3. `UPDATE events SET status='cancelled', cancelled_at=now()`;
  4. `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END WHERE event_id=$1 AND status IN ('pending','confirmed')`.
  Tudo imediato (bem abaixo dos 10 s do brief). `declined/cancelled/refunded` não mudam. `checked_in` não muda.
- Resposta tardia do gateway: o resolvedor (F03) só toca `status='pending'`; como o cancelamento já tirou `pending`, nada muda — garantia por construção + teste.
- `POST /organizer/events/:id/cancel`: `loadOwnedEvent` (404 se alheio, evento intacto) → `cancelEvent` → 303 para a gestão; `not_cancellable` → `409`.
- Painel `ctx.panels.add({id:'cancel', order:90})`: botão "Cancelar evento" (com aviso de irreversível) só se `published`; se cancelado, texto `Evento cancelado`.
- Irreversível: nenhuma rota reverte; F02 bloqueia edição/publicação de cancelado.

## Testes
Integração: cancelar com 1 confirmed + 1 pending (cartão lento) → refunded/cancelled; esperar a escala do gateway e verificar que seguem iguais; rascunho/duplo cancelamento → 409; B → 404; compra concorrente com cancelamento (nenhum ticket `pending`/`confirmed` sobra em evento cancelado).
