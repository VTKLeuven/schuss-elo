# Schuss

Een app om je potjes schuss (schietmat) in te geven, ze te laten bevestigen door
de andere spelers en een Elo per speler bij te houden, met een ranglijst voor
iedereen, per kring, en tussen kringen. Met "Wie begint?" (zoals Chwazi) om te
loten wie mag beginnen of om teams te maken.

- `app/`, `src/`: de app (Expo, TypeScript, draait in Expo Go).
- `server/`: de backend (Node, Hono, Postgres), met eigen accounts en optioneel
  "Inloggen met VTK".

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

### Server

Nodig: Node 22 of nieuwer en Postgres 14 of nieuwer.

```sh
cd server
npm install
cp .env.example .env    # vul DATABASE_URL in
npm run dev             # voert de migraties uit en luistert op poort 4000
npm run seed:demo       # optioneel: 12 demospelers, wachtwoord "schussdemo"
npm test                # Elo-tests; met DATABASE_URL naar een wegwerpdatabase ook de API-tests
```

### App

```sh
npm install
npx expo start
```

Scan de QR-code met Expo Go. Tijdens het ontwikkelen gebruikt de app de server
op dezelfde computer als Metro, op poort 4000. Een ander adres zet je met
`EXPO_PUBLIC_API_URL`, of in de app zelf via "Server" onderaan het welkomscherm.

## Inloggen met VTK

Optioneel. De server is daarbij een gewone OIDC-client van vtk.be.

1. Registreer op vtk.be een OAuth-client met als redirect-URI
   `<PUBLIC_URL>/auth/vtk/callback`.
2. Vul in `server/.env` `PUBLIC_URL`, `VTK_CLIENT_ID` en `VTK_CLIENT_SECRET` in.

Zonder die variabelen toont de app de knop niet. Een VTK-login wordt nooit
automatisch gekoppeld aan een bestaand account met hetzelfde e-mailadres.

## Beperkingen

- Er is geen e-mailverificatie en geen wachtwoordherstel: de server verstuurt
  geen mail.
- Iedereen kan een account maken, dus nepaccounts zijn mogelijk. De bevestiging
  door drie van de vier spelers maakt Elo boeren moeilijk, maar niet onmogelijk.
- Expo Go ondersteunt geen pushberichten. De app ververst daarom elke 8 seconden
  en telkens wanneer je ze opnieuw opent.
