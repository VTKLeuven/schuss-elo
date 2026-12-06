# Schuss op een server zetten

Het resultaat: **https://schuss.vtk.be** serveert de webversie van de app (werkt
op elke telefoon, ook zonder App Store of Google Play) en de API onder `/api`,
die de iOS- en Android-app ook gebruiken.

```
internet ──https──▶ Caddy ──http──▶ 127.0.0.1:4000  (container "app": API + webversie)
                                         │
                                         └──▶ container "db" (Postgres 16, volume schuss-db)
```

## Wat je nodig hebt

- Een Linux-server met Docker Engine en de compose-plugin (`docker compose version` werkt).
- Caddy op die server, al in gebruik of nieuw.
- Een DNS-record (A en/of AAAA) van `schuss.vtk.be` naar de server.
- Voor "Inloggen met VTK": een applicatie op vtk.be van het type **Server-app (met
  secret)**, met als redirect-URI exact `https://schuss.vtk.be/api/auth/vtk/callback`
  en de scopes `openid profile email`.

## 1. Code ophalen en starten

```sh
git clone https://github.com/VTKLeuven/schuss-elo.git /opt/schuss
cd /opt/schuss
VTK_CLIENT_ID=... VTK_CLIENT_SECRET=... ./scripts/deploy.sh
```

`deploy.sh` maakt `.env` aan (met een willekeurig databankwachtwoord), bouwt de
image, start Postgres en de server, en wacht tot `/api/health` antwoordt. De
server luistert enkel op `127.0.0.1:4000`.

## 2. Caddy

Voeg toe aan de Caddyfile (meestal `/etc/caddy/Caddyfile`):

```caddy
schuss.vtk.be {
	encode zstd gzip
	reverse_proxy 127.0.0.1:4000
}
```

en herlaad: `sudo systemctl reload caddy` (of `caddy reload --config /etc/caddy/Caddyfile`).
Caddy haalt zelf een certificaat op.

Draait Caddy zelf in Docker? Dan kan het `127.0.0.1` van de host niet bereiken.
Zet in `.env` `SCHUSS_BIND=172.17.0.1` (het adres van de Docker-bridge op de
host) en gebruik `reverse_proxy 172.17.0.1:4000`, of hang de container `app` aan
het netwerk van Caddy en gebruik `reverse_proxy schuss-app-1:4000`.

## 3. Controleren

```sh
curl https://schuss.vtk.be/api/health        # {"ok":true}
curl https://schuss.vtk.be/api/auth/config   # {"password":true,"vtk":true}
```

Open https://schuss.vtk.be op een telefoon: het welkomscherm met "Account maken"
en "Inloggen met VTK". Via Delen → "Zet op beginscherm" opent ze voortaan als app.

## Bijwerken

```sh
cd /opt/schuss && git pull && ./scripts/deploy.sh
```

De migraties lopen vanzelf bij het opstarten; de databank blijft bewaard in het
volume `schuss-db`.

## Back-up

```sh
docker compose exec -T db pg_dump -U schuss schuss | gzip > schuss-$(date +%F).sql.gz
```

Bijvoorbeeld elke nacht via cron:

```cron
15 4 * * * cd /opt/schuss && docker compose exec -T db pg_dump -U schuss schuss | gzip > /var/backups/schuss-$(date +\%F).sql.gz
```

Terugzetten: `gunzip -c bestand.sql.gz | docker compose exec -T db psql -U schuss schuss`.

## Logs en problemen

```sh
docker compose ps
docker compose logs -f app
```

- `vtk:false` in `/api/auth/config`: `VTK_CLIENT_ID` of `VTK_CLIENT_SECRET` ontbreekt in `.env`. Na aanpassen: `docker compose up -d`.
- VTK-login geeft "redirect_uri mismatch": de redirect-URI op vtk.be moet exact `https://schuss.vtk.be/api/auth/vtk/callback` zijn, en `PUBLIC_URL` in `.env` exact `https://schuss.vtk.be`.
- 502 van Caddy: de container draait niet of luistert op een ander adres; zie `docker compose ps` en `SCHUSS_BIND`.
