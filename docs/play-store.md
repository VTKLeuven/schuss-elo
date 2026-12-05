# Schuss indienen bij Google Play

Van nul tot live in de Play Store via het **VTK IT organisatie-account**. Elke
stap zegt waar je klikt en wat je invult. Teksten om te plakken staan in een
codeblok.

Wat al klaar is in de repo:
- `app.json`: naam (`SchussElo` op het beginscherm), package-ID `be.vtk.schuss`, adaptief icoon, opstartscherm, deep link `schuss://`.
- `eas.json`: build `production` (`.aab` Android App Bundle, `versionCode` gaat vanzelf omhoog, app praat met `https://schuss.vtk.be`), `preview` (`.apk` om snel te testen) en `submit.production.android`.
- Account verwijderen in de app (*Jij → Account verwijderen*) én op het web.
- Privacybeleid, hulppagina en account-verwijderpagina: `https://schuss.vtk.be/privacy`, `/support` en `/account-verwijderen` (geserveerd door de server).
- Play Store-icoon (`512 × 512`): `docs/play-store/icon-512.png`.
- Feature graphic (`1024 × 500`, 24-bit PNG zonder transparantie): `docs/play-store/feature-graphic.png`.

**Voor je begint:**
1. Deploy de laatste versie van de server op `https://schuss.vtk.be` (`git pull && ./scripts/deploy.sh`, zie `DEPLOY.md`), zodat ook `https://schuss.vtk.be/account-verwijderen` online staat. De reviewer test de echte app tegen die server.
2. **Ander Google-account dan Expo?** Geen probleem. Het Google Play Console-account (VTK IT) en het EAS/Expo-account (`vtk-it`) staan volledig los van elkaar. Je bouwt gewoon verder op `vtk-it` en uploadt de `.aab` naar het VTK IT Play Console-account.
3. **Organisatie-account:** Omdat dit een geverifieerd Google Play organisatie-account is, geldt Google's verplichte gesloten test van 14 dagen met 12 testers **niet** — je kan meteen naar productie (of eerst kort intern testen).

---

## 1. Google Play Console-account (VTK IT)

1. Log in op https://play.google.com/console met het **VTK IT Google-account**.
2. Nog geen ontwikkelaarsaccount? Registreer als **Organization** (éénmalig $25, met D-U-N-S-nummer van VTK vzw). Wacht tot de organisatieverificatie afgerond is.
3. Nodig indien nodig andere IT-leden uit onder **Users and permissions**.

## 2. De app aanmaken in Play Console

https://play.google.com/console → **All apps** → **Create app**.

| Veld | Invullen |
|---|---|
| App name | `Schuss` (bezet? `Schuss Elo`) |
| Default language | Dutch (`nl-NL`) |
| App or game | App |
| Free or paid | Free |
| Declarations | Vink *Developer Program Policies* en *US export laws* aan |

Klik **Create app**.

> **Let op:** De package-ID `be.vtk.schuss` (uit `app.json`) wordt gekoppeld aan dit Play Console-account zodra je de eerste `.aab` uploadt, en kan daarna niet meer gewijzigd worden.

## 3. Bouwen met EAS (`.aab`)

Op je Mac, in de repo:

```sh
npm install
npx eas-cli login              # als it@vtk.be / vtk-it, de eigenaar van het EAS-project
npx eas-cli build --platform android --profile production
```

De eerste keer vraagt EAS of het een nieuwe **Android Keystore** (upload key) mag aanmaken — antwoord **Yes**. EAS bewaart die veilig, en Google Play regelt zelf *Play App Signing*. De build duurt 10–15 minuten in de cloud en levert een downloadlink voor het `.aab`-bestand op.

Wil je de app eerst snel op een eigen Android-telefoon of emulator testen zonder Play Console? Bouw dan een gewone `.apk`:

```sh
npx eas-cli build --platform android --profile preview
```

Download de `.aab` van de production-build; die heb je nodig voor de eerste manuele upload in stap 6.

## 4. App-inhoud invullen (App content)

Ga in Play Console in het linkermenu naar **Monitor and improve → Policy and programs → App content** en werk de lijst af:

### Privacy policy

```
https://schuss.vtk.be/privacy
```

### App access

Kies **All or some functionality in my app is restricted** → **Add instructions**:

| Veld | Invullen |
|---|---|
| Name | `Demo account` |
| Username / email | `demo@schuss.vtk.be` |
| Password | `demo` |
| Any other information | Plak het blok hieronder |

```
Schuss is a score tracker for "schuss" (also called schietmat), a table game played by students in Leuven, Belgium.

Log in with the demo account above (demo@schuss.vtk.be / demo). It opens an isolated demo world with sample players, associations and games so nothing affects real users. You can also register a new account with any e-mail address on the welcome screen.

How to test:
1. Tab "Potjes": view games waiting for confirmation and recent games. Tap "Potje ingeven" to enter a 2v2 game: pick three other players, tap the winning side, then tap "Ingeven".
2. A game counts once 3 of the 4 players confirm ("Klopt"). In the demo world, newly entered games are confirmed automatically by the other demo players so you can see the Elo rating update immediately.
3. Tab "Ranglijst": rankings for all players, per student association ("kring") and between associations.
4. Tab "Jij": rating history, statistics, cosmetic mat shop (coins are earned only by playing; no in-app purchases) and in-app account deletion ("Account verwijderen").

"Inloggen met VTK" is an optional login for members of VTK; regular e-mail/password login is available to everyone.
```

### Ads

- **No**, my app does not contain ads.

### Content rating (IARC)

Klik **Start questionnaire**:
- **Email address:** `it@vtk.be`
- **Category:** *All Other App Types* (*Utility, Productivity, Communication, or Other*)
- Beantwoord alle inhoudsvragen eerlijk:
  - Geweld, seks, grof taalgebruik, gokken, horror: **No** (de muntjes zijn geen geld en kunnen niet gekocht of ingeruild worden).
  - Gecontroleerde middelen / alcohol: **No** (de app toont en verkoopt geen alcohol; vermeld enkel indien expliciet gevraagd naar milde kroegreferenties).
  - Gebruikersinteractie / User-Generated Content: spelers kiezen een zelfgekozen gebruikersnaam die zichtbaar is voor andere ingelogde spelers; er is geen chat, geen foto-upload en geen locatiedeling.

Klik **Save → Next → Apply**.

### Target audience and content

- Kies **18 and over** (of **16–17** en **18 and over**).
- **Vink nooit leeftijden onder 13 aan**, anders valt de app onder Google's *Families Policy* met veel strengere regels.
- "Could your store listing unintentionally appeal to children?" → **No**.

### Overige verklaringen

| Onderdeel | Antwoord |
|---|---|
| News apps | No |
| Government apps | No |
| Financial features | My app doesn't provide any financial features |
| Health | My app does not have any health features |
| Advertising ID | No (de app gebruikt geen advertenties of Advertising ID) |

### Data safety

Klik **Start** (of **Next**):
- Collects or shares any required user data types? **Yes**
- Is all user data encrypted in transit? **Yes** (alles loopt via HTTPS naar `schuss.vtk.be`)
- Do you provide a way for users to request that their data is deleted? **Yes**
- Account creation methods: **Username, password, and other authentication** + **OAuth** (VTK)
- **Delete account URL:**

```
https://schuss.vtk.be/account-verwijderen
```

Selecteer bij **Data types** enkel wat de app echt verzamelt:

| Categorie | Datatype | Collected / Shared | Verplicht of optioneel | Doel |
|---|---|---|---|---|
| Personal info | Name | Collected (niet gedeeld) | Required | App functionality, Account management |
| Personal info | Email address | Collected (niet gedeeld) | Required | App functionality, Account management |
| Personal info | User IDs | Collected (niet gedeeld) | Required | App functionality, Account management |
| App activity | Other actions | Collected (niet gedeeld) | Required | App functionality (potjes, stemmen, Elo, matten) |

Bij elke vraag over *ephemeral processing*: **No**. Klik **Save**.

## 5. Store listing & instellingen

### Store settings (**Grow users → Store presence → Store settings**)

| Veld | Invullen |
|---|---|
| App category | Sports |
| Email address | `it@vtk.be` |
| Website | `https://schuss.vtk.be` |

### Main store listing (**Grow users → Store presence → Main store listing**)

**App name** (max. 30 tekens):

```
Schuss
```

**Short description** (max. 80 tekens — exact 79 tekens):

```
Elo voor schuss en schietmat: geef potjes in, bevestig en klim in de ranglijst.
```

**Full description** (max. 4000 tekens):

```
Schuss houdt de score bij van schuss, ook gekend als schietmat of leberschuss: het spel waarbij je met een kroonkurk zo ver mogelijk op de mat schiet.

Een potje ingeven duurt vijf seconden
Tik op de mat je drie medespelers aan en tik op de helft van het team dat won. Klaar. Met "Nog eens?" staan de vier van je laatste potje al klaar.

Geen valsspelen
Een potje telt pas als drie van de vier spelers bevestigen dat het klopt. Zeggen twee spelers dat het niet klopt, dan telt het niet. Geeft een tegenstander hetzelfde potje ook in, dan telt dat als bevestiging.

Elo, zoals bij schaken
Iedereen begint op 1000. Win je van een sterker team, dan stijg je meer. Nieuwe spelers bewegen sneller, zodat ze vlug op hun niveau staan.

Ranglijsten
Wie is de beste schutter van Leuven? Bekijk de ranglijst van iedereen, van je eigen kring, of zet de kringen tegen elkaar: per kring telt het gemiddelde van de vijf beste spelers.

Statistieken
Je verloop, je langste winstreeks, je beste duo, je aartsvijand en je lievelingsslachtoffer.

Wie begint?
Iedereen een vinger op het scherm en de app kiest wie begint, of verdeelt jullie in twee teams.

Matten
Met elk potje verdien je muntjes. Koop er een andere mat mee, of de mat van je kring, met haar schild in het midden.

Inloggen met een eigen account, of met je VTK-account.
```

**Graphics:**

| Asset | Bestand / vereiste |
|---|---|
| App icon | `docs/play-store/icon-512.png` (`512 × 512`, PNG) |
| Feature graphic | `docs/play-store/feature-graphic.png` (`1024 × 500`, 24-bit PNG) |
| Phone screenshots | Minstens 2 (liefst 4–7) Android-screenshots in **9:16** (bv. `1080 × 1920`, PNG/JPEG zonder transparantie) |

> **Let op bij screenshots:** De iPhone-screenshots in `docs/app-store/screenshots/` zijn `1320 × 2868` (verhouding 2,17:1). Google Play weigert screenshots met een verhouding groter dan **2:1**. Maak dus Android-screenshots (bv. op een 1080×1920-emulator) of snijd/kader ze naar 9:16.

Klik **Save**.

## 6. Eerste release uploaden en indienen

De **allereerste** `.aab` moet je één keer manueel in Play Console uploaden (Google laat API-uploads via `eas submit` pas toe nadat er minstens één build manueel staat).

1. Ga naar **Test and release → Production** (of eerst **Testing → Internal testing** om zelf op Android te testen en daarna met één klik te promoten naar Production).
2. Kies onder **Countries/regions** de landen (bv. **Belgium**, of alle landen).
3. Klik **Create new release**.
4. Bij *Play App Signing* (indien gevraagd): accepteer de standaardinstelling (Google beheert de app-signing key).
5. Sleep het `.aab`-bestand uit stap 3 naar **App bundles**.
6. Vul **Release name** (`1.0.0`) en **Release notes** in:

```xml
<nl-NL>
Eerste versie van Schuss: geef je potjes in, laat je medespelers bevestigen, volg je Elo en ranglijsten per kring, gebruik "Wie begint?" en speel nieuwe matten vrij.
</nl-NL>
```

7. Klik **Next → Save**.
8. Ga links naar **Publishing overview** en klik **Send changes for review**.

De eerste review bij Google Play duurt meestal 1–7 dagen.

## 7. Automatisch uploaden met `eas submit` (optioneel, na de eerste upload)

Zodra de eerste release één keer manueel in Play Console staat, kan je volgende builds rechtstreeks vanuit de terminal naar het VTK IT Play Console-account sturen met `eas submit`:

1. Ga naar https://console.cloud.google.com met het **VTK IT Google-account** en maak of selecteer een project (bv. `vtk-schuss-play`).
2. Ga naar **APIs & Services → Library**, zoek **Google Play Android Developer API** en klik **Enable**.
3. Ga naar **IAM & Admin → Service Accounts → Create Service Account** (naam bv. `eas-submit`, geen extra Cloud-rollen nodig) → **Done**.
4. Open dat service account → tabblad **Keys → Add key → Create new key → JSON**.
5. Bewaar het gedownloade bestand in de root van deze repo als:
   `google-play-service-account.json`
   (staat al in `.gitignore` — **commit dit bestand nooit**).
6. Kopieer het e-mailadres van het service account (`eas-submit@....iam.gserviceaccount.com`).
7. Ga in **Google Play Console → Users and permissions → Invite new users**:
   - Plak het e-mailadres van het service account.
   - Geef onder **App permissions** voor **Schuss** minstens *View app information and download bulk reports*, *Release to testing tracks* (en *Release to production* als je later rechtstreeks naar productie wil submitten).
   - Klik **Invite user → Send invite**.

Vanaf nu upload je een nieuwe Android-build met:

```sh
npx eas-cli submit --platform android --profile production --latest
```

`eas.json` staat standaard op `"track": "internal"`, zodat je de build eerst in Play Console kan controleren en daarna kan promoten naar Production.

## Later: een update

- **Enkel JavaScript (de meeste wijzigingen):** `npx eas-cli update --branch production --environment production --message "…"`. Gebruikers krijgen de update bij de volgende start, zonder Play Store-review.
- **Nieuwe native module of Expo SDK-update:** verhoog `version` in `app.json`, draai opnieuw `npx eas-cli build --platform android --profile production` (het `versionCode` gaat vanzelf omhoog) en daarna `npx eas-cli submit --platform android --profile production --latest`.

## Aandachtspunten vóór publicatie

- **Target API-niveau:** Google Play vereist **Android 16 (API 36)** voor nieuwe apps. Controleer bij het uploaden van de `.aab` dat Play Console geen API-level-waarschuwing geeft.
- **Verwijder-URL live:** Controleer vóór indiening dat `curl -I https://schuss.vtk.be/account-verwijderen` status `200` geeft.
- **Android-check:** Test vóór je naar Production promoveert zeker even de invulschermen (toetsenbord + `KeyboardAvoidingView`) en **Inloggen met VTK** (`schuss://auth`-terugkeer) op een echt Android-toestel of emulator.
- **User-Generated Content:** Net als bij Apple kan Google vragen om een meldknop voor ongepaste spelersnamen als een reviewer dat strikt beoordeelt.
