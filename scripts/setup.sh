#!/usr/bin/env bash
# Schuss lokaal klaarzetten om aan te werken.
#
#   ./scripts/setup.sh            # alles installeren, databank klaarzetten, demospelers
#   ./scripts/setup.sh --no-demo  # zonder demospelers
#
# Een databank: gebruikt DATABASE_URL uit server/.env als die er al is; anders
# start het een Postgres in Docker (container schuss-dev-db, poort 5433).
# Daarna: `cd server && npm run dev` en in een tweede terminal `npx expo start`.
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf '\033[1;33m▸\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m✗\033[0m %s\n' "$*" >&2; exit 1; }

demo=1
[[ "${1:-}" == "--no-demo" ]] && demo=0

command -v node >/dev/null || die "Node ontbreekt. Installeer Node 22 of nieuwer."
major=$(node -p 'process.versions.node.split(".")[0]')
(( major >= 22 )) || die "Node $major is te oud: Node 22 of nieuwer nodig."

say "App-pakketten installeren"
npm install --no-audit --no-fund
say "Server-pakketten installeren"
npm --prefix server install --no-audit --no-fund

if [[ ! -f server/.env ]]; then
  if [[ -z "${DATABASE_URL:-}" ]]; then
    command -v docker >/dev/null || die "Geen DATABASE_URL en geen Docker. Zet DATABASE_URL naar een Postgres, of installeer Docker."
    if ! docker ps -a --format '{{.Names}}' | grep -qx schuss-dev-db; then
      say "Postgres starten in Docker (schuss-dev-db, poort 5433)"
      docker run -d --name schuss-dev-db -e POSTGRES_USER=schuss -e POSTGRES_PASSWORD=schuss -e POSTGRES_DB=schuss \
        -p 127.0.0.1:5433:5432 postgres:16-alpine >/dev/null
    else
      docker start schuss-dev-db >/dev/null
    fi
    DATABASE_URL=postgres://schuss:schuss@localhost:5433/schuss
    for _ in $(seq 1 30); do docker exec schuss-dev-db pg_isready -U schuss >/dev/null 2>&1 && break; sleep 1; done
  fi
  say "server/.env aanmaken"
  cp server/.env.example server/.env
  sed -i.bak "s#^DATABASE_URL=.*#DATABASE_URL=$DATABASE_URL#" server/.env && rm server/.env.bak
fi

say "Migraties"
npm --prefix server run migrate
if (( demo )); then
  say "Demospelers (demo1@schuss.local tot demo12@schuss.local, wachtwoord schussdemo)"
  npm --prefix server run seed:demo
fi
say "Tests"
npm --prefix server test
npx tsc --noEmit

cat <<MSG

Klaar. Starten:
  1. cd server && npm run dev        # API op http://localhost:4000
  2. npx expo start                  # scan de QR-code met Expo Go
     npx expo start --web            # of in de browser
MSG
