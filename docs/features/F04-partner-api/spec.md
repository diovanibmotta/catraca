# F04 — partner-api · Spec

Módulo `src/features/partner-api/`. Consome F01 (config, db, seats), F03 (`ctx.services.purchase`, lido em tempo de requisição) e o estado do evento (F02).

## Decisões
- Router em `/api/partner`, nesta ordem: (1) middleware de chave: `X-Api-Key` ausente ou ≠ `config.partnerApiKey` → `401 {"error":"unauthorized"}` — **antes de qualquer parse de corpo**; (2) `express.json()` local ao router (JSON malformado → `422 invalid_request`, nunca `400` HTML); (3) rotas. Nenhuma sessão/cookie é usada.
- `GET /events`: `status='published'` (cancelado e rascunho fora), campos exatos `id, name, startsAt (formatOffset -03:00), priceCents, availableSeats` (`AVAILABLE_SQL` de F01). Ordenado por `starts_at`.
- `POST /events/:id/purchases`: corpo `{buyerEmail, cardNumber}` strings obrigatórias; delega em `services.purchase.createPurchase({channel:'partner', userId:null})` e mapeia: `invalid_request`→422, `event_not_available`→404, `sold_out`→409, `ok`→`202 {ticketId, code, status:"pending"}`. Não há lógica de vagas aqui (F03 é a única).
- `GET /tickets/:id`: `{ticketId, code, eventId, status, checkedIn}`; inexistente → `404 {"error":"ticket_not_found"}`; qualquer canal.
- Rota desconhecida em `/api/partner/*` → `404 {"error":"not_found"}` (JSON, após chave).
- Chave: `PARTNER_API_KEY` (default `catraca-partner-key`) vem de F01/README.

## Testes
Integração: 401 nas 3 rotas (sem chave, chave errada), contrato de campos, ordem 422→404→409, consulta, rajada 30×(5/25) em 2 rodadas.
