import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

import { serveStatic } from '@hono/node-server/serve-static';
import type { Hono } from 'hono';

/**
 * De webversie van de app (`npx expo export --platform web`), op hetzelfde adres
 * als de API. Elk pad dat geen bestand is, krijgt `index.html`: de app kiest
 * zelf het scherm (`/ranglijst`, `/potje/...`).
 *
 * In `index.html` komen er een paar regels bij zodat je de site op je
 * beginscherm kan zetten en ze daar opent als een app, zonder adresbalk.
 */

const HEAD = `
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/app-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="SchussElo">
<meta name="theme-color" content="#0F3D2E">
<meta name="description" content="Geef je potjes schuss in, laat ze bevestigen en zie je Elo.">
`;

const MANIFEST = {
  name: 'SchussElo',
  short_name: 'SchussElo',
  description: 'Potjes schuss ingeven, bevestigen en je Elo volgen.',
  start_url: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#0F3D2E',
  theme_color: '#0F3D2E',
  lang: 'nl-BE',
  icons: [
    { src: '/app-icon.png', sizes: '1024x1024', type: 'image/png', purpose: 'any' },
    { src: '/app-icon.png', sizes: '1024x1024', type: 'image/png', purpose: 'maskable' },
  ],
};

export function mountWeb(app: Hono<any>, dir: string) {
  const indexPath = join(dir, 'index.html');
  if (!existsSync(indexPath)) {
    console.warn(`[schuss] geen webversie gevonden in ${dir}; enkel de API draait.`);
    return;
  }
  const raw = readFileSync(indexPath, 'utf8');
  const index = raw
    .replace('</head>', `${HEAD}</head>`)
    // Inzoomen bij het tikken in een veld en dubbeltikken uitzetten: het is een app, geen pagina.
    .replace(/<meta name="viewport"[^>]*>/, '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover">');

  app.get('/manifest.webmanifest', (c) => c.json(MANIFEST, 200, { 'Content-Type': 'application/manifest+json' }));

  // Bestanden met een hash in de naam veranderen nooit: lang bewaren.
  app.use('/_expo/*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'public, max-age=31536000, immutable');
  });
  app.use('/assets/*', async (c, next) => {
    await next();
    c.header('Cache-Control', 'public, max-age=604800');
  });
  app.use('*', serveStatic({ root: dir, index: '__geen_index__' }));

  app.get('*', (c) => {
    c.header('Cache-Control', 'no-cache');
    return c.html(index);
  });
}
