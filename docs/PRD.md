# PRD — Catraca MVP

Fonte: brief da fundadora (regras R01–R13, gateway simulado, API de parceiros de contrato fixo).
Este PRD é a fonte de verdade das features, das dependências e dos critérios de aceite. Specs, planos e contratos
ficam em `docs/features/<ID>-<slug>/`. O estado vivo está em `project-state.json`.

## 1. Visão

Catraca vende ingressos de eventos pequenos. Quatro atores: visitante (vitrine), participante (compra, vê ingressos),
organizador (vem da seed; cria e opera eventos) e parceiro (API com `X-Api-Key`). A falha da primeira tentativa foi
cada feature funcionar sozinha e quebrar na junção. Por isso este PRD declara, para cada feature, o que **provê** e o que
**consome**, e traz critérios **cross-feature** (prefixo `X`) para cada aresta do grafo.

## 2. Decisões de arquitetura (valem para todas as features)

- Stack: Node 22 + Express + PostgreSQL 16, tudo em Docker Compose. Páginas renderizadas no servidor (HTML), sem SPA.
- Um único processo web serve a vitrine, a área do organizador e a API de parceiros: `$WEB` = `$API` = `http://localhost:3000`.
- **R07 (lotação)**: toda compra roda em transação que trava a linha do evento (`SELECT … FOR UPDATE`), conta vagas ocupadas e só então insere.
- **Gateway assíncrono**: a compra grava `gateway_outcome` e `gateway_due_at` e responde na hora; um resolvedor (loop de 250 ms)
  promove tickets `pending` vencidos com `UPDATE … WHERE status='pending'`. Cancelamento e resolvedor disputam a mesma guarda, então quem chegou depois não muda nada.
- Todo estado de ticket vive em `tickets.status`; "check-in" é a coluna `checked_in`.
- Features se registram sozinhas: `src/features/<slug>/index.js` exporta `register(app, ctx)`; painéis da página de gestão entram por `ctx.panels.add(...)`. Isso evita conflito de merge em arquivos centrais.

## 3. Features

| ID | Slug | Resumo | Regras |
|----|------|--------|--------|
| F01 | foundation | Harness (subir/derrubar/gates), schema, seed, sessões e papéis, layout, helper de vagas, autoload de features | R05, R13 (base) |
| F02 | events | Área do organizador: criar/editar/publicar evento, página de gestão com URL própria, isolamento por dono | R01–R04, R13 |
| F03 | purchase | Vitrine, compra pela vitrine, serviço de compra, gateway simulado assíncrono, "Meus ingressos" | R02, R05–R09 |
| F04 | partner-api | API de parceiros (contrato fixo) usando o serviço de compra | R02, R06, R07 |
| F05 | checkin | Check-in na página de gestão com as 5 mensagens ordenadas | R10 |
| F06 | cancellation | Cancelar evento publicado (irreversível), estorno/cancelamento de tickets | R11 |
| F07 | dashboard | Painel do evento com as 6 métricas | R12 |

### 3.1 Provê / Consome

| Feature | Provê | Consome |
|---------|-------|---------|
| F01 | `db.query/tx`, schema (`users, sessions, events, tickets`), `newId/newCode`, `req.user` + guards `requireRole`, `ctx.layout/page/esc`, `ctx.panels`, `ctx.services` (registro), `lib/seats` (`availableSeats`, `occupiedCount`), `lib/time`/`lib/money`, config, seed, scripts `up/down/gates`, rotas `/register /login /logout /health` | — |
| F02 | rotas `/organizer/events…`, página de gestão `/organizer/events/:id`, middleware `loadOwnedEvent` (404 para evento alheio), `ctx.services.events.getById`, regras de edição (R01/R03), publicação | F01 (auth, guards, schema, seats, layout, panels) |
| F03 | `/`, `/events/:id`, `POST /events/:id/purchase`, `/my-tickets`, `ctx.services.purchase.createPurchase(...)`, gateway simulado (`lib/gateway`), resolvedor assíncrono, código único de ingresso | F01 (auth, db, seats, ids), F02 (evento publicado/preço/lotação — contrato de dados) |
| F04 | `GET /api/partner/events`, `POST /api/partner/events/:id/purchases`, `GET /api/partner/tickets/:id` | F01 (config, db), F03 (`services.purchase`), F02 (estado do evento) |
| F05 | painel de check-in + `POST /organizer/events/:id/checkin`, `ctx.services.checkin.run(eventId, code)` | F01, F02 (`loadOwnedEvent`, painéis), F03 (tickets), F06 (status `cancelled` do evento — via contrato de dados) |
| F06 | painel de cancelamento + `POST /organizer/events/:id/cancel`, `ctx.services.cancellation.cancelEvent(eventId)` | F01, F02 (`loadOwnedEvent`, painéis), F03 (tickets/gateway) |
| F07 | painel do painel (métricas) `ctx.services.dashboard.metrics(eventId)` | F01 (seats), F02 (painéis, `loadOwnedEvent`), F03 (tickets, preço pago), F05 (`checked_in`), F06 (`refunded`) |

### 3.2 Grafo de dependências

```
F01 ◄── F02 ◄── F03*           
F01 ◄── F03
F03 ◄── F04 ◄── (F02 dado)
F02, F03 ◄── F05, F06, F07
F05, F06 ··► F07   (dado: checked_in, status refunded)
F06 ··► F05        (dado: events.status='cancelled')
```

Arestas "duras" (código): F02→F01, F03→F01, F04→F01, F04→F03, F05→F01, F05→F02, F06→F01, F06→F02, F07→F01, F07→F02.
Arestas "de dado" (acoplam por colunas do schema do F01, sem importar código): F03→F02, F05→F03, F06→F03, F07→F03, F05→F06, F07→F05, F07→F06, F04→F02.
Arestas de dado permitem paralelismo, mas **só são provadas na main** (itens `[main]` dos contratos).

### 3.3 Waves

| Wave | Features | Execução |
|------|----------|----------|
| 1 | F01 | sequencial |
| 2 | F02 ∥ F03 | **paralela**, uma branch/worktree por feature, PRs |
| 3 | F04 ∥ F05 ∥ F06 ∥ F07 | **paralela**, uma branch/worktree por feature, PRs |
| 4 | Integração | avaliação de todas as features na `main` + Fluxo do avaliador completo |

## 4. Interfaces compartilhadas (acordo entre features)

Rotas e marcadores estáveis (o avaliador e os testes dependem deles):

- Auth: `GET/POST /register` (`name,email,password`), `GET/POST /login` (`email,password`), `POST /logout`, `GET /health`.
- Organizador: `GET /organizer/events` (lista), `GET/POST /organizer/events/new` (`name,startsAt` formato `YYYY-MM-DDTHH:mm`,`location,capacity,price` em reais), `GET /organizer/events/:id` (gestão), `POST …/edit`, `POST …/publish`, `POST …/cancel`, `POST …/checkin` (`code`).
- Vitrine: `GET /`, `GET /events/:id`, `POST /events/:id/purchase` (`cardNumber`), `GET /my-tickets`.
- Parceiro: ver brief (contrato fixo).
- Erro de formulário: elemento com `data-testid="form-error"`. Mensagem de check-in: `data-testid="checkin-message"`.
- Painel: `data-testid` = `dash-confirmed`, `dash-pending`, `dash-checkins`, `dash-available`, `dash-revenue`, `dash-refunded`. Receita formatada `R$ 350,00`.
- "Meus ingressos": cada linha `data-testid="ticket-row"` com `data-code`, nome do evento, rótulo do status (`pendente|confirmado|recusado|cancelado|estornado`) e o código.
- Status: valor da API `pending|confirmed|declined|cancelled|refunded`; rótulos acima.
- IDs: `evt_xxxxxxxx`, `tkt_xxxxxxxx`; código do ingresso: 8 caracteres `[A-HJ-NP-Z2-9]`.
- Horário: entrada interpretada em `-03:00`; API devolve `startsAt` com `-03:00`.
- Serviço de compra: `createPurchase({eventId, buyerEmail, cardNumber, userId|null, channel:'storefront'|'partner'})` → `{ok:true, ticket}` ou `{ok:false, error:'invalid_request'|'event_not_available'|'sold_out'}`. Ordem de checagem: cartão/e-mail inválido → evento indisponível → sem vaga.

## 5. Critérios de aceite

Convenção: `Fxx-ACn` = da feature; `Xnn` = cross-feature (liga o que uma feature provê à que consome). Cada critério cita as regras que cobre.

### F01 — foundation
- **F01-AC1** Em clone limpo, `./scripts/up.sh` deixa `$WEB/health` respondendo `200`, com a seed carregada, sem outro passo.
- **F01-AC2** A seed cria 2 organizadores e 1 participante; rodar de novo (ou subir de novo) não dá erro nem duplica.
- **F01-AC3** Participante se cadastra (`name,email,password`), entra e sai; e-mail repetido é rejeitado; senha nunca é guardada em texto.
- **F01-AC4** Guards: visitante e participante não acessam `/organizer/*` (redirect para login / 403), sem vazar dados (R13).
- **F01-AC5** `./scripts/down.sh` encerra tudo: porta do produto não responde e `docker ps` não lista containers do projeto.
- **F01-AC6** `./scripts/gates.sh` roda testes automatizados (unit + integração contra stack própria) e passa na `main`.
- **F01-AC7** O produto sobe e vende em modo simulado sem nenhuma chave de pagamento (nenhuma variável de gateway real existe).
- **F01-AC8** `availableSeats` = lotação − (pending + confirmed); `0` se o evento está cancelado (R05).
- **F01-AC9** `AGENTS.md` na raiz tem subir/derrubar/gates e mapa de artefatos; `CLAUDE.md` aponta para ele.

### F02 — events
- **F02-AC1** Criar evento exige nome, data/hora, local, lotação inteira ≥ 1 e preço > 0; data no passado é rejeitada ao criar e ao editar (R01).
- **F02-AC2** Evento nasce rascunho; só `publish` o torna publicado; rascunho não aparece na vitrine nem na API (R02).
- **F02-AC3** Reduzir lotação abaixo das vagas ocupadas (pending+confirmed) é rejeitado; aumentar é aceito (R03).
- **F02-AC4** Mudar o preço vale só para compras futuras; tickets existentes mantêm o preço pago (R03).
- **F02-AC5** Cada evento tem página de gestão em `/organizer/events/:id` com URL própria, onde há editar, publicar e os painéis de F05/F06/F07 (R04).
- **F02-AC6** Cada organizador vê na lista só seus eventos; abrir `/organizer/events/:id` ou qualquer POST de gestão de evento alheio responde 404 sem dado algum (R13).
- **F02-AC7** Evento cancelado não pode ser editado nem publicado (R11).

### F03 — purchase
- **F03-AC1** A vitrine `/` lista só eventos publicados e não cancelados, com vagas disponíveis (R02, R05).
- **F03-AC2** Compra pela vitrine (participante logado) nasce `pending`, ocupa vaga, e é respondida sem esperar o gateway (R05, R06).
- **F03-AC3** Cartão que não tem 16 dígitos rejeita a compra antes de criar ingresso (422, nenhum ticket novo).
- **F03-AC4** Sem vaga, a vitrine exibe `Ingressos esgotados` (R07).
- **F03-AC5** Com compras simultâneas as vagas ocupadas nunca passam da lotação (R07).
- **F03-AC6** Gateway simulado: final `0001` aprova em 2–5 s; `0002` recusa em 2–5 s; `0003` aprova em 30–40 s; `0004` recusa em 30–40 s; outro final recusa em 2–5 s. Modo padrão = tempos do brief; atraso reduzível só por `GATEWAY_DELAY_SCALE` (R08).
- **F03-AC7** Aprovado → `confirmed` em até 5 s com `0001`; recusado → `declined` e a vaga é liberada (R05, R08).
- **F03-AC8** "Meus ingressos" lista só os ingressos do participante logado com evento, rótulo de status e código único (R09).
- **F03-AC9** O ticket grava o preço pago no momento da compra (R03, R12).
- **F03-AC10** Evento cancelado ou rascunho não aceita compra; resposta tardia do gateway nunca altera ticket que não está `pending` (R11).
- **F03-AC11** Visitante deslogado que tenta comprar é levado ao login e nenhum ingresso é criado.

### F04 — partner-api
- **F04-AC1** Sem `X-Api-Key` ou com chave inválida, as 3 rotas respondem `401 {"error":"unauthorized"}` (antes de validar corpo).
- **F04-AC2** `GET /api/partner/events` devolve `[{id,name,startsAt,priceCents,availableSeats}]` só de eventos publicados e não cancelados (R02, R05).
- **F04-AC3** `POST …/purchases` responde `202 {ticketId, code, status:"pending"}` sem esperar o gateway (R06).
- **F04-AC4** Erros em ordem: `422 invalid_request` (campo faltando, e-mail mal formado, cartão ≠ 16 dígitos) → `404 event_not_available` (inexistente/rascunho/cancelado) → `409 sold_out` (R07).
- **F04-AC5** `GET …/tickets/:id` devolve `{ticketId, code, eventId, status, checkedIn}` de qualquer canal; inexistente → `404 ticket_not_found`.
- **F04-AC6** 30 compras simultâneas num evento de lotação 5 dão exatamente 5×`202` e 25×`409`, repetível em eventos novos (R07).

### F05 — checkin
- **F05-AC1** Na gestão do evento, informar o código aplica a primeira regra verdadeira: inexistente/de outro evento → `Ingresso inválido para este evento`; evento cancelado → `Evento cancelado`; não confirmado → `Ingresso não confirmado`; já usado → `Ingresso já utilizado`; senão `Entrada liberada` (R10).
- **F05-AC2** `Entrada liberada` marca o ingresso como check-in (`checkedIn` verdadeiro) e continua `confirmed`.
- **F05-AC3** Check-in só funciona no evento do próprio organizador; POST em evento alheio responde 404 (R13).

### F06 — cancellation
- **F06-AC1** O organizador dono cancela só evento `published`; rascunho e já cancelado são rejeitados; cancelar é irreversível (R11).
- **F06-AC2** Cancelado sai da vitrine e da listagem da API, recusa compras (`404 event_not_available`) e `availableSeats` = 0 (R05, R11).
- **F06-AC3** Em até 10 s, `confirmed` → `refunded` e `pending` → `cancelled`; resposta tardia do gateway não muda nada (R11).
- **F06-AC4** Só o dono cancela: POST de outro organizador responde 404 e o evento segue publicado (R13).

### F07 — dashboard
- **F07-AC1** O painel mostra Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados, conforme as definições de R12.
- **F07-AC2** Confirmados inclui os que já passaram pelo check-in; Check-ins conta só confirmados com check-in (R12).
- **F07-AC3** Receita = soma do preço pago (no momento da compra) dos tickets `confirmed` (R12, R03).
- **F07-AC4** Conta vendas da vitrine e da API; só o dono vê o painel (R12, R13).

### Cross-feature (uma por aresta do grafo)
- **X01 (F02→F01)** Organizador da seed entra por `/login` (F01) e opera `/organizer/events`; participante e visitante recebem bloqueio nessa mesma rota (R13).
- **X02 (F03→F01)** Participante criado por `/register` compra e só ele vê o próprio ticket em "Meus ingressos"; outro participante não vê (R09).
- **X03 (F03→F02)** Evento criado e publicado pelo organizador (F02) aparece na vitrine com `availableSeats` = lotação; antes de publicar não aparece (R02).
- **X04 (F03→F02)** Depois de esgotar na vitrine, aumentar a lotação no F02 reabre a compra; reduzir abaixo das vagas ocupadas (contando `pending`) é rejeitado (R03, R05).
- **X05 (F03→F02)** Mudar o preço no F02 não altera o preço pago de tickets antigos; a próxima compra usa o novo (R03).
- **X06 (F04→F03)** Compra pela API usa o mesmo serviço: ocupa vaga (a vitrine passa a mostrar `Ingressos esgotados` quando enche), é resolvida pelo gateway (0001→`confirmed`, 0004→`declined` em ~30–40 s e libera vaga) (R05–R08).
- **X07 (F04→F02)** Evento em rascunho não aparece na API e a compra responde `404 event_not_available`; publicado aparece com `priceCents` e `availableSeats` corretos (R02).
- **X08 (F05→F02)** Organizador B não consegue fazer check-in em evento de A (404) e a gestão de A de dentro de B não revela dados (R13).
- **X09 (F05→F03)** Check-in aceita ticket da vitrine e da API (`confirmed`); `pending`/`declined` dão `Ingresso não confirmado`; código de outro evento dá `Ingresso inválido para este evento` (R10).
- **X10 (F05→F04)** Após `Entrada liberada`, `GET /api/partner/tickets/:id` mostra `checkedIn:true` e `status:"confirmed"` (R10).
- **X11 (F05→F06)** Depois de cancelar o evento, check-in de qualquer código existente do evento dá `Evento cancelado` (R10, R11).
- **X12 (F06→F02)** Evento cancelado não aceita edição nem republicação pela gestão (R11).
- **X13 (F06→F03)** Cancelamento estorna confirmados e cancela pendentes em ≤ 10 s; passados 45 s (gateway lento responde) os status seguem iguais; vitrine não lista mais o evento (R11).
- **X14 (F06→F04)** Após cancelar: API de parceiros não lista o evento, compra dá `404 event_not_available`, consulta de ticket mostra `refunded`/`cancelled` (R11).
- **X15 (F07→F03)** Compras da vitrine entram no painel; receita usa o preço de cada compra mesmo após mudança de preço (E1: R$ 350,00) (R03, R12).
- **X16 (F07→F04)** Compras da API entram em Confirmados/Pendentes/Vagas do painel (R12).
- **X17 (F07→F05)** Check-in feito aumenta Check-ins em 1 e mantém Confirmados (R12).
- **X18 (F07→F06)** Após cancelar: Confirmados 0, Pendentes 0, Check-ins 0, Vagas 0, Receita R$ 0,00, Estornados = nº de confirmados antes (R11, R12).
- **X19 (F07→F02)** Organizador B não vê painel de evento de A (R12, R13).
- **X20 (F04→F01)** Chave de parceiro vem de configuração/README e a seed/compose a expõem; sem ela `401` (config de F01 lida por F04).

Cobertura das regras: R01 F02-AC1 · R02 F02-AC2,F03-AC1,F04-AC2,X03,X07 · R03 F02-AC3,F02-AC4,X04,X05,X15 · R04 F02-AC5 · R05 F01-AC8,F03-AC2,X04,X06 · R06 F03-AC2,F04-AC3 · R07 F03-AC4,F03-AC5,F04-AC4,F04-AC6 · R08 F03-AC6,F03-AC7 · R09 F03-AC8,X02 · R10 F05-AC1,X09,X10,X11 · R11 F06-AC1..3,F02-AC7,X12–X14,X18 · R12 F07-AC1..4,X15–X19 · R13 F01-AC4,F02-AC6,F05-AC3,F06-AC4,X01,X08,X19.

## 6. Fora de escopo

Deploy e qualquer ambiente além do local; gateway real, e-mail e notificações; app mobile e qualidade visual; cadastro de organizador pelo produto;
mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência de ingresso pelo participante; tempo real (recarregar a página basta);
fuso horário (adotado `-03:00` fixo); recuperação de senha; paginação.

## 7. Processo

Spec → plano → contrato (por feature) → implementação em branch própria → avaliação por agente de contexto vazio → correção → nova avaliação → merge por PR.
Relatórios são imutáveis (um arquivo novo por avaliação). Itens `[main]` dos contratos só são provados após o merge da wave; a Wave 4 reavalia todas as features na `main`.
