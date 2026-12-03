# F02 — events · Plano

1. [~] `validate.js`: parse/validação de formulário (R01) + testes unit.
2. `repo.js`: queries (list por dono, getOwned, create, update com lock, publish).
3. Rotas lista/novo/gestão; `loadOwnedEvent` com 404 uniforme (R13).
4. Edição com regras R03 e bloqueio de cancelado; publicação.
5. Página de gestão com `panels.render` e `services.events`.
6. Testes de integração (isolamento A×B, 422 de data passada, R03 com tickets inseridos via SQL).
7. Commit incremental → avaliador independente → correções.
