# F07 — dashboard · Contrato

## Pré-requisitos
Stack própria (`CATRACA_PROJECT=eval-f07`). F02 pré-requisito de código; tickets e eventos por SQL se F03–F06 não estiverem na branch. Números lidos em `data-testid="dash-*"` da gestão `/organizer/events/$E`. Itens `[main]` valem após o merge da wave.

## Itens
| ID | Verificação | Esperado | Mapeia |
|----|-------------|----------|--------|
| F07-C01 | Evento cap 5 sem tickets | Confirmados 0, Pendentes 0, Check-ins 0, Vagas 5, Receita `R$ 0,00`, Estornados 0 | F07-AC1 |
| F07-C02 | Tickets: 2 confirmed (10000 e 10000), 1 pending, 1 declined, 1 cancelled, 1 refunded | Confirmados 2, Pendentes 1, Vagas = cap−3, Receita `R$ 200,00`, Estornados 1 (declined/cancelled não contam) | F07-AC1 |
| F07-C03 | Check-in de 1 dos confirmados (`checked_in=true`) | Check-ins 1; Confirmados segue 2 | F07-AC2, X17 |
| F07-C04 | Confirmed com `checked_in=false` e pending com `checked_in=false` | Check-ins só conta confirmados com check-in | F07-AC2 |
| F07-C05 | Tickets com preços diferentes (10000, 10000, 15000, 15000): mudar `events.price_cents` para 99900 depois | Receita `R$ 500,00` (preço pago), não muda | F07-AC3, X15 |
| F07-C06 | Cenário E1 do brief: lotação 3, 3 confirmados (2 a R$100, 1 a R$150… conforme fluxo: T1 100, T3 100, T4 150) | Confirmados 3, Pendentes 0, Check-ins 0, Vagas 0, Receita `R$ 350,00`, Estornados 0 | F07-AC1, F07-AC3, X15 |
| F07-C07 | Tickets `channel='partner'` e `'storefront'` | ambos contam | F07-AC4, X16 |
| F07-C08 | Organizador B abre a gestão de A | `404` sem números; participante/visitante bloqueados | F07-AC4, X19 |
| F07-C09 | `[main]` Painel após compras reais pela API e vitrine (F03/F04) | números batem com `SELECT status,count(*)` | X15, X16 |
| F07-C10 | `[main]` Após cancelar (F06): Confirmados 0, Pendentes 0, Check-ins 0, Vagas 0, Receita `R$ 0,00`, Estornados = confirmados antes | ok | X18 |
| F07-C11 | `[main]` Check-in real via F05 incrementa Check-ins | ok | X17 |
| F07-C12 | Recarregar a gestão reflete a mudança de status (sem cache) | ok | F07-AC1 |
