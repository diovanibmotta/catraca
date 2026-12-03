# F05 — checkin · Spec

Módulo `src/features/checkin/`. Consome F01, F02 (`services.events.loadOwnedEvent`, `ctx.panels`) e o schema de tickets (F03).

## Decisões
- `ctx.services.checkin.run(eventId, code)` — função **pura de decisão + efeito atômico**, na ordem de R10:
  1. `SELECT … FROM tickets WHERE code=$1 AND event_id=$2` → ausente (inexistente ou de outro evento) ⇒ `Ingresso inválido para este evento`;
  2. evento `status='cancelled'` ⇒ `Evento cancelado`;
  3. ticket `status <> 'confirmed'` ⇒ `Ingresso não confirmado`;
  4. `checked_in` ⇒ `Ingresso já utilizado`;
  5. `UPDATE tickets SET checked_in=true WHERE id=$1 AND status='confirmed' AND checked_in=false` — se 0 linhas (corrida), reavalia ⇒ `Ingresso já utilizado`; senão `Entrada liberada`.
  Atenção: a ordem 1→2: código inexistente/de outro evento vem **antes** de `Evento cancelado`.
- `POST /organizer/events/:id/checkin` (`code`; normaliza com `trim().toUpperCase()`): usa `loadOwnedEvent` (404 para alheio), chama `run`, re-renderiza a gestão com `data-testid="checkin-message"` contendo a mensagem exata. Código vazio → mensagem de inválido.
- Painel `ctx.panels.add({id:'checkin', order:20})`: campo de código + botão. Em evento cancelado o campo continua disponível (a lista vale).
- Ticket de qualquer canal (vitrine ou API) é tratado igual.
- Constantes das 5 mensagens em `messages.js` (teste unit compara string exata).

## Testes
Unit: tabela de decisão (as 5 mensagens + precedência). Integração: fluxo completo com tickets via SQL; corrida de duplo check-in (2 simultâneos → 1 `Entrada liberada` + 1 `Ingresso já utilizado`).
