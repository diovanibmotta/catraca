#!/usr/bin/env bash
# Gates do projeto: checagem de sintaxe + testes automatizados (unit + integração) contra uma stack
# efêmera e isolada (projeto e porta próprios, gateway acelerado só aqui). Sai com exit != 0 se algo falhar.
set -euo pipefail
cd "$(dirname "$0")/.."
# Clone limpo precisa rodar ./scripts/*.sh direto: o bit de execução tem que estar versionado.
if git ls-files -s scripts | grep -v '^100755'; then echo "script sem permissão de execução no git" >&2; exit 1; fi
export CATRACA_PROJECT="catraca-gates-$$"
export WEB_PORT="$((3200 + RANDOM % 700))"
export GATEWAY_DELAY_SCALE="${GATEWAY_DELAY_SCALE:-0.1}"
cleanup() { docker compose --profile test down --remove-orphans -v >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker compose up -d --build --wait
docker compose --profile test run --rm tests
echo "GATES OK"
