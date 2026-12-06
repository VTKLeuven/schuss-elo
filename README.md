# Schuss

Een app om je potjes van het caféspel schuss in te geven, ze te laten bevestigen door
de andere spelers en een Elo per speler bij te houden, met een ranglijst voor
iedereen, per kring, en tussen kringen. Met "Wie begint?" (zoals Chwazi) om te
loten wie mag beginnen of om teams te maken.

- `app/`, `src/`: de app (Expo, TypeScript). Draait in Expo Go, als iOS- en
  Android-app en als website.
- `server/`: de backend (Node, Hono, Postgres), met eigen accounts en optioneel
  "Inloggen met VTK". Serveert in productie ook de webversie: de API staat onder
  `/api`, al de rest is de app.

| Wat | Waar |
|---|---|
| Op een server zetten (Docker + Caddy) | [DEPLOY.md](DEPLOY.md) |
| Indienen bij Apple, met alle teksten | [docs/app-store.md](docs/app-store.md) |
| Indienen bij Google Play, met alle teksten | [docs/play-store.md](docs/play-store.md) |
| Instructies voor een AI-agent | [AGENTS.md](AGENTS.md) |
| Alles lokaal klaarzetten | `./scripts/setup.sh` |

## Hoe het werkt

- Een potje is twee tegen twee. Wie het ingeeft, speelt zelf mee en telt als
  eerste bevestiging.
- Bij drie keer "klopt" is het potje bevestigd en wordt de Elo toegepast. Bij
  twee keer "klopt niet" vervalt het. Na 7 dagen zonder genoeg reacties verloopt
  het.
- Geeft een andere speler binnen 30 minuten hetzelfde potje in (dezelfde vier
  spelers en dezelfde winnaars), dan telt dat als een bevestiging en ontstaat
  er geen tweede potje.
- De Elo is een team-Elo: de rating van een team is het gemiddelde van zijn twee
  spelers, en elke speler schuift op volgens zijn eigen K-factor (40 voor nieuwe
  spelers, daarna 28 en 20). Iedereen begint op 1000.

## Lokaal draaien

```sh
./scripts/setup.sh       # pakketten, databank (Docker), migraties, demospelers, tests
cd server && npm run dev # API op http://localhost:4000
npx expo start           # scan de QR-code met Expo Go, of druk w voor de browser
```

Demospelers: `demo1@schuss.local` tot `demo12@schuss.local`, wachtwoord `schussdemo`.

Tijdens het ontwikkelen gebruikt de app de server op dezelfde computer als
Metro, op poort 4000. In een gepubliceerde versie is dat `https://schuss.vtk.be`;
op het web het adres van de pagina zelf. Een ander adres zet je met
`EXPO_PUBLIC_API_URL`, of in de app via "Server" onderaan het welkomscherm.

## Inloggen met VTK

Optioneel. De server is daarbij een gewone OIDC-client van vtk.be.

1. Registreer op vtk.be een applicatie van het type "Server-app (met secret)",
   met als redirect-URI `<PUBLIC_URL>/api/auth/vtk/callback`
   (in productie `https://schuss.vtk.be/api/auth/vtk/callback`).
2. Vul `PUBLIC_URL`, `VTK_CLIENT_ID` en `VTK_CLIENT_SECRET` in (`.env` voor
   Docker, `server/.env` lokaal).

Zonder die variabelen toont de app de knop niet. Een VTK-login wordt nooit
automatisch gekoppeld aan een bestaand account met hetzelfde e-mailadres.

## Tegen valsspelen

- Drie van de vier spelers moeten bevestigen.
- Hoogstens 15 potjes per speler per kalenderdag (open of bevestigd). Dit telt
  per speler, niet per indiener, zodat vier accounts die om beurt ingeven er
  niet omheen kunnen.
- Hoogstens 10 open potjes per indiener.

## Muntjes en matten

Per bevestigd potje: +10 muntjes bij winst, +2 bij verlies. In de shop koop je
er een andere mat mee, of de mat van je eigen kring met haar schild in het
midden. De gekozen mat ligt onder het scherm "Potje ingeven" en staat op je
profiel.

## Beperkingen

- Er is geen e-mailverificatie en geen wachtwoordherstel: de server verstuurt
  geen mail.
- Iedereen kan een account maken, dus nepaccounts zijn mogelijk. De bevestiging
  door drie van de vier spelers maakt Elo boeren moeilijk, maar niet onmogelijk.
- Expo Go ondersteunt geen pushberichten. De app ververst daarom elke 8 seconden
  en telkens wanneer je ze opnieuw opent.
