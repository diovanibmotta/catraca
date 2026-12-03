# F03 — purchase · Plano

1. `lib/gateway.js` (`decide`) + unit tests das faixas.
2. `service.js` `createPurchase` (validação → lock → vagas → insert) + unit/integration.
3. `resolver.js` (loop idempotente) e registro em `register()`.
4. Vitrine `/`, detalhe `/events/:id`, `POST …/purchase`, `/my-tickets`, `lib/status.js`.
5. Teste de rajada (30 simultâneas × 3 rodadas, lotação 5) e de gateway tardio vs. status (`cancelled` não volta).
6. Commit incremental → avaliador independente → correções.

## Progresso
- [x] 1 gateway · [x] 2 service · [x] 3 resolver · [x] 4 rotas/status · [x] 5 testes · [x] 6 gates + verificação manual (escala 1: 0001 confirma <5s, 0004 pendente aos 22s e recusado aos 46s)
