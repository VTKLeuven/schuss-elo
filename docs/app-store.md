# Schuss indienen bij Apple

Van nul tot "Waiting for Review". Elke stap zegt waar je klikt en wat je
invult. Teksten om te plakken staan in een codeblok.

Wat al klaar is in de repo:
- `app.json`: naam (`SchussElo` op het beginscherm), bundle-ID `be.vtk.schuss`, icoon, opstartscherm, `ITSAppUsesNonExemptEncryption: false`.
- `eas.json`: build `production` (bouwnummer gaat vanzelf omhoog, app praat met `https://schuss.vtk.be`) en `submit`.
- Account verwijderen in de app (Jij → Account verwijderen): verplicht voor Apple.
- Privacybeleid en supportpagina: `https://schuss.vtk.be/privacy` en `/support` (geserveerd door de server).
- Screenshots in 1320 × 2868 (iPhone 6,9"): `docs/app-store/screenshots/`.

**Voor je begint:** de server moet online zijn op `https://schuss.vtk.be`
(zie `DEPLOY.md`). De reviewer test de echte app tegen die server.

---

## 1. Apple Developer-account

1. Ga naar https://developer.apple.com/programs/enroll/.
2. Kies **Organization** als VTK de app uitbrengt (de verkopersnaam in de App
   Store wordt dan "VTK …"). Daarvoor is een **D-U-N-S-nummer** van de vzw nodig
   (gratis aan te vragen, duurt enkele dagen). Als persoon kan ook, dan staat
   jouw naam als verkoper.
3. Betaal de €99 per jaar. Wacht op de bevestigingsmail (meestal 1–2 dagen).
4. Nodig indien nodig de account `it@vtk.be` uit in App Store Connect →
   Users and Access, met de rol **App Manager** of **Admin**.

## 2. De app aanmaken in App Store Connect

https://appstoreconnect.apple.com → **Apps** → **+** → **New App**.

| Veld | Invullen |
|---|---|
| Platforms | iOS |
| Name | `Schuss` (bezet? `Schuss Elo`) |
| Primary Language | Dutch |
| Bundle ID | `be.vtk.schuss`. Staat ze niet in de lijst, doe eerst stap 3 (EAS maakt ze aan) en kom terug. |
| SKU | `schuss-ios` |
| User Access | Full Access |

Na het aanmaken: **App Information** → kopieer de **Apple ID** (een getal, bv.
`6739012345`). Zet dat in `eas.json` bij `submit.production.ios.ascAppId`, in de
plaats van `VUL_IN_NA_STAP_3_VAN_docs/app-store.md`, en commit.

## 3. Bouwen en uploaden met EAS

Op je Mac, in de repo:

```sh
npm install
npx eas-cli login              # als it@vtk.be / vtk-it, de eigenaar van het EAS-project
npx eas-cli build --platform ios --profile production
```

EAS vraagt de eerste keer om in te loggen met je Apple-account en maakt zelf het
certificaat, het provisioning profile en (als die nog niet bestaat) de bundle-ID
aan. Antwoord telkens **Yes**. De build duurt 10–20 minuten in de cloud.

Daarna uploaden:

```sh
npx eas-cli submit --platform ios --profile production --latest
```

Na 5–30 minuten staat de build in App Store Connect onder **TestFlight**. Daar
kan je hem eerst zelf op je iPhone testen (TestFlight-app).

## 4. App Information

App Store Connect → je app → **App Information**.

| Veld | Invullen |
|---|---|
| Subtitle | `Elo voor schuss en schietmat` |
| Category, Primary | Sports |
| Category, Secondary | Social Networking |
| Content Rights | "Does not contain, show, or access third-party content" |
| Age Rating | zie stap 7 |

## 5. Pricing and Availability

- **Price:** Free (€0).
- **Availability:** Belgium is genoeg; of alle landen.

## 6. App Privacy

**App Privacy** → **Privacy Policy URL**:

```
https://schuss.vtk.be/privacy
```

Dan **Get Started** bij Data Collection → **Yes, we collect data**. Vink aan:

| Categorie | Datatype | Waarvoor | Gekoppeld aan gebruiker | Tracking |
|---|---|---|---|---|
| Contact Info | Name | App Functionality | Yes | No |
| Contact Info | Email Address | App Functionality | Yes | No |
| Identifiers | User ID | App Functionality | Yes | No |
| User Content | Gameplay Content | App Functionality | Yes | No |

Bij "Do you or your third-party partners use data for tracking purposes?" → **No**.
Klik **Publish**.

## 7. Age Rating

**App Information** → **Age Rating** → **Edit**. Beantwoord eerlijk; voor deze app:

| Vraag | Antwoord |
|---|---|
| Alcohol, Tobacco, or Drug Use or References | **Infrequent/Mild**: schuss is een kroegspel en de app spreekt van "de toog", maar toont geen drank |
| Alle andere inhoudsvragen (geweld, seks, gokken, horror, …) | None |
| Gambling / Contests | No. De muntjes zijn geen geld, je kan ze niet kopen of inruilen |
| Unrestricted Web Access | No |
| User-Generated Content | **Yes**: spelers kiezen hun eigen naam en die is zichtbaar voor anderen |
| Messaging and Chat | No |
| Age assurance / parental controls | No |

Het resultaat is meestal 13+. Zie ook "Risico's" onderaan.

## 8. De versiepagina (iOS App 1.0)

Links **1.0 Prepare for Submission**.

**Screenshots, iPhone 6.9" Display:** sleep de 7 bestanden uit
`docs/app-store/screenshots/` erin, in volgorde (1 tot 7). Apple schaalt ze
zelf naar de kleinere toestellen. iPad hoeft niet (`supportsTablet: false`).

**Promotional Text** (170 tekens, kan je later aanpassen zonder review):

```
Geef je potjes schuss in aan de toog, laat je tegenstanders bevestigen en klim in de ranglijst: per speler, per kring en kring tegen kring.
```

**Description:**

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

**Keywords** (100 tekens, precies op):

```
schuss,schietmat,leberschuss,elo,ranglijst,kring,leuven,student,kroonkurk,bierdop,toog,scorebord,vtk
```

| Veld | Invullen |
|---|---|
| Support URL | `https://schuss.vtk.be/support` |
| Marketing URL | `https://schuss.vtk.be` |
| Version | `1.0.0` |
| Copyright | `2026 VTK` |

**Build:** klik **Add Build** en kies de build uit stap 3. Bij de vraag over
encryptie hoef je niets te doen; `ITSAppUsesNonExemptEncryption` staat al op false.

## 9. App Review Information

**Sign-In Information:** vink **Sign-in required** aan en geef het
demo-account. Dat bestaat vanzelf op de server (zie `server/src/demo.ts`):
wie ermee inlogt, komt in een aparte demowereld met nagemaakte spelers,
potjes en kringen. Niets daarvan is te zien voor echte spelers, en de
reviewer ziet geen echte spelers. De demowereld begint opnieuw na zes uur of
als iemand het demo-account verwijdert.

| Veld | Invullen |
|---|---|
| User name | `demo@schuss.vtk.be` |
| Password | `demo` |
| Contact | je naam, telefoonnummer, `it@vtk.be` |

**Notes** (in het Engels, voor de reviewer):

```
Schuss is a score tracker for "schuss" (also called schietmat), a table game played by students in Leuven, Belgium: players flick a bottle cap along a mat and score 1, 2 or 3 points depending on where it lands.

How to test:
1. Log in with the demo account above. It opens a separate demo world with sample players and games, so nothing you do there affects real users. (You can also create your own account with any e-mail address on the welcome screen.)
2. Tab "Potjes": games waiting for confirmation and your recent games. Tap "Potje ingeven" to enter a game: tap the empty corners to pick three other players, tap the half of the team that won, then "Ingeven".
3. A game only counts once 3 of the 4 players confirm it ("Klopt"). The demo account has played several confirmed games already, and has two games waiting for its confirmation on the "Potjes" tab. In the demo, the other players confirm a newly entered game automatically, so you can see the rating change right away.
4. Tab "Ranglijst": rankings of all players, per student association ("kring") and between associations.
5. Tab "Jij": rating history, statistics, the shop and account deletion ("Account verwijderen").

Notes:
- "Inloggen met VTK" is an optional login with the account of VTK, the engineering students' association. Every user can also create a regular account with e-mail and password; VTK login is never required.
- Coins ("muntjes") are earned only by playing confirmed games. They cannot be bought, sold or exchanged for anything outside the app; they only unlock cosmetic mat designs. There are no in-app purchases.
- The app shows player names chosen by users. Names are visible only to other logged-in players.
- Account deletion: tab "Jij" → "Account verwijderen" removes name, e-mail and password immediately.
```

## 10. Indienen

Bovenaan de versiepagina: **Add for Review** → **Submit to App Review**. De status
wordt "Waiting for Review"; een review duurt meestal 1–2 dagen. Bij een
afwijzing krijg je in App Store Connect een bericht met de reden; antwoord daar
of pas aan en dien opnieuw in.

## Later: een update

- **Enkel JavaScript (de meeste wijzigingen):** `npx eas-cli update --branch production --environment production --message "…"`. Gebruikers krijgen het bij de volgende start, zonder review.
- **Nieuwe native module of Expo SDK-update:** opnieuw stap 3 (build + submit), versie verhogen in `app.json`, en een nieuwe versie indienen.

## Risico's bij de review, en wat je dan doet

- **Guideline 1.2 (User-Generated Content).** Apple kan vragen om een manier om
  ongepaste namen te melden en spelers te blokkeren. Dan: een knop "Meld deze
  speler" op een profiel en een manier om namen te wijzigen of te verbergen.
- **Guideline 4.8 (Login Services).** Omdat er ook een gewone login met e-mail en
  wachtwoord is, en "Inloggen met VTK" een login van een studentenvereniging is,
  is Sign in with Apple normaal niet verplicht. Vraagt de reviewer het toch, dan
  is `expo-apple-authentication` toe te voegen.
- **Naam bezet.** Kies `Schuss Elo` of `Schuss – Leuven`.
