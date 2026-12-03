# F06 — cancellation · Plano

1. `cancelEvent` transacional (lock → guarda de status → evento → tickets em um UPDATE com CASE).
2. Rota `POST …/cancel` com `loadOwnedEvent`; painel com botão e aviso.
3. Integração: estorno/cancelamento, gateway tardio, 409 em rascunho/duplicado, 404 para B, corrida compra×cancelamento.
4. Commit incremental → avaliador independente → correções.

## Progresso
- [x] 1. `cancelEvent` transacional
- [x] 2. Rota + painel
- [ ] 3. Testes de integração (`tests/integration/cancel.test.js`)
- [ ] 4. Gates verdes e verificação manual (E3)
