# F06 — cancellation · Contrato

## Pré-requisitos
Stack própria (`CATRACA_PROJECT=eval-f06`). F02 é pré-requisito de código. Na branch, F03/F04 podem faltar: crie tickets por SQL (inclua `gateway_outcome`/`gateway_due_at` no futuro para simular gateway lento) ou pelas rotas se existirem. Itens `[main]` valem após o merge da wave.

## Itens
| ID | Verificação | Esperado | Mapeia |
|----|-------------|----------|--------|
| F06-C01 | Dono cancela evento publicado com 1 confirmed e 1 pending | `303`; evento `cancelled`; em ≤ 10 s (medir) confirmed→`refunded`, pending→`cancelled` | F06-AC1, F06-AC3 |
| F06-C02 | Ticket `declined`, `cancelled`, `refunded` pré-existentes | inalterados | F06-AC3 |
| F06-C03 | Cancelar rascunho → `409`, segue rascunho; cancelar de novo → `409` | rejeitado | F06-AC1 |
| F06-C04 | Não existe rota para reverter: `POST …/publish` e `…/edit` em cancelado → `409`; `status` segue `cancelled` | irreversível | F06-AC1, X12 |
| F06-C05 | Ticket pending com `gateway_due_at` = +35 s e outcome `approved`: cancelar e aguardar 45 s | segue `cancelled`; nunca `confirmed` | F06-AC3, X13 |
| F06-C06 | `[main]` Fluxo E3 do brief: compras `…0003` (T5) e `…0001` (T6), T6 `confirmed`, cancelar antes de 30 s; ≤ 10 s T6 `refunded` e T5 `cancelled`; aos 45 s T5 segue `cancelled` | ok | F06-AC3, X13 |
| F06-C07 | `[main]` Evento cancelado sai da vitrine (`GET /` e `GET /events/$E` 404) e da API; compra pela API → `404 event_not_available`; `availableSeats` do evento é 0 em qualquer consulta restante | ok | F06-AC2, X13, X14 |
| F06-C08 | Organizador B: `POST /organizer/events/$E_A/cancel` → `404`; evento de A segue `published` | isolamento | F06-AC4 |
| F06-C09 | Visitante/participante em `POST …/cancel` → bloqueados | bloqueado | F06-AC4 |
| F06-C10 | Corrida: 20 compras (SQL/rota) simultâneas a um cancelamento → ao final nenhum ticket `pending/confirmed` em evento `cancelled` | consistente | F06-AC2 |
| F06-C11 | Gestão: botão cancelar só em publicado; em cancelado, texto `Evento cancelado` e nenhum formulário de edição | UI | F06-AC1, X12 |
| F06-C12 | `[main]` Painel (F07) depois de cancelar: Confirmados 0, Pendentes 0, Check-ins 0, Vagas 0, Receita R$ 0,00, Estornados = confirmados antes | ok | X18 |
| F06-C13 | `[main]` Check-in após cancelar ⇒ `Evento cancelado` | ok | X11 |
