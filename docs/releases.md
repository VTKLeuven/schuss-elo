# Releases zonder EAS

EAS bouwt maar 15 keer per platform per maand. Daarom bouwt Schuss ook op de
runners van GitHub Actions, die voor een publieke repo gratis zijn:

- `.github/workflows/ios-release.yml`: prebuild, ondertekenen en archiveren op
  macOS, en de `.ipa` naar TestFlight.
- `.github/workflows/android-release.yml`: een ondertekende `.aab`, en die
  desgewenst op een track in de Play Console.

Starten doe je op vtk.be onder **Admin › App › App releases**, of hier onder
Actions › Run workflow. Dezelfde workflows en scripts staan in
`VTKLeuven/vtk-app`; wijzig je er een, trek de andere dan mee.

## Versie en buildnummer

De versie komt uit `expo.version` in `app.json`, of wat je bij het starten
opgeeft. Het buildnummer van iOS is het hoogste dat App Store Connect kent plus
één (`scripts/ios-release/asc.mjs`). De `versionCode` van Android is
`ANDROID_BASE_VERSION_CODE` plus het runnummer van de workflow. Beide workflows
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

## Eenmalig: Android

1. **De uploadsleutel.** Staat de app al op Google Play met een build van EAS,
   dan moet het dezelfde sleutel zijn: `npx eas-cli@latest credentials -p android`
   › production › Keystore › Download. Anders maak je er een met `keytool
   -genkeypair -v -keystore upload.keystore -alias upload -keyalg RSA -keysize
   2048 -validity 10000`. Zet hem als secrets:

   ```
   base64 -i upload.keystore | gh secret set ANDROID_KEYSTORE_BASE64
   gh secret set ANDROID_KEYSTORE_PASSWORD
   gh secret set ANDROID_KEY_ALIAS
   gh secret set ANDROID_KEY_PASSWORD
   ```

2. **De `versionCode`**: `gh variable set ANDROID_BASE_VERSION_CODE --body 10`,
   hoger dan de laatste op Google Play (EAS stond op 2).
3. **Opladen naar Google Play** vraagt een serviceaccount met rechten op de app in
   de Play Console: `gh secret set GOOGLE_PLAY_SERVICE_ACCOUNT_JSON < sleutel.json`.
   De eerste `.aab` van een nieuwe app moet je met de hand opladen; die staat als
   artifact bij de run.
