# Schuss indienen bij Google Play

Van nul tot live in de Play Store via het **VTK IT organisatie-account**. Elke
stap zegt waar je klikt en wat je invult. Teksten om te plakken staan in een
codeblok.

Wat al klaar is in de repo:
- `app.json`: naam (`Schuss` op het beginscherm), package-ID `be.vtk.schuss`, adaptief icoon, opstartscherm, deep link `schuss://`.
- `.github/workflows/android-release.yml`: EAS-vrije GitHub Actions-workflow die rechtstreeks op `ubuntu-latest` de gesigneerde `.aab` bouwt en naar Google Play uploadt (geen Expo-account of EAS-limieten nodig).
- Account verwijderen in de app (*Jij → Account verwijderen*) én op het web.
- Privacybeleid, hulppagina en account-verwijderpagina: `https://schuss.vtk.be/privacy`, `/support` en `/account-verwijderen` (geserveerd door de server).
- Play Store-assets: icoon (`docs/play-store/icon-512.png`), feature graphic (`docs/play-store/feature-graphic.png`) en 7 screenshots in 9:16 (`docs/play-store/screenshots/`).

**Voor je begint:**
1. Deploy de laatste versie van de server op `https://schuss.vtk.be` (`git pull && ./scripts/deploy.sh`, zie `DEPLOY.md`), zodat ook `https://schuss.vtk.be/account-verwijderen` online staat. De reviewer test de echte app tegen die server.
2. **Organisatie-account:** Omdat dit een geverifieerd Google Play organisatie-account is, geldt Google's verplichte gesloten test van 14 dagen met 12 testers **niet** — je kan meteen naar productie (of eerst kort intern testen).
3. **Gebruik één buildpad voor Android:** Omdat Android via GitHub Actions en onze eigen upload-keystore bouwt, gebruik **geen** `eas build --platform android` door elkaar (EAS zou een andere keystore en `versionCode`-teller gebruiken).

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

## 3. Bouwen met GitHub Actions (`.aab`, zonder EAS)

De workflow `.github/workflows/android-release.yml` draait volledig gratis op GitHub (`ubuntu-latest`) en gebruikt deze 5 repository-secrets:

- `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`schuss-upload`), `ANDROID_KEY_PASSWORD`
- `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` (zie stap 7)

Voor de **eerste manuele upload**: start **Actions → Android Release (Google Play) → Run workflow** met `upload_to_play: false` en download het `.aab`-artifact onderaan de run.

Vanaf de tweede upload (of een GitHub Release): zet `upload_to_play: true` (gebruik `release_status: draft` zolang de app in Play Console nog in Concept/Draft staat; zodra de app eenmaal gepubliceerd is werkt `completed`).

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
Log in with demo@schuss.vtk.be / demo (or register any account). It opens an isolated demo world with sample players so real users are unaffected.

How to test:
- "Potjes": confirm games or tap "Potje ingeven" to log a 2v2 match (demo players auto-confirm so Elo updates right away).
- "Ranglijst": player & association rankings.
- "Jij": stats, cosmetic shop (free coins only; no IAP) & "Account verwijderen".

"Inloggen met VTK" is optional; email login works for all.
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
Elo voor het caféspel schuss: geef potjes in, bevestig en klim in de ranglijst.
```

**Full description** (max. 4000 tekens):

```
Schuss houdt de score bij van schuss, het caféspel waarbij je met een kroonkurk zo ver mogelijk op de mat schiet.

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
| Phone & tablet screenshots | `docs/play-store/screenshots/1-potjes.png` t/m `7-wie-begint.png` (`1080 × 1920`, 9:16, 24-bit PNG; werkt voor telefoon én 7"/10"-tablets) |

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

## 7. Automatisch uploaden via GitHub Actions (na de eerste upload)

Zodra de eerste release één keer manueel in Play Console staat, stuurt `.github/workflows/android-release.yml` nieuwe builds rechtstreeks naar het VTK IT Play Console-account:

1. Ga naar https://console.cloud.google.com met het **VTK IT Google-account** en maak of selecteer een project (bv. `vtk-schuss-play`).
2. Ga naar **APIs & Services → Library**, zoek **Google Play Android Developer API** en klik **Enable** (gratis, geen billing nodig).
3. Ga naar **IAM & Admin → Service Accounts → Create Service Account** (naam bv. `github-play-upload`, geen extra Cloud-rollen nodig) → **Done**.
4. Open dat service account → tabblad **Keys → Add key → Create new key → JSON**.
5. Plak de volledige JSON-inhoud in GitHub (**Settings → Secrets and variables → Actions**) als secret `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` (verwijder het bestand daarna lokaal — **commit het nooit**).
6. Kopieer het e-mailadres van het service account (`github-play-upload@....iam.gserviceaccount.com`).
7. Ga in **Google Play Console → Alle apps → Gebruikers en rechten → Nieuwe gebruikers uitnodigen**:
   - Plak het e-mailadres van het service account.
   - Geef onder **App-rechten** voor **Schuss** minstens *App-informatie bekijken*, *Releasen naar testtracks* (en *Releasen naar productie* als je later rechtstreeks naar productie wil pushen).
   - Klik **Gebruiker uitnodigen → Uitnodiging verzenden**.

## Later: een update

- **Android (via GitHub Actions):** publiceer een **GitHub Release** (bv. `v1.0.2`) of start **Actions → Android Release (Google Play) → Run workflow** met `upload_to_play: true`. `versionCode` verhoogt vanzelf via `github.run_number`. Zodra de app eenmaal uit Draft-status is gepubliceerd, zet `RELEASE_STATUS` in `.github/workflows/android-release.yml` op `completed`.
- **Server:** `cd /opt/schuss && git pull && ./scripts/deploy.sh` (zie `DEPLOY.md`).

## Aandachtspunten vóór publicatie

- **Target API-niveau:** Google Play vereist **Android 16 (API 36)** voor nieuwe apps. Controleer bij het uploaden van de `.aab` dat Play Console geen API-level-waarschuwing geeft.
- **Verwijder-URL live:** Controleer vóór indiening dat `curl -I https://schuss.vtk.be/account-verwijderen` status `200` geeft.
- **Android-check:** Test vóór je naar Production promoveert zeker even de invulschermen (toetsenbord + `KeyboardAvoidingView`) en **Inloggen met VTK** (`schuss://auth`-terugkeer) op een echt Android-toestel of emulator.
- **User-Generated Content:** Net als bij Apple kan Google vragen om een meldknop voor ongepaste spelersnamen als een reviewer dat strikt beoordeelt.
