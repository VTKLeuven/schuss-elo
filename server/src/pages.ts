import type { Hono } from 'hono';

/**
 * Twee gewone pagina's die de App Store vraagt: het privacybeleid en waar je
 * terecht kan met vragen. Los van de app, zodat ze ook werken zonder JavaScript.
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
<p>In de app, onder <em>Jij → Account verwijderen</em>. Je naam, e-mailadres en wachtwoord worden meteen gewist en je verdwijnt uit de ranglijsten. Potjes die je speelde, blijven voor je medespelers bestaan, zonder je naam. Je kan ook mailen naar <a href="mailto:${CONTACT}">${CONTACT}</a>.</p>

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
<p>In de app onder <em>Jij → Account verwijderen</em>. Zie ook het <a href="/privacy">privacybeleid</a>.</p>`,
);

export function mountPages(app: Hono<any>) {
  app.get('/privacy', (c) => c.html(PRIVACY));
  app.get('/support', (c) => c.html(SUPPORT));
}
