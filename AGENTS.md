# AGENTS.md — porta de entrada dos agentes (Catraca)

Produto: venda de ingressos para eventos pequenos. Brief → `docs/PRD.md` (regras R01–R13). Stack: Node 22 + Express 5 + PostgreSQL 16, tudo em Docker.

## Comandos (a partir da raiz; Linux/macOS/WSL; precisa de Docker)
| Ação | Comando |
|------|---------|
| Subir (com seed) | `./scripts/up.sh` → http://localhost:3000 (`WEB_PORT`, `CATRACA_PROJECT` para rodar stacks paralelos) |
| Derrubar | `./scripts/down.sh` (`--purge` apaga o volume do banco) |
| Gates (sintaxe + testes unit/integração, stack efêmera própria) | `./scripts/gates.sh` |
| Receitas curl | `docs/recipes.md` |

Seed: `organizador.a@catraca.test`, `organizador.b@catraca.test`, `participante@catraca.test`, senha `catraca123`; chave de parceiro `catraca-partner-key`. Gateway **sempre simulado** (sem chave real). `GATEWAY_DELAY_SCALE` só para teste (padrão 1 = tempos do brief).

## Regras do projeto (inegociáveis)
1. **Spec antes de código.** Cada feature tem `spec.md`, `plan.md` e `contract.md` em `docs/features/<ID>-<slug>/`. Mudou comportamento → atualize PRD/spec/contrato no mesmo PR.
2. **Quem implementa não avalia.** A avaliação roda em agente de contexto vazio, contra o `contract.md`. Relatório novo a cada avaliação em `docs/features/<ID>/reports/`; **relatórios nunca são editados** depois de commitados. Item reprovado → corrigir → nova avaliação.
3. **Feature não declara "pronta"**: só `project-state.json` com `status: done` + relatório aprovado mais recente.
4. **R05 tem uma só definição**: `src/lib/seats.js`. **R07**: compra roda em transação com `SELECT … FOR UPDATE` na linha do evento (`createPurchase`, F03). Não reimplemente vagas.
5. **Resposta tardia do gateway** nunca altera ticket fora de `pending` (`UPDATE … WHERE status='pending'`).
6. Todo dado do usuário em HTML passa por `esc()`. Toda rota de organizador usa `auth.requireRole('organizer')` + `services.events.loadOwnedEvent` (404 para evento alheio).
7. Express 5: handlers `async` são seguros; `req.body` pode ser `undefined` em rotas JSON.
8. Cada feature mora em `src/features/<slug>/index.js` (`register(app, ctx)`); painéis da gestão via `ctx.panels.add`; serviços via `ctx.services.<nome>` lidos em tempo de requisição. Não edite arquivos de outra feature sem combinar no PRD.
9. Branch por feature (`feat/<ID>-<slug>`), worktree próprio, PR para `main`, merge commit (sem squash). Commits pequenos e frequentes; o primeiro commit da branch é o de docs/plano.
10. Testes: `tests/unit` (puros) e `tests/integration` (HTTP + SQL via `tests/helpers`). Teste de concorrência roda várias vezes, em eventos novos.

## Mapa de artefatos
- PRD: `docs/PRD.md` · Estado: `project-state.json` · Receitas: `docs/recipes.md`
- Features: `docs/features/F01-foundation`, `F02-events`, `F03-purchase`, `F04-partner-api`, `F05-checkin`, `F06-cancellation`, `F07-dashboard` — cada uma com `spec.md`, `plan.md`, `contract.md`, `reports/`
- Código: `src/` (núcleo: `server.js auth.js db/ lib/`; features em `src/features/`) · Testes: `tests/` · Harness: `scripts/`, `docker-compose.yml`, `Dockerfile`

## Formato do relatório de avaliação
Arquivo `reports/<YYYY-MM-DD>-<hhmm>-<sha7>.md` com cabeçalho: data, commit avaliado (SHA completo), ferramenta, modelo, branch; depois uma linha por item do contrato: `ID | PASS/FAIL | evidência`; por fim `Veredito: APROVADO|REPROVADO`.
