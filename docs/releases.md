# Releases zonder EAS

EAS bouwt maar 15 keer per platform per maand. Daarom bouwt Schuss ook op de
runners van GitHub Actions, die voor een publieke repo gratis zijn:

- `.github/workflows/ios-release.yml`: prebuild, ondertekenen en archiveren op
  macOS, en de `.ipa` naar TestFlight.
- `.github/workflows/android-release.yml`: een ondertekende `.aab`, en die
  desgewenst op een track in de Play Console (zie `docs/play-store.md`).

Starten doe je op vtk.be onder **Admin › App › App releases**, of hier onder
Actions › Run workflow. Dezelfde workflows en scripts staan in
`VTKLeuven/vtk-app`; wijzig je er een, trek de andere dan mee.

## Versie en buildnummer

De versie komt uit `expo.version` in `app.json`, of wat je bij het starten
opgeeft. Het buildnummer van iOS is het hoogste dat App Store Connect kent plus
één (`scripts/ios-release/asc.mjs`). De `versionCode` van Android is het
runnummer van de workflow. Beide workflows
zetten ook het kanaal `production` van expo-updates in de build, wat EAS anders
zelf deed.

## Eenmalig: iOS

1. Een API-sleutel van App Store Connect met de rol **Admin** (Users and Access ›
   Integrations › Team Keys). Download de `.p8` en noteer Key ID en Issuer ID.
2. Met `gh` ingelogd:

   ```
   scripts/ios-release/setup.sh ~/Downloads/AuthKey_XXXX.p8 <key-id> <issuer-id> \
     d1ff1cult0/schuss-elo VTKLeuven/vtk-app
   ```

   Dat maakt één Apple Distribution-certificaat voor beide apps (of hergebruikt
   dat uit `~/.config/vtk-ios-release`) en zet de secrets `ASC_KEY_ID`,
   `ASC_ISSUER_ID`, `ASC_KEY_P8`, `IOS_DIST_P12_BASE64` en
   `IOS_DIST_P12_PASSWORD`. De provisioning profiles maakt de workflow zelf.

## Android

De workflow en zijn eenmalige setup (uploadsleutel, serviceaccount, de eerste
upload met de hand) staan in `docs/play-store.md`. De `versionCode` is daar het
runnummer van de workflow, of wat je opgeeft.
