#!/usr/bin/env bash
# Sobe tudo (db + app), com a seed carregada no boot. Nenhum outro passo.
# Variáveis opcionais: WEB_PORT (3000), CATRACA_PROJECT (catraca), GATEWAY_DELAY_SCALE (1 = tempos do brief).
set -euo pipefail
cd "$(dirname "$0")/.."
export WEB_PORT="${WEB_PORT:-3000}"
docker compose up -d --build --wait
echo "Catraca no ar: http://localhost:${WEB_PORT}  (API de parceiros no mesmo endereço)"
