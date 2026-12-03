# F04 — partner-api · Contrato

## Pré-requisitos
Stack própria (`CATRACA_PROJECT=eval-f04`, `WEB_PORT` livre); `KEY=catraca-partner-key`; `API=$WEB`. Na branch F04 o F02 pode não existir: crie eventos publicados por SQL (organizador A) ou use F02 se mergeado. F03 é pré-requisito de código (serviço de compra). Itens `[main]` valem após o merge da wave.

## Itens
| ID | Verificação | Esperado | Mapeia |
|----|-------------|----------|--------|
| F04-C01 | As 3 rotas sem `X-Api-Key` e com `X-Api-Key: errada` (incluindo POST com corpo inválido/vazio) | `401` `{"error":"unauthorized"}` (8 chamadas) | F04-AC1, X20 |
| F04-C02 | `GET /api/partner/events` com rascunho, publicado e cancelado no banco | só o publicado; objeto com exatamente `id,name,startsAt,priceCents,availableSeats`; `priceCents=10000` p/ R$100 | F04-AC2 |
| F04-C03 | `startsAt` é ISO-8601 com offset (`-03:00`) | formato ok | F04-AC2 |
| F04-C04 | `POST …/purchases` válido (cartão `…0004`) | `202`, corpo exatamente `ticketId, code, status:"pending"`; resposta < 1 s | F04-AC3 |
| F04-C05 | Erros em ordem: corpo vazio / sem campo / e-mail `x` / cartão `123` → `422 invalid_request`; evento `evt_nao` → `404 event_not_available`; rascunho → `404`; cancelado → `404`; esgotado → `409 sold_out` | códigos e corpos exatos | F04-AC4 |
| F04-C06 | Ordem: cartão inválido **e** evento inexistente → `422`; evento inexistente **e** (sem vaga) → `404` | precedência correta | F04-AC4 |
| F04-C07 | `GET /api/partner/tickets/$T` após compra → `{ticketId,code,eventId,status,checkedIn:false}`; id inexistente → `404 {"error":"ticket_not_found"}`; ticket comprado pela vitrine também é consultável | contrato | F04-AC5 |
| F04-C08 | Rajada: evento lotação 5, 30 `curl` simultâneos (comando do brief, `xargs -P 30`) | `5 × 202` e `25 × 409`; repetir em evento novo com mesmo resultado; repetir 5 vezes | F04-AC6 |
| F04-C09 | Lotação 2: compra A (`…0004`) mostra `availableSeats` 1; sob compra de `…0001`, a listagem mostra 0 e a 3ª compra dá `409`; após 45 s o `…0004` está `declined` e a listagem volta a 1 | vaga ocupa/libera | X06 |
| F04-C10 | `…0001` pela API fica `confirmed` em ≤ 5 s (`GET …/tickets/$T`) | confirmado | X06 |
| F04-C11 | `[main]` Evento criado/publicado via F02 aparece; rascunho não; compra em rascunho → `404 event_not_available` | ok | X07 |
| F04-C12 | `[main]` A vitrine mostra `Ingressos esgotados` quando a API esgota o evento | ok | X06 |
| F04-C13 | `[main]` Após cancelar o evento (F06): listagem sem o evento, compra `404`, ticket consultável com `refunded`/`cancelled` | ok | X14 |
| F04-C14 | `[main]` Compras da API contam no painel (F07) e aceitam check-in (F05) → `checkedIn:true` | ok | X16, X10 |
| F04-C15 | JSON malformado com chave válida → `422 invalid_request` (não 400/500) | ok | F04-AC4 |
