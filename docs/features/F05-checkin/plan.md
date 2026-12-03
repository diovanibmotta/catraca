# F05 — checkin · Plano

1. `messages.js` + `decide` pura (precedência R10) + testes unit.
2. `run(eventId, code)` com efeito atômico (UPDATE guardado).
3. Painel + `POST …/checkin` com `loadOwnedEvent`.
4. Integração: 5 mensagens, outro evento, duplo check-in simultâneo, 404 para organizador alheio.
5. Commit incremental → avaliador independente → correções.
