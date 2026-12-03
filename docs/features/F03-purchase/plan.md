# F03 — purchase · Plano

1. `lib/gateway.js` (`decide`) + unit tests das faixas.
2. `service.js` `createPurchase` (validação → lock → vagas → insert) + unit/integration.
3. `resolver.js` (loop idempotente) e registro em `register()`.
4. Vitrine `/`, detalhe `/events/:id`, `POST …/purchase`, `/my-tickets`, `lib/status.js`.
5. Teste de rajada (30 simultâneas × 3 rodadas, lotação 5) e de gateway tardio vs. status (`cancelled` não volta).
6. Commit incremental → avaliador independente → correções.

## Progresso
- [ ] 1 gateway · [ ] 2 service · [ ] 3 resolver · [ ] 4 rotas/status · [ ] 5 testes de rajada/tardio · [ ] 6 gates + verificação manual
