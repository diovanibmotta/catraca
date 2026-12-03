#!/usr/bin/env bash
# Derruba tudo que up.sh/gates.sh iniciaram para o projeto atual. Dados do banco ficam no volume;
# use --purge para apagar também o volume.
set -euo pipefail
cd "$(dirname "$0")/.."
if [ "${1:-}" = "--purge" ]; then
  docker compose --profile test down --remove-orphans -v
else
  docker compose --profile test down --remove-orphans
fi
echo "Catraca derrubada."
