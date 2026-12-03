# F03 — purchase · Contrato

## Pré-requisitos
Stack própria (`CATRACA_PROJECT=eval-f03`, `WEB_PORT` livre). Para itens com tempos reais use o modo padrão (escala 1). Eventos e tickets para teste podem ser criados via SQL (`psql` no container `db`) — na branch F03 o F02 não existe: inserir `events` com `status='published'`, `organizer_id` = id do organizador A (`SELECT id FROM users WHERE email='organizador.a@catraca.test'`). Itens `[main]` valem depois do merge da wave.

## Itens
| ID | Verificação | Esperado | Mapeia |
|----|-------------|----------|--------|
| F03-C01 | Eventos `draft`, `published`, `cancelled` no banco; `curl $WEB/` | só o publicado, com nome/preço/vagas | F03-AC1 |
| F03-C02 | `[main]` Criar+publicar por F02 → aparece na vitrine com vagas = lotação | presente | X03 |
| F03-C03 | Participante (cadastro novo) `POST /events/$E/purchase cardNumber=4000000000000001` | `303`→`/my-tickets`; ticket `pending` imediato (tempo da resposta < 1 s, com cartão lento também) | F03-AC2 |
| F03-C04 | Após a compra (cap 2): `availableSeats` do evento cai de 2 para 1 já no `pending` (`GET /` mostra 1) | vaga ocupada | F03-AC2 |
| F03-C05 | `cardNumber=123`, `4000`, vazio, `abcdabcdabcdabcd` | `422`; `SELECT count(*) FROM tickets` não muda | F03-AC3 |
| F03-C06 | Evento lotação 1 com 1 ticket pending: `GET /events/$E` e `POST …/purchase` | corpo contém `Ingressos esgotados`; compra → `409`; sem ticket novo | F03-AC4 |
| F03-C07 | Rajada: evento lotação 5; 30 `POST /events/$E/purchase` simultâneos de 30 participantes (ou 30 cookies) — `seq 30 \| xargs -P 30` | exatamente 5 `303` e 25 `409`; `count(tickets pending+confirmed)=5`; repetir em 3 eventos novos | F03-AC5 |
| F03-C08 | Unit `decide`: finais 0001/0002/0003/0004/9999 → outcome e faixas (2–5 s, 30–40 s) | passa | F03-AC6 |
| F03-C09 | Modo padrão (escala 1, sem env): `0001` vira `confirmed` em ≤ 5 s (recarregando `/my-tickets`); `0002` vira `declined` em ≤ 5 s; `0004` ainda `pending` aos 20 s e `declined` ≤ 45 s | tempos do brief | F03-AC6, F03-AC7 |
| F03-C10 | Após `declined` a vaga volta: vitrine mostra vagas +1 e nova compra é aceita | liberada | F03-AC7 |
| F03-C11 | `/my-tickets` do participante P1 mostra evento, rótulo (`pendente`→`confirmado`) e código (8 chars); P2 não vê o ticket de P1; códigos de 50 compras são todos distintos | isolado e único | F03-AC8, X02 |
| F03-C12 | `price_cents` do ticket = preço do evento na compra; alterar `events.price_cents` depois não muda tickets antigos; nova compra usa o novo | correto | F03-AC9, X05 |
| F03-C13 | Evento `cancelled` e `draft`: `GET /events/$E` → 404; `POST …/purchase` → `404`; sem ticket novo | recusa | F03-AC10 |
| F03-C14 | Ticket `pending` com `gateway_due_at` vencido e depois `UPDATE status='cancelled'` ANTES do resolvedor (ou ticket `refunded`): após 2 s segue `cancelled`/`refunded` | resolvedor respeita guarda | F03-AC10, X13 |
| F03-C15 | Visitante `POST /events/$E/purchase` → `302` `/login`; nenhum ticket criado | login exigido | F03-AC11 |
| F03-C16 | `[main]` Esgotar via F02 e aumentar lotação (cap 1→3) reabre compra; reduzir abaixo das ocupadas (contando pending) é rejeitado | reabre/rejeita | X04 |
| F03-C17 | `[main]` Ticket da API de parceiros também aparece em `availableSeats` da vitrine e é resolvido pelo mesmo resolvedor | consistente | X06 |
