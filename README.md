# Catraca — MVP de venda de ingressos (construído em modo agente)

Vitrine de eventos pequenos (shows, workshops, meetups), compra com gateway simulado, check-in, cancelamento, painel do organizador e API de parceiros.
Todas as features foram implementadas por agentes e avaliadas por agentes de contexto separado, contra contratos escritos antes do código.

## Como rodar

Pré-requisitos: Linux, macOS ou WSL com **Docker** (Compose v2), **Git** e Node.js LTS (o Node só é usado dentro dos containers).

```bash
./scripts/up.sh       # sobe db + app, aplica schema e seed (sem outro passo)
./scripts/down.sh     # derruba tudo que a subida iniciou (--purge apaga também o volume do banco)
./scripts/gates.sh    # sintaxe + testes unit/integração numa stack efêmera própria; exit 0 = passou
```

Variáveis opcionais: `WEB_PORT` (3000), `CATRACA_PROJECT` (nome do projeto compose; permite stacks paralelos), `GATEWAY_DELAY_SCALE` (padrão `1` = tempos do brief; só `gates.sh` usa 0.1).

## Endereços

- Produto (`$WEB`): http://localhost:3000
- API de parceiros (`$API`): http://localhost:3000 (mesma origem, rotas `/api/partner/*`)

## Credenciais (seed)

| Papel | E-mail | Senha |
|-------|--------|-------|
| Organizador A | `organizador.a@catraca.test` | `catraca123` |
| Organizador B | `organizador.b@catraca.test` | `catraca123` |
| Participante | `participante@catraca.test` | `catraca123` |
| Parceiro (`$KEY`) | header `X-Api-Key: catraca-partner-key` | — |

A seed é idempotente (roda a cada subida). Nenhuma chave de pagamento existe: o gateway é sempre simulado (final `0001` aprova em 2–5 s, `0002` recusa em 2–5 s, `0003` aprova em 30–40 s, `0004` recusa em 30–40 s, outros recusam em 2–5 s).

## Mapa dos artefatos

| Artefato | Onde |
|----------|------|
| PRD (features, provê/consome, grafo, waves, critérios incl. cross-feature, fora de escopo) | [`docs/PRD.md`](docs/PRD.md) |
| Spec · plano · contrato · relatórios por feature | `docs/features/<ID>-<slug>/{spec,plan,contract}.md` e `reports/` — [F01 foundation](docs/features/F01-foundation), [F02 events](docs/features/F02-events), [F03 purchase](docs/features/F03-purchase), [F04 partner-api](docs/features/F04-partner-api), [F05 checkin](docs/features/F05-checkin), [F06 cancellation](docs/features/F06-cancellation), [F07 dashboard](docs/features/F07-dashboard) |
| Estado do projeto | [`project-state.json`](project-state.json) |
| Porta de entrada dos agentes | [`AGENTS.md`](AGENTS.md) (`CLAUDE.md` aponta para ele) |
| Receitas curl | [`docs/recipes.md`](docs/recipes.md) |
| Harness | `scripts/up.sh`, `scripts/down.sh`, `scripts/gates.sh`, `docker-compose.yml`, `Dockerfile` |

### PRs da wave paralela

- Wave 2 (F02 ∥ F03): [#2 F02 events](https://github.com/diovanibmotta/catraca/pull/2), [#1 F03 purchase](https://github.com/diovanibmotta/catraca/pull/1)
- Wave 3 (F04 ∥ F05 ∥ F06 ∥ F07): [#6 F04 partner API](https://github.com/diovanibmotta/catraca/pull/6), [#5 F05 check-in](https://github.com/diovanibmotta/catraca/pull/5), [#4 F06 cancellation](https://github.com/diovanibmotta/catraca/pull/4), [#3 F07 dashboard](https://github.com/diovanibmotta/catraca/pull/3)

Cada PR tem branch/worktree próprio, criado ao mesmo tempo a partir da mesma `main`; o primeiro commit de cada PR é anterior ao último commit dos outros (confira em "Commits" de cada PR). Merge com merge commit.

## Decisões

- **Stack**: Node 22 + Express 5 + PostgreSQL 16 em Docker Compose, HTML renderizado no servidor. Poucas dependências (`express`, `pg`), testes só com `node:test`. Um processo serve vitrine, área do organizador e API; Node só roda em container, conforme a restrição do avaliador. Features se registram sozinhas (`src/features/*/index.js`, `ctx.panels`, `ctx.services`), o que evitou conflitos de merge nas waves paralelas.
- **R07 (lotação sob concorrência)**: toda compra roda em uma transação que faz `SELECT … FOR UPDATE` na linha do evento, conta as vagas ocupadas (`pending`+`confirmed`, definição única em `src/lib/seats.js`) e só então insere. Compras do mesmo evento são serializadas pelo lock; edição de lotação e cancelamento usam o mesmo lock. Provas: testes de rajada (30 compras simultâneas, lotação 5, várias rodadas, eventos novos) na vitrine e na API, e o fluxo do avaliador repetido vezes.
- **Gateway assíncrono**: a compra grava `gateway_outcome` e `gateway_due_at` (conforme o final do cartão e a faixa de atraso) e responde `pending` na hora. Um resolvedor de 250 ms atualiza `UPDATE … SET status = … WHERE status='pending' AND gateway_due_at <= now()`. O estado fica no banco (sobrevive a restart). Como o cancelamento tira os `pending` na mesma transação e o resolvedor só toca `pending`, uma resposta tardia do gateway nunca muda ticket `cancelled` ou `refunded`.
- **Avaliação isolada**: o implementador de cada feature nunca avalia. Para cada feature, um subagente novo de contexto vazio recebeu só o repositório e o contrato, subiu uma stack própria, executou cada item e escreveu um relatório novo (data, commit, ferramenta, modelo, veredito por item com evidência) que nunca é editado depois. Itens `[main]` dos contratos, que dependem de outras features, foram reavaliados na `main` depois do merge das waves, e o fluxo completo do avaliador foi rodado a partir de um clone limpo. Ferramenta: Claude Code; modelo: `claude-sonnet-5-5`.
