# F01 — foundation · Spec

Objetivo: tudo que as outras features precisam para existir sem se pisar: ambiente, schema, sessões, helpers e o contrato de extensão.

## Decisões técnicas
- Node 22 + Express 4 + `pg`. Sem ORM. HTML por template string com `esc()` obrigatório em todo dado do usuário.
- Compose: `db` (postgres:16-alpine, healthcheck) + `app` (build do `Dockerfile`, healthcheck em `/health`). Porta `${WEB_PORT:-3000}`, projeto `${CATRACA_PROJECT:-catraca}`.
- Migração idempotente (`CREATE TABLE IF NOT EXISTS`) e seed idempotente (`ON CONFLICT DO NOTHING`) rodam no boot, com `pg_advisory_lock`. Nenhum passo manual.
- Schema:
  - `users(id, name, email unique lower, password_hash, role 'participant'|'organizer')`
  - `sessions(id, user_id)` — cookie `sid` HttpOnly.
  - `events(id, organizer_id, name, starts_at timestamptz, location, capacity int ≥1, price_cents int >0, status 'draft'|'published'|'cancelled', created_at, cancelled_at)`
  - `tickets(id, code unique, event_id, user_id null, buyer_email, status 'pending'|'confirmed'|'declined'|'cancelled'|'refunded', checked_in bool, price_cents, channel, gateway_outcome 'approved'|'declined', gateway_due_at, created_at)`
- Senha: `crypto.scrypt` com sal por usuário (`salt:hash`).
- Autoload: `src/server.js` carrega `src/features/*/index.js` em ordem alfabética e chama `register(app, ctx)`.
- `ctx` = `{ db, config, esc, page(req,title,body), panels, services, auth }`. `panels.add({id, order, render(event, req) → html})` e `panels.render(event, req)`. `services` é um objeto que cada feature preenche (`services.purchase = …`); consumidores leem **em tempo de requisição**, nunca no `register`.
- `lib/seats.js`: `occupiedCount(q, eventId)` (pending+confirmed), `availableSeats(event, occupied)` (0 se cancelado), `AVAILABLE_SQL` para listagens. Única definição de R05.
- `lib/money.js` (`parseReais`, `formatReais` → `R$ 350,00`), `lib/time.js` (`parseLocalInput`, `formatOffset` em `-03:00`), `lib/ids.js` (`newId(prefix)`, `newCode()`).
- Guards: `auth.requireRole('organizer'|'participant')`: visitante → 302 `/login?next=…`; papel errado → 403 (sem dados).
- Config: `DATABASE_URL`, `PARTNER_API_KEY` (default `catraca-partner-key`), `GATEWAY_DELAY_SCALE` (default 1), `PORT`. Não existe chave de pagamento real.
- Scripts: `up.sh` (`docker compose up -d --build --wait`, espera `/health`), `down.sh` (`down --remove-orphans`), `gates.sh` (sintaxe + `node --test tests/unit` + stack efêmera `catraca-gates-<porta>` com `GATEWAY_DELAY_SCALE=0.1` + `node --test tests/integration`, derruba a stack no fim, com `-v`).
- Testes de integração usam só built-ins do Node (`fetch`, `node:test`); helper `tests/helpers/http.js` (cookie jar, `login`, `createEvent`, `publish`, …).

## Fora do F01
Telas de evento, vitrine, compra, API de parceiros, check-in, cancelamento, painel.
