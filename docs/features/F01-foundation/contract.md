# F01 — foundation · Contrato

## Pré-requisitos
Linux/macOS/WSL com Docker, Git, Node LTS. Clone limpo. Escolha porta livre: `export WEB_PORT=3101 CATRACA_PROJECT=eval-f01`; `WEB=http://localhost:$WEB_PORT`.
Receitas curl em `docs/recipes.md`.

## Itens
| ID | Verificação | Esperado | Mapeia |
|----|-------------|----------|--------|
| F01-C01 | `./scripts/up.sh` num clone limpo; `curl -s -o /dev/null -w "%{http_code}" $WEB/health` | up termina com exit 0; `200` | F01-AC1 |
| F01-C02 | Login (`/login`) com cada uma das 3 contas da seed → `303` e cookie `sid`; senha errada → `401`/`422` sem cookie | 3 logins OK, erro rejeitado | F01-AC2, X01 |
| F01-C03 | `./scripts/down.sh && ./scripts/up.sh`; repetir login das 3 contas; `docker compose -p $CATRACA_PROJECT logs app \| grep -i error` | sobe sem erro, logins OK, sem duplicar usuários (`SELECT count(*) FROM users` = 3 + cadastrados) | F01-AC2 |
| F01-C04 | `POST /register` com dados novos → `303`; mesmo e-mail de novo → `409`/`422`; `SELECT password_hash FROM users` não contém a senha em texto | cadastro ok, duplicado rejeitado, hash | F01-AC3 |
| F01-C05 | `/login` + `POST /logout` → cookie não dá mais acesso (`GET /organizer` volta a redirecionar para `/login`) | sessão encerrada | F01-AC3 |
| F01-C06 | Visitante: `GET /organizer` e `GET /organizer/qualquer-coisa` → `302` para `/login`; participante logado: `403`; organizador logado: `200` em `/organizer`; corpo sem dados de evento | bloqueado | F01-AC4, X01 |
| F01-C07 | `node --test "tests/unit/*.test.js"` e o teste de integração de `AVAILABLE_SQL` (tickets inseridos via SQL com `gateway_outcome` e `gateway_due_at`) cobrem `availableSeats` (capacidade 5, 2 pending + 1 confirmed → 2; evento cancelado → 0; declined/cancelled/refunded não ocupam) | passa | F01-AC8 |
| F01-C08 | `./scripts/down.sh`; `curl -s -m 3 $WEB/health` falha; `docker ps --filter name=$CATRACA_PROJECT -q` vazio | nada de pé | F01-AC5 |
| F01-C09 | `./scripts/gates.sh` | exit 0; saída mostra testes unit e de integração executados (>0) | F01-AC6 |
| F01-C10 | `docker compose config` e `grep -ri "stripe\|api_key\|secret" docker-compose.yml src/config.js` | nenhuma variável de gateway real; `GATEWAY_*` só `GATEWAY_DELAY_SCALE`; produto sobe sem `.env` | F01-AC7 |
| F01-C11 | `AGENTS.md` contém subir/derrubar/gates e mapa; `CLAUDE.md` aponta para `AGENTS.md` | presente | F01-AC9 |
| F01-C12 | Duas subidas simultâneas com `CATRACA_PROJECT`/`WEB_PORT` diferentes não colidem | ambas `200` | F01-AC1 (harness paralelo) |
| F01-C13 | `lib/seats` é a única definição de vagas: `grep -rn "pending.*confirmed" src` fora de `lib/seats.js` não tem lógica duplicada de R05 | sem duplicação | F01-AC8, X06 |
