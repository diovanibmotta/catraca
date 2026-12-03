# F02 — events · Contrato

## Pré-requisitos
Stack própria: `export WEB_PORT=<livre> CATRACA_PROJECT=eval-f02; ./scripts/up.sh`. Receitas: `docs/recipes.md`. Itens `[main]` só valem depois do merge das outras features (a branch não os tem).
Acesso ao banco: `docker compose -p $CATRACA_PROJECT exec -T db psql -U catraca -c "…"`.

## Itens
| ID | Verificação | Esperado | Mapeia |
|----|-------------|----------|--------|
| F02-C01 | Como A, criar evento com data de ontem | `422` + `form-error`; nenhum evento novo no banco | F02-AC1 |
| F02-C02 | Criar com capacidade 0, preço 0, nome vazio, capacidade `1.5` | cada um `422` | F02-AC1 |
| F02-C03 | Criar válido (cap 2, `100,00`, mês seguinte) | `303` para `/organizer/events/evt_…`; `status='draft'`, `price_cents=10000` | F02-AC1, F02-AC2 |
| F02-C04 | Editar o evento com data passada | `422`, dados inalterados | F02-AC1 |
| F02-C05 | `[main]` Rascunho: ausente na vitrine `/` e em `GET /api/partner/events`; após `publish` presente | ausente → presente | F02-AC2, X03, X07 |
| F02-C06 | Publicar rascunho → `303`/`200`, `status='published'`; publicar de novo → `409` | ok | F02-AC2 |
| F02-C07 | Inserir via SQL 2 tickets (1 pending, 1 confirmed) no evento (cap 3); editar `capacity=1` → `422`; `capacity=2` → aceito (igual às ocupadas); `capacity=5` → aceito | regra R03 | F02-AC3, X04 |
| F02-C08 | Inserir ticket `declined` e `cancelled`: reduzir capacidade abaixo de pending+confirmed ignora esses dois | aceito conforme contagem | F02-AC3 |
| F02-C09 | Editar preço 100→150 com um ticket antigo (price_cents 10000) | `events.price_cents=15000`, ticket antigo segue `10000` | F02-AC4, X05 |
| F02-C10 | `GET /organizer/events/$E` como dono: HTML tem nome, formulário de edição, botão publicar (rascunho); URL estável | `200` | F02-AC5 |
| F02-C11 | Como B: `GET /organizer/events` não contém o nome do evento de A; `GET /organizer/events/$E_A` → `404` sem nome/números; `POST …/edit` e `POST …/publish` em evento de A → `404` e dados inalterados | isolamento | F02-AC6, X19, X01 |
| F02-C12 | Visitante e participante em `/organizer/events` e `/organizer/events/$E` | bloqueados (302/403), sem dados | F02-AC6, X01 |
| F02-C13 | `UPDATE events SET status='cancelled'`; `POST …/edit` → `409`; `POST …/publish` → `409`; a página não mostra o formulário de edição | não editável | F02-AC7, X12 |
| F02-C14 | `[main]` Gestão mostra painéis de check-in, cancelamento e métricas (F05/F06/F07) via `ctx.panels` | presentes | F02-AC5 |
| F02-C15 | XSS: nome `<script>x</script>` aparece escapado na lista e na gestão | escapado | F02-AC1 |
