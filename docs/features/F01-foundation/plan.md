# F01 — foundation · Plano

1. Repositório: `.gitignore`, `.gitattributes` (LF), `package.json` (`express`, `pg`), `Dockerfile`, `docker-compose.yml`.
2. Núcleo: `config`, `db` (pool, `tx`, migração), `schema.sql`, `lib/*` (ids, money, time, seats).
3. Auth: sessões, `/register /login /logout`, guards, layout com navegação.
4. Extensão: autoload de features, `panels`, `services`, `/health`, tratamento de erro.
5. Seed idempotente (2 organizadores + 1 participante).
6. Scripts `up/down/gates`; testes unit (seats, money, time, ids) e integração (health, auth, guards, seed idempotente).
7. `AGENTS.md`, `CLAUDE.md`, `README` inicial, `project-state.json`.
8. Avaliação independente → correções → relatório aprovado.
