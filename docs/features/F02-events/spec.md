# F02 — events · Spec

Módulo `src/features/events/`. Consome F01 (auth guards, db, seats, money, time, ids, layout, panels).

## Decisões
- Rotas (todas sob `auth.requireRole('organizer')`): `GET /organizer/events` (só `organizer_id = req.user.id`), `GET|POST /organizer/events/new`, `GET /organizer/events/:id`, `POST /organizer/events/:id/edit`, `POST /organizer/events/:id/publish`.
- `loadOwnedEvent`: busca `events WHERE id=$1 AND organizer_id=$2`; ausente → **404 genérico** sem nome nem números (mesma resposta para inexistente e alheio). Exportado em `ctx.services.events.loadOwnedEvent` para F05/F06/F07 usarem nas rotas `POST /organizer/events/:id/…`.
- Validação (R01): nome/local não vazios; `capacity` inteiro ≥ 1; `price` em reais > 0 (`parseReais`, aceita `100`, `100.5`, `100,50`); `startsAt` (`YYYY-MM-DDTHH:mm`, `-03:00`) > agora. Erro → `422` com `data-testid="form-error"`, nada gravado. O mesmo na edição.
- Edição (R03/R11): evento `cancelled` → `409`, sem formulário na página; capacidade < ocupadas (pending+confirmed, via `seats.occupiedCount` dentro de transação com `FOR UPDATE` do evento) → `422`; mudar preço só altera `events.price_cents` (tickets guardam o próprio `price_cents`).
- Publicação: só `draft → published`; futuro obrigatório também aqui; republicar/cancelado → `409`.
- Página de gestão `/organizer/events/:id`: dados do evento, formulário de edição (oculto se cancelado), botão publicar (se rascunho), e `ctx.panels.render(event, req)` (F05/F06/F07 plugam aqui). Mostra status e vagas disponíveis (`seats`).
- Registra `ctx.services.events = { loadOwnedEvent, getById }`.
- Concorrência: edição de capacidade e compra disputam `FOR UPDATE` no mesmo evento.

## Testes
Unit: validação (parsers). Integração: criar com data passada → 422; rascunho fora da vitrine (quando F03 existe; antes, checar `status`); reduzir lotação com tickets inseridos direto no banco; B recebe 404 em A.
