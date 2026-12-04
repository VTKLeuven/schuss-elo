#!/usr/bin/env bash
# Schuss op een server zetten of bijwerken, met Docker.
#
#   ./scripts/deploy.sh
#
# Doet, in volgorde:
#   1. controleert of docker en docker compose er zijn;
#   2. maakt .env aan als die nog niet bestaat (met een willekeurig databankwachtwoord)
#      en vraagt de VTK-gegevens als ze niet in de omgeving staan;
#   3. bouwt en start de containers;
#   4. wacht tot de server gezond is.
#
# Opnieuw draaien na `git pull` werkt de site bij; de databank blijft.
# Niet-interactief: zet VTK_CLIENT_ID en VTK_CLIENT_SECRET (en eventueel
# PUBLIC_URL) in de omgeving voor je het script start.
set -euo pipefail
cd "$(dirname "$0")/.."

say() { printf '\033[1;33m▸\033[0m %s\n' "$*"; }
die() { printf '\033[1;31m✗\033[0m %s\n' "$*" >&2; exit 1; }

command -v docker >/dev/null || die "Docker ontbreekt. Installeer het eerst: https://docs.docker.com/engine/install/"
docker compose version >/dev/null 2>&1 || die "De compose-plugin van Docker ontbreekt (docker compose)."

if [[ ! -f .env ]]; then
  say ".env aanmaken"
  password=$(openssl rand -hex 24 2>/dev/null || head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
  public_url=${PUBLIC_URL:-https://schuss.vtk.be}
  client_id=${VTK_CLIENT_ID:-}
  client_secret=${VTK_CLIENT_SECRET:-}
  if [[ -z "$client_id" && -t 0 ]]; then
    read -r -p "VTK client_id (leeg laten = geen 'Inloggen met VTK'): " client_id
    if [[ -n "$client_id" ]]; then read -r -s -p "VTK client_secret: " client_secret; echo; fi
  fi
  umask 077
  cat > .env <<ENV
POSTGRES_PASSWORD=$password
PUBLIC_URL=$public_url
VTK_ISSUER=${VTK_ISSUER:-https://vtk.be/api/auth/better}
VTK_CLIENT_ID=$client_id
VTK_CLIENT_SECRET=$client_secret
CONTACT_EMAIL=${CONTACT_EMAIL:-it@vtk.be}
SCHUSS_BIND=${SCHUSS_BIND:-127.0.0.1}
SCHUSS_PORT=${SCHUSS_PORT:-4000}
ENV
  say ".env geschreven (alleen leesbaar voor jou)"
else
  say ".env bestaat al, die blijf ik gebruiken"
fi

say "Bouwen en starten (de eerste keer duurt dit een paar minuten)"
docker compose up -d --build

port=$(grep -E '^SCHUSS_PORT=' .env | cut -d= -f2); port=${port:-4000}
say "Wachten tot de server antwoordt op poort $port"
for _ in $(seq 1 60); do
  if curl -fsS "http://127.0.0.1:$port/api/health" >/dev/null 2>&1; then
    say "De server draait."
    curl -fsS "http://127.0.0.1:$port/api/auth/config"; echo
    echo
    echo "Volgende stap: laat Caddy schuss.vtk.be doorsturen naar 127.0.0.1:$port (zie DEPLOY.md)."
    exit 0
  fi
  sleep 2
done
docker compose logs --tail 80 app
die "De server antwoordde niet binnen 2 minuten. Zie de logs hierboven."
