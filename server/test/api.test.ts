import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import { after, before, test } from 'node:test';

/**
 * De hele API, tegen een echte Postgres (`DATABASE_URL`; gebruik een database
 * die weg mag, de test maakt er spelers in aan). "Inloggen met VTK" loopt tegen
 * een nagemaakte OIDC-provider die hier draait.
 *
 *   DATABASE_URL=postgres://.../schuss_test npm test
 */

if (!process.env.DATABASE_URL) {
  test('API (overgeslagen: geen DATABASE_URL)', { skip: true }, () => undefined);
} else {
  run();
}

function run() {
  // --- Een nagemaakte vtk.be -------------------------------------------------
  let mock: Server;
  let issuer = '';
  const issued = new Map<string, { challenge: string; sub: string }>();
  let nextSub = 'vtk-sub-1';

  before(async () => {
    mock = createServer((req, res) => {
      const url = new URL(req.url!, issuer);
      const json = (status: number, body: unknown) => {
        res.writeHead(status, { 'content-type': 'application/json' });
        res.end(JSON.stringify(body));
      };
      if (url.pathname.endsWith('/.well-known/openid-configuration')) {
        return json(200, {
          authorization_endpoint: `${issuer}/oauth2/authorize`,
          token_endpoint: `${issuer}/oauth2/token`,
          userinfo_endpoint: `${issuer}/oauth2/userinfo`,
        });
      }
      if (url.pathname.endsWith('/oauth2/token')) {
        let raw = '';
        req.on('data', (c) => (raw += c));
        req.on('end', () => {
          const form = new URLSearchParams(raw);
          const entry = issued.get(form.get('code') ?? '');
          const challenge = createHash('sha256').update(form.get('code_verifier') ?? '').digest('base64url');
          if (!entry || entry.challenge !== challenge || form.get('client_secret') !== 'geheim') {
            return json(400, { error: 'invalid_grant' });
          }
          json(200, { access_token: `at-${entry.sub}`, token_type: 'Bearer' });
        });
        return;
      }
      if (url.pathname.endsWith('/oauth2/userinfo')) {
        const sub = (req.headers.authorization ?? '').replace('Bearer at-', '');
        return json(200, { sub, name: 'Vera Vtk', email: 'demo1@schuss.local' });
      }
      json(404, {});
    });
    await new Promise<void>((resolve) => mock.listen(0, resolve));
    const address = mock.address();
    issuer = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}/api/auth/better`;
    process.env.VTK_ISSUER = issuer;
    process.env.VTK_CLIENT_ID = 'schuss';
    process.env.VTK_CLIENT_SECRET = 'geheim';
    process.env.PUBLIC_URL = 'http://schuss.test';
  });

  after(async () => {
    mock.close();
    const { closeDb } = await import('../src/db.js');
    await closeDb();
  });

  // --- Helpers ---------------------------------------------------------------

  type Call = (path: string, method?: string, body?: unknown) => Promise<{ status: number; body: any; headers: Headers }>;
  let app: { request: (path: string, init?: RequestInit) => Response | Promise<Response> };

  async function boot() {
    if (app) return app;
    const { migrate } = await import('../src/migrate.js');
    await migrate(() => undefined);
    const { prepareDemo } = await import('../src/demo.js');
    await prepareDemo();
    const { createApp } = await import('../src/app.js');
    app = createApp();
    return app;
  }

  function client(token?: string): Call {
    return async (path, method = 'GET', body) => {
      const res = await (await boot()).request(path.startsWith('/api/') ? path : `/api${path}`, {
        method,
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          'x-forwarded-for': `10.0.0.${Math.floor(Math.random() * 250)}`,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
    };
  }

  const run = randomBytes(4).toString('hex');
  const players: { token: string; id: string; call: Call }[] = [];

  async function newPlayer(n: number, kringId: string | null = 'kring_vtk') {
    const anon = client();
    const r = await anon('/auth/register', 'POST', {
      name: `Speler-${n} ${run}`,
      email: `speler${n}-${run}@test.local`,
      password: 'een-goed-wachtwoord',
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const call = client(r.body.token);
    const me = await call('/me', 'PUT', { kringId });
    assert.equal(me.status, 200, JSON.stringify(me.body));
    return { token: r.body.token as string, id: r.body.userId as string, call };
  }

  // --- Accounts --------------------------------------------------------------

  test('registreren, inloggen, uitloggen', async () => {
    const anon = client();
    assert.equal((await anon('/home')).status, 401);
    assert.deepEqual((await anon('/auth/config')).body, { password: true, vtk: true });

    const email = `nieuw-${run}@test.local`;
    const weak = await anon('/auth/register', 'POST', { name: 'Kort', email, password: 'kort' });
    assert.equal(weak.status, 400);
    const ok = await anon('/auth/register', 'POST', { name: 'Nieuw Lid', email, password: 'lang-genoeg' });
    assert.equal(ok.status, 200);
    const dup = await anon('/auth/register', 'POST', { name: 'Ander', email: email.toUpperCase(), password: 'lang-genoeg' });
    assert.equal(dup.body.error, 'EMAIL_TAKEN');

    const wrong = await anon('/auth/login', 'POST', { email, password: 'fout-wachtwoord' });
    assert.equal(wrong.status, 401);
    assert.equal(wrong.body.error, 'INVALID_CREDENTIALS');
    const login = await anon('/auth/login', 'POST', { email: ` ${email.toUpperCase()} `, password: 'lang-genoeg' });
    assert.equal(login.status, 200);

    const me = client(login.body.token);
    const home = await me('/home');
    assert.equal(home.status, 200);
    assert.equal(home.body.me.profile, null, 'nog geen kring gekozen');
    assert.equal((await me('/auth/logout', 'POST')).status, 200);
    assert.equal((await me('/home')).status, 401);
  });

  test('wie nog geen kring koos, is niet vindbaar en kan niet spelen', async () => {
    const anon = client();
    const r = await anon('/auth/register', 'POST', { name: `Zonder Kring ${run}`, email: `zk-${run}@test.local`, password: 'lang-genoeg' });
    const lone = client(r.body.token);
    const a = await newPlayer(90);
    const search = await a.call(`/spelers?q=${encodeURIComponent('Zonder Kring ' + run)}`);
    assert.equal(search.body.players.length, 0);
    const game = await lone('/potjes', 'POST', { team1: [r.body.userId, a.id], team2: ['x', 'y'], winnerTeam: 1 });
    assert.equal(game.status, 409);
    assert.equal(game.body.error, 'SCHUSS_PROFILE_REQUIRED');
  });

  // --- Potjes ----------------------------------------------------------------

  test('een potje: ingeven, dubbel ingeven, bevestigen, Elo', async () => {
    for (const n of [1, 2, 3, 4, 5]) players.push(await newPlayer(n, n === 5 ? 'kring_medica' : 'kring_vtk'));
    const [p1, p2, p3, p4, p5] = players;

    const bad = await p1.call('/potjes', 'POST', { team1: [p1.id, p2.id], team2: [p3.id, p3.id], winnerTeam: 1 });
    assert.equal(bad.body.error, 'SCHUSS_INVALID_PLAYERS');
    const notMe = await p1.call('/potjes', 'POST', { team1: [p5.id, p2.id], team2: [p3.id, p4.id], winnerTeam: 1 });
    assert.equal(notMe.body.error, 'SCHUSS_INVALID_PLAYERS');

    const created = await p1.call('/potjes', 'POST', { team1: [p1.id, p2.id], team2: [p3.id, p4.id], winnerTeam: 1 });
    assert.equal(created.status, 200, JSON.stringify(created.body));
    const game = created.body.game;
    assert.equal(created.body.merged, false);
    assert.equal(game.approvals, 1);
    assert.equal(game.viewer.canCancel, true);

    // Speler 4 geeft hetzelfde in, met de teams omgedraaid: dat is een bevestiging.
    const twin = await p4.call('/potjes', 'POST', { team1: [p4.id, p3.id], team2: [p2.id, p1.id], winnerTeam: 2 });
    assert.equal(twin.body.merged, true);
    assert.equal(twin.body.game.id, game.id);
    assert.equal(twin.body.game.approvals, 2);

    assert.ok((await p3.call('/home')).body.toApprove.some((g: { id: string }) => g.id === game.id));
    assert.equal((await p5.call(`/potjes/${game.id}/stem`, 'POST', { approve: true })).status, 403);
    assert.equal((await p1.call(`/potjes/${game.id}/stem`, 'POST', { approve: false })).status, 403);

    // Twee tegelijk: de Elo mag maar één keer toegepast worden.
    const votes = await Promise.all([
      p3.call(`/potjes/${game.id}/stem`, 'POST', { approve: true }),
      p2.call(`/potjes/${game.id}/stem`, 'POST', { approve: true }),
    ]);
    assert.ok(votes.some((v) => v.status === 200));
    const done = await p1.call(`/potjes/${game.id}`);
    assert.equal(done.body.status, 'verified');
    for (const [p, up] of [[p1, true], [p2, true], [p3, false], [p4, false]] as const) {
      const me = (await p.call('/home')).body.me.profile;
      assert.equal(me.games, 1, 'precies één potje geteld');
      assert.equal(me.rating, up ? 1020 : 980);
    }
    assert.equal((await p2.call(`/potjes/${game.id}/stem`, 'POST', { approve: true })).body.error, 'SCHUSS_GAME_CLOSED');

    const rematch = (await p3.call('/home')).body.rematch;
    assert.deepEqual(rematch.team1.map((p: { userId: string }) => p.userId).sort(), [p3.id, p4.id].sort(), 'kijker staat in team 1');
  });

  test('afkeuren, intrekken en van stem veranderen', async () => {
    const [p1, p2, p3, p4, p5] = players;
    const b = (await p1.call('/potjes', 'POST', { team1: [p1.id, p5.id], team2: [p3.id, p4.id], winnerTeam: 1 })).body.game;
    await p3.call(`/potjes/${b.id}/stem`, 'POST', { approve: false });
    assert.equal((await p4.call(`/potjes/${b.id}/stem`, 'POST', { approve: false })).body.status, 'rejected');

    const c = (await p2.call('/potjes', 'POST', { team1: [p2.id, p5.id], team2: [p3.id, p4.id], winnerTeam: 2 })).body.game;
    assert.equal((await p3.call(`/potjes/${c.id}`, 'DELETE')).body.error, 'SCHUSS_NOT_CREATOR');
    assert.equal((await p2.call(`/potjes/${c.id}`, 'DELETE')).body.status, 'cancelled');

    const d = (await p2.call('/potjes', 'POST', { team1: [p2.id, p5.id], team2: [p3.id, p4.id], winnerTeam: 1 })).body.game;
    await p3.call(`/potjes/${d.id}/stem`, 'POST', { approve: false });
    const changed = (await p3.call(`/potjes/${d.id}/stem`, 'POST', { approve: true })).body;
    assert.equal(changed.approvals, 2);
    assert.equal(changed.rejections, 0);
    assert.equal(changed.status, 'pending');
  });

  // --- Lijsten ---------------------------------------------------------------

  test('ranglijsten, kringen, spelers en de lijst van potjes', async () => {
    const [p1, , , , p5] = players;
    const board = await p1.call('/ranglijst');
    assert.equal(board.status, 200);
    assert.ok(board.body.entries.every((e: any, i: number, a: any[]) => i === 0 || a[i - 1].player.rating >= e.player.rating));
    assert.equal(board.body.me.player.userId, p1.id);

    const medica = await p1.call('/ranglijst?kring=medica');
    assert.ok(medica.body.entries.every((e: any) => e.player.kring.slug === 'medica'));
    assert.equal(medica.body.me, null);
    assert.equal((await p1.call('/ranglijst?kring=bestaat-niet')).status, 404);
    assert.equal((await p1.call('/kringen/stand')).status, 200);

    const added = await p5.call('/kringen', 'POST', { name: `  Babylon ${run} ` });
    assert.equal(added.body.slug, `babylon-${run}`);
    assert.equal((await p1.call('/kringen', 'POST', { name: `BABYLON ${run}` })).body.id, added.body.id);
    assert.equal((await p1.call('/kringen', 'POST', { name: 'x' })).status, 400);

    const found = await p1.call(`/spelers?q=${encodeURIComponent(`Speler-5 ${run}`)}`);
    assert.deepEqual(found.body.players.map((p: { userId: string }) => p.userId), [p5.id]);
    const recent = await p1.call('/spelers');
    assert.ok(recent.body.players.some((p: { userId: string }) => p.userId === players[1].id));
    assert.ok(!recent.body.players.some((p: { userId: string }) => p.userId === p1.id));
    assert.equal((await p1.call('/spelers?q=%25')).status, 200, 'een % in de zoekterm is gewoon tekst');

    const profile = await p1.call(`/spelers/${players[3].id}`);
    assert.equal(profile.body.history.length, 2);
    assert.equal((await p1.call('/spelers/bestaat-niet')).status, 404);

    const page1 = await p1.call('/potjes');
    assert.ok(page1.body.games.length >= 2);
    const others = await p5.call(`/potjes?speler=${p1.id}`);
    assert.ok(others.body.games.every((g: { status: string }) => g.status === 'verified'), 'van een ander enkel bevestigde');
  });

  // --- Inloggen met VTK ------------------------------------------------------

  async function vtkLogin(returnUrl: string, sub: string) {
    nextSub = sub;
    const verifier = randomBytes(32).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    const start = await client()(`/auth/vtk/start?return=${encodeURIComponent(returnUrl)}&challenge=${challenge}`);
    if (start.status !== 302) return { start };
    const authorize = new URL(start.headers.get('location')!);
    const code = `code-${randomBytes(6).toString('hex')}`;
    issued.set(code, { challenge: authorize.searchParams.get('code_challenge')!, sub: nextSub });
    const cb = await client()(`/api/auth/vtk/callback?code=${code}&state=${authorize.searchParams.get('state')}`);
    const back = new URL(cb.headers.get('location')!);
    return { start, authorize, back, verifier };
  }

  test('inloggen met VTK, met de binding aan de app', async () => {
    const sub = `vtk-${run}`;
    const flow = await vtkLogin('exp://192.168.1.20:8081/--/auth', sub);
    assert.equal(flow.authorize!.searchParams.get('redirect_uri'), 'http://schuss.test/api/auth/vtk/callback');
    assert.equal(flow.back!.protocol, 'exp:');
    const code = flow.back!.searchParams.get('code')!;
    assert.ok(code);

    // Zonder het juiste geheim is de code niets waard, en ze blijft daarna nog bruikbaar voor de echte app.
    const stolen = await client()('/auth/vtk/exchange', 'POST', { code, verifier: randomBytes(32).toString('base64url') });
    assert.equal(stolen.status, 401);
    const ok = await client()('/auth/vtk/exchange', 'POST', { code, verifier: flow.verifier });
    assert.equal(ok.status, 200);
    // Eenmalig.
    assert.equal((await client()('/auth/vtk/exchange', 'POST', { code, verifier: flow.verifier })).status, 401);

    const me = (await client(ok.body.token)('/me')).body;
    assert.equal(me.name, 'Vera Vtk');

    // Opnieuw inloggen geeft hetzelfde account.
    const again = await vtkLogin('schuss://auth', sub);
    const second = await client()('/auth/vtk/exchange', 'POST', { code: again.back!.searchParams.get('code'), verifier: again.verifier });
    assert.equal(second.body.userId, ok.body.userId);
  });

  test('inloggen met VTK eindigt nooit op een vreemd adres', async () => {
    for (const evil of ['https://evil.example/steel', 'javascript:alert(1)', '']) {
      const { start } = await vtkLogin(evil, `vtk-evil-${run}`);
      assert.equal(start.status, 400, evil);
    }
  });

  test('muntjes, de shop en de kringmat', async () => {
    const [p1, p2] = players;
    const before = (await p1.call('/shop')).body;
    assert.equal(before.coins, 10, 'één gewonnen potje');
    assert.equal((await p2.call('/shop')).body.coins, 10);
    assert.equal((await players[2].call('/shop')).body.coins, 2, 'verloren: troostprijs');
    const klassiek = before.items.find((i: any) => i.id === 'klassiek');
    assert.ok(klassiek.owned && klassiek.equipped);
    const kringMat = before.items.find((i: any) => i.id === 'kring:kring_vtk');
    assert.ok(kringMat && !kringMat.owned && kringMat.kring.slug === 'vtk');

    assert.equal((await p1.call('/shop/kopen', 'POST', { matId: 'goud' })).body.error, 'SCHUSS_NOT_ENOUGH_COINS');
    assert.equal((await p1.call('/shop/gebruiken', 'POST', { matId: 'toog' })).body.error, 'SCHUSS_NOT_OWNED');
    assert.equal((await p1.call('/shop/kopen', 'POST', { matId: 'kring:kring_medica' })).status, 404, 'enkel je eigen kring');

    const { sql } = await import('../src/db.js');
    await sql`UPDATE users SET coins = 300 WHERE id = ${p1.id}`;
    const bought = (await p1.call('/shop/kopen', 'POST', { matId: 'kring:kring_vtk' })).body;
    assert.equal(bought.coins, 100);
    assert.ok(bought.items.find((i: any) => i.id === 'kring:kring_vtk').equipped);
    // Nog eens "kopen" kost niets meer.
    assert.equal((await p1.call('/shop/kopen', 'POST', { matId: 'kring:kring_vtk' })).body.coins, 100);
    assert.equal((await p1.call('/shop/gebruiken', 'POST', { matId: 'klassiek' })).status, 200);
    await p1.call('/shop/gebruiken', 'POST', { matId: 'kring:kring_vtk' });

    // Anderen zien je mat op je profiel, en je kring heeft twee kleuren.
    const seen = (await p2.call(`/spelers/${p1.id}`)).body;
    assert.equal(seen.mat.id, 'kring:kring_vtk');
    assert.equal(seen.player.kring.color2, '#2E3091');
    assert.equal((await p1.call('/home')).body.me.profile.coins, 100);
  });

  test('statistieken', async () => {
    const [p1, p2, p3] = players;
    const stats = (await p3.call(`/spelers/${p1.id}`)).body.stats;
    assert.deepEqual(stats.streak, { won: true, length: 1 });
    assert.equal(stats.longestWinStreak, 1);
    assert.equal(stats.week.games, 1);
    assert.equal(stats.week.delta, 20);
    assert.equal(stats.bestGame.delta, 20);
    assert.equal(stats.averageOpponent, 1000);
    assert.equal(stats.partners[0].player.userId, p2.id);
    assert.equal(stats.bestPartner, null, 'minstens 3 potjes samen');
  });

  test('hoogstens 15 potjes per speler per dag', async () => {
    const [a, b, c, d] = await Promise.all([91, 92, 93, 94].map((n) => newPlayer(n)));
    const { sql } = await import('../src/db.js');
    // Vijftien potjes vandaag voor speler d, al bevestigd.
    for (let i = 0; i < 15; i++) {
      const id = `limiet-${run}-${i}`;
      await sql`INSERT INTO games (id, status, winner_team, created_by, played_at, expires_at)
        VALUES (${id}, 'verified', 1, ${d.id}, now(), now() + interval '7 days')`;
      await sql`INSERT INTO game_players (game_id, user_id, team) VALUES (${id}, ${d.id}, 1)`;
    }
    const blocked = await a.call('/potjes', 'POST', { team1: [a.id, b.id], team2: [c.id, d.id], winnerTeam: 1 });
    assert.equal(blocked.status, 429);
    assert.equal(blocked.body.error, 'SCHUSS_TOO_MANY_TODAY');
    assert.match(blocked.body.message, /Speler-94/);
    const other = await newPlayer(95);
    const fine = await a.call('/potjes', 'POST', { team1: [a.id, b.id], team2: [c.id, other.id], winnerTeam: 1 });
    assert.equal(fine.status, 200);
  });

  test('de webversie en de API naast elkaar', async () => {
    const { mkdtempSync, writeFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const { join } = await import('node:path');
    const dir = mkdtempSync(join(tmpdir(), 'schuss-web-'));
    writeFileSync(join(dir, 'index.html'), '<html><head><meta name="viewport" content="x"></head><body>app</body></html>');
    writeFileSync(join(dir, 'logo.txt'), 'logo');
    const { createApp } = await import('../src/app.js');
    const web = createApp({ webDir: dir });
    const page = await web.request('/ranglijst');
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /apple-mobile-web-app-capable/);
    assert.match(html, /maximum-scale=1/);
    assert.equal(await (await web.request('/logo.txt')).text(), 'logo');
    assert.equal((await web.request('/manifest.webmanifest')).status, 200);
    const api = await web.request('/api/ranglijst');
    assert.equal(api.status, 401, 'de API blijft de API');
    assert.equal((await web.request('/api/health')).status, 200);
  });

  test('account verwijderen', async () => {
    const p = await newPlayer(77);
    const [p1, p2] = players;
    const open = await p1.call('/potjes', 'POST', { team1: [p1.id, p.id], team2: [p2.id, players[2].id], winnerTeam: 1 });
    assert.equal((await p.call('/me', 'DELETE')).status, 200);
    assert.equal((await p.call('/home')).status, 401);
    assert.equal((await p1.call(`/potjes/${open.body.game.id}`)).body.status, 'cancelled');
    assert.equal((await p1.call(`/spelers/${p.id}`)).status, 404);
    const relogin = await client()('/auth/login', 'POST', { email: `speler77-${run}@test.local`, password: 'een-goed-wachtwoord' });
    assert.equal(relogin.status, 401);
  });

  test('de demo staat los van de echte wereld', async () => {
    const anon = client();
    const wrong = await anon('/auth/login', 'POST', { email: 'demo@schuss.vtk.be', password: 'fout' });
    assert.equal(wrong.status, 401);
    const taken = await anon('/auth/register', 'POST', { name: 'Nep', email: 'demo@schuss.vtk.be', password: 'een-goed-wachtwoord' });
    assert.equal(taken.status, 409, JSON.stringify(taken.body));

    // Begin met een verse demowereld, wat een vorige run er ook in deed.
    const old = await anon('/auth/login', 'POST', { email: 'demo@schuss.vtk.be', password: 'demo' });
    assert.equal((await client(old.body.token)('/me', 'DELETE')).status, 200);

    const login = await anon('/auth/login', 'POST', { email: ' Demo@Schuss.vtk.be ', password: 'demo' });
    assert.equal(login.status, 200, JSON.stringify(login.body));
    assert.ok(login.body.token.startsWith('demo.'));
    const demo = client(login.body.token);

    // Een gevulde wereld: een profiel, potjes om te bevestigen, een ranglijst met enkel nepspelers.
    const home = await demo('/home');
    assert.equal(home.status, 200);
    assert.equal(home.body.me.profile.kring.slug, 'vtk');
    assert.ok(home.body.me.profile.games > 5);
    assert.equal(home.body.toApprove.length, 2);
    assert.equal(home.body.waiting.length, 1);
    const board = await demo('/ranglijst');
    assert.ok(board.body.entries.some((e: any) => e.player.name === 'Demo Speler'));
    assert.ok(!board.body.entries.some((e: any) => e.player.name.includes(run)), 'geen echte spelers in de demo');

    // Echte spelers zien niets van de demo, en omgekeerd.
    const [p1] = players;
    const real = await p1.call('/ranglijst');
    assert.ok(!real.body.entries.some((e: any) => e.player.name === 'Demo Speler'));
    assert.equal((await p1.call('/spelers?q=Demo')).body.players.length, 0);
    assert.equal((await demo(`/spelers/${p1.id}`)).status, 404);
    assert.equal((await demo(`/spelers?q=${run}`)).body.players.length, 0);

    // Een nieuw potje telt in de demo meteen: de medespelers bevestigen zelf.
    const me = home.body.me.userId;
    const others = (await demo('/spelers?q=a')).body.players.filter((p: any) => p.userId !== me).slice(0, 3);
    const game = await demo('/potjes', 'POST', { team1: [me, others[0].userId], team2: [others[1].userId, others[2].userId], winnerTeam: 1 });
    assert.equal(game.status, 200, JSON.stringify(game.body));
    assert.equal(game.body.game.status, 'verified');
    assert.ok(game.body.game.viewer.delta > 0);

    // Een kring die de demo aanmaakt, blijft in de demo.
    const kring = await demo('/kringen', 'POST', { name: `Demokring ${run}` });
    assert.equal(kring.status, 200, JSON.stringify(kring.body));
    assert.ok(!(await p1.call('/kringen')).body.kringen.some((k: any) => k.name === `Demokring ${run}`));

    // Opnieuw inloggen binnen de paar uur houdt de wereld; na het verwijderen begint ze opnieuw.
    const again = client((await anon('/auth/login', 'POST', { email: 'demo@schuss.vtk.be', password: 'demo' })).body.token);
    assert.equal((await again('/home')).body.me.profile.games, home.body.me.profile.games + 1);
    assert.equal((await again('/me', 'DELETE')).status, 200);
    const fresh = client((await anon('/auth/login', 'POST', { email: 'demo@schuss.vtk.be', password: 'demo' })).body.token);
    assert.equal((await fresh('/home')).body.me.profile.games, home.body.me.profile.games);
    assert.equal((await demo('/home')).status, 401, 'de oude demosessie is weg');
  });
}
