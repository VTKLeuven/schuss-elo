import type { Hono } from 'hono';

/**
 * Gewone HTML-pagina's die de App Store en Google Play vragen: het
 * privacybeleid, de hulppagina en de pagina om je account te verwijderen.
 * Los van de app, zodat ze ook werken zonder JavaScript.
 */

const CONTACT = process.env.CONTACT_EMAIL ?? 'it@vtk.be';

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} · Schuss</title>
<style>
  body { font: 17px/1.6 -apple-system, system-ui, sans-serif; color: #14211B; background: #F3F6EE; margin: 0; }
  main { max-width: 680px; margin: 0 auto; padding: 32px 20px 64px; }
  h1 { font-size: 34px; line-height: 1.15; margin: 0 0 8px; color: #0F3D2E; }
  h2 { font-size: 20px; margin: 32px 0 8px; color: #0F3D2E; }
  a { color: #0F3D2E; }
  .meta { color: #4E5F57; font-size: 15px; }
</style>
</head>
<body><main>${body}</main></body>
</html>`;
}

const PRIVACY = page(
  'Privacybeleid',
  `<h1>Privacybeleid van Schuss</h1>
<p class="meta">Laatst bijgewerkt op 4 december 2026</p>
<p>Schuss is een app om potjes schuss (schietmat) in te geven, ze door je medespelers te laten bevestigen en een Elo-score bij te houden. De app wordt beheerd door VTK (Vlaamse Technische Kring vzw), Leuven.</p>

<h2>Wat we bewaren</h2>
<ul>
<li><strong>Je account:</strong> je naam, je e-mailadres en je wachtwoord (enkel als onomkeerbare hash).</li>
<li><strong>Inloggen met VTK:</strong> als je die optie gebruikt, krijgen we van vtk.be je naam, je e-mailadres en een vaste, anonieme gebruikerscode.</li>
<li><strong>Wat je in de app doet:</strong> je kring, de potjes waarin je speelde, je bevestigingen, je Elo, je muntjes en de matten die je kocht.</li>
<li><strong>Technisch:</strong> een sessiecode om je ingelogd te houden. We bewaren geen IP-adressen in de databank.</li>
</ul>

<h2>Wie wat ziet</h2>
<p>Andere spelers zien je naam, je kring, je Elo, je statistieken en de potjes waarin je speelde. Je e-mailadres ziet niemand anders.</p>

<h2>Wat we niet doen</h2>
<p>Geen reclame, geen tracking, geen analytics van derden, en we verkopen of delen je gegevens met niemand.</p>

<h2>Je gegevens verwijderen</h2>
<p>In de app of op de webversie (<a href="https://schuss.vtk.be">schuss.vtk.be</a>), onder <em>Jij → Account verwijderen</em>. Je naam, e-mailadres en wachtwoord worden meteen gewist en je verdwijnt uit de ranglijsten. Potjes die je speelde, blijven voor je medespelers bestaan, zonder je naam. Meer info op <a href="/account-verwijderen">/account-verwijderen</a>, of mail naar <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>

<h2>Je rechten</h2>
<p>Je hebt recht op inzage, verbetering en verwijdering van je gegevens (AVG/GDPR). Mail ons via <a href="mailto:${CONTACT}">${CONTACT}</a>. Een klacht kan je indienen bij de Gegevensbeschermingsautoriteit (gegevensbeschermingsautoriteit.be).</p>`,
);

const SUPPORT = page(
  'Hulp',
  `<h1>Hulp bij Schuss</h1>
<p>Vragen, een fout gevonden, of een potje dat niet klopt? Mail naar <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>
<h2>Hoe werkt het?</h2>
<ul>
<li>Geef een potje in met de vier spelers en wie won.</li>
<li>Drie van de vier spelers moeten bevestigen dat het klopt; dan telt het voor de ranglijst.</li>
<li>Zeggen twee spelers dat het niet klopt, dan telt het niet.</li>
<li>Per speler tellen er hoogstens 15 potjes per dag.</li>
</ul>
<h2>Je account verwijderen</h2>
<p>In de app of op het web onder <em>Jij → Account verwijderen</em>. Zie <a href="/account-verwijderen">account verwijderen</a> en het <a href="/privacy">privacybeleid</a>.</p>`,
);

const DELETE_ACCOUNT = page(
  'Account verwijderen',
  `<h1>Je Schuss-account verwijderen</h1>
<p>Schuss (SchussElo) wordt aangeboden door <strong>VTK (Vlaamse Technische Kring vzw)</strong>. Je kan je account op elk moment zelf verwijderen, zowel in de app als via de browser.</p>

<h2>Zelf verwijderen (meteen)</h2>
<ol>
<li>Open de Schuss-app, of ga in je browser naar <a href="https://schuss.vtk.be">schuss.vtk.be</a> en log in met je account (e-mail en wachtwoord, of VTK).</li>
<li>Ga naar het tabblad <strong>Jij</strong>.</li>
<li>Tik onderaan op <strong>Account verwijderen</strong> en bevestig.</li>
</ol>

<h2>Verwijdering aanvragen via e-mail</h2>
<p>Kan je niet meer inloggen? Stuur een e-mail vanaf het e-mailadres van je account naar <a href="mailto:${CONTACT}">${CONTACT}</a> met als onderwerp <em>Account verwijderen Schuss</em>. We verwijderen je account binnen 14 dagen.</p>

<h2>Wat wordt gewist en wat blijft bewaard</h2>
<ul>
<li><strong>Meteen gewist:</strong> je naam, e-mailadres, wachtwoordhash, eventuele VTK-koppeling en al je actieve sessies. Je verdwijnt meteen uit alle ranglijsten.</li>
<li><strong>Anoniem bewaard:</strong> eerder bevestigde potjes blijven bestaan voor het spelverloop en de Elo-berekening van je medespelers, maar zonder je naam of andere persoonsgegevens.</li>
</ul>

<p>Meer informatie vind je in het <a href="/privacy">privacybeleid</a>.</p>`,
);

export function mountPages(app: Hono<any>) {
  app.get('/privacy', (c) => c.html(PRIVACY));
  app.get('/support', (c) => c.html(SUPPORT));
  app.get('/account-verwijderen', (c) => c.html(DELETE_ACCOUNT));
}
