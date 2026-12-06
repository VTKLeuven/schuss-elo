# Instructies voor agents

Dit bestand is voor een AI-agent die Schuss moet opzetten of eraan werkt. Lees
het helemaal voor je iets doet.

## Wat dit is

- `app/`, `src/`: de app (Expo SDK 58, React Native, TypeScript, expo-router).
  Draait in Expo Go, als iOS- en Android-app, en als website.
- `server/`: de backend (Node 22, Hono, Postgres via `postgres`, zod). Eigen
  accounts met e-mail en wachtwoord, optioneel "Inloggen met VTK" (OIDC).
- `server/src/contract.ts` is de enige bron van waarheid voor de vormen en
  foutcodes van de API; de app importeert ze via `src/api/contract.ts`.
- De server serveert in productie ook de webversie van de app: API onder
  `/api`, al de rest is de app (`server/src/web.ts`).

## Taak: in productie zetten op een server

Volg `DEPLOY.md`. Kort:

1. Controleer `docker compose version`, `caddy version` en dat `schuss.vtk.be` naar
   deze server wijst (`dig +short schuss.vtk.be` tegenover `curl -s ifconfig.me`).
2. `git clone https://github.com/VTKLeuven/schuss-elo.git /opt/schuss`
   (bestaat de map al: `git -C /opt/schuss pull`).
3. `cd /opt/schuss && VTK_CLIENT_ID=… VTK_CLIENT_SECRET=… ./scripts/deploy.sh`
   (niet-interactief; de waarden krijg je van de gebruiker).
4. Voeg het blok uit `DEPLOY.md` toe aan de Caddyfile, valideer met
   `caddy validate --config /etc/caddy/Caddyfile` en herlaad Caddy.
5. Controleer `curl -s https://schuss.vtk.be/api/health` en
   `curl -s https://schuss.vtk.be/api/auth/config` (verwacht `"vtk":true`).
6. Zet de nachtelijke back-up uit `DEPLOY.md` in cron.

Regels:
- Zet geheimen (`.env`, client secret) nooit in git, logs of een commit.
- Verander een bestaande Caddyfile enkel door het blok toe te voegen; laat andere sites ongemoeid.
- Draai `seed:demo` nooit op productie; het script weigert ook alles behalve een lokale databank.
- Stop en meld het als een stap faalt, met de foutmelding; gok niet verder.

## Taak: lokaal ontwikkelen

```sh
./scripts/setup.sh          # installeert alles, databank, migraties, demospelers, tests
cd server && npm run dev    # API op :4000
npx expo start              # app (Expo Go of --web)
```

Controleren na een wijziging:

```sh
npx tsc --noEmit                                # app
npm --prefix server run type-check              # server
DATABASE_URL=postgres://…/wegwerp npm --prefix server test   # API-tests tegen een wegwerpdatabank
```

## Conventies

- Alle tekst in de app en de code-commentaar is Nederlands (Vlaams).
- Een nieuwe databankwijziging is een nieuw bestand `server/migrations/NNN_naam.sql`; pas oude nooit aan.
- Een nieuw endpoint: type in `contract.ts`, logica in `service.ts`, route in `app.ts`, test in `test/api.test.ts`.
- Commits en PR's vermelden geen AI-assistent als auteur.
