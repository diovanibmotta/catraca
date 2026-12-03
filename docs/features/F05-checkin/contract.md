# F05 — checkin · Contrato

## Pré-requisitos
Stack própria (`CATRACA_PROJECT=eval-f05`). F02 (gestão/painéis) é pré-requisito de código; tickets criados por SQL (F03 pode não estar na branch) ou pelas rotas reais se existirem. Itens `[main]` valem após o merge da wave.
Mensagem lida em `data-testid="checkin-message"` da resposta do `POST …/checkin`.

## Itens
| ID | Verificação | Esperado | Mapeia |
|----|-------------|----------|--------|
| F05-C01 | Ticket `confirmed` do evento: check-in com o código | `Entrada liberada`; `checked_in=true`; `status` segue `confirmed` | F05-AC1, F05-AC2 |
| F05-C02 | Mesmo código de novo | `Ingresso já utilizado` | F05-AC1 |
| F05-C03 | Ticket `pending` | `Ingresso não confirmado`; `checked_in=false` | F05-AC1, X09 |
| F05-C04 | Tickets `declined`, `cancelled`, `refunded` (evento não cancelado) | `Ingresso não confirmado` (3×) | F05-AC1 |
| F05-C05 | Código `ZZZZZZZZ`; código vazio; minúsculas do código válido (normalização) | inválido; inválido; `Entrada liberada` | F05-AC1 |
| F05-C06 | Código de ticket de **outro evento** (mesmo organizador) | `Ingresso inválido para este evento`; ticket alheio intacto | F05-AC1, X09 |
| F05-C07 | Evento `cancelled` + código existente do evento (confirmed/refunded) | `Evento cancelado` | F05-AC1, X11 |
| F05-C08 | Evento `cancelled` + código inexistente | `Ingresso inválido para este evento` (precedência) | F05-AC1 |
| F05-C09 | Unit: tabela de precedência com todas as combinações | passa | F05-AC1 |
| F05-C10 | 2 check-ins simultâneos no mesmo código | 1× `Entrada liberada` e 1× `Ingresso já utilizado` | F05-AC2 |
| F05-C11 | Organizador B faz `POST /organizer/events/$E_A/checkin` | `404`, ticket de A inalterado; participante/visitante bloqueados | F05-AC3, X08 |
| F05-C12 | `[main]` Ticket comprado pela vitrine e outro pela API (ambos `confirmed`) ⇒ `Entrada liberada`; `GET /api/partner/tickets/$T` ⇒ `checkedIn:true` | ok | X09, X10 |
| F05-C13 | `[main]` Cancelar pelo F06 e então check-in do código ⇒ `Evento cancelado` | ok | X11 |
| F05-C14 | `[main]` Painel (F07) mostra Check-ins +1 e Confirmados inalterados | ok | X17 |
