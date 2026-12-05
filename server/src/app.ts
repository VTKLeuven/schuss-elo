import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { z, ZodError } from 'zod';

import { deleteAccount, deleteSession, login, register, throttle, userForToken } from './auth.js';
import { SCHUSS_ERROR, SCHUSS_PASSWORD_MIN, type SchussAuthConfig } from './contract.js';
import { inDemo, isDemo } from './db.js';
import { DEMO_EMAIL, demoConfirm, demoLogin, isDemoLogin, isDemoToken } from './demo.js';
import { fail, HttpError } from './errors.js';
import {
  cancelGame,
  createGame,
  createKring,
  getGame,
  kringStandings,
  leaderboard,
  listGames,
  listKringen,
  playerProfile,
  schussHome,
  schussMe,
  searchPlayers,
  setKring,
  setName,
  buyMat,
  shop,
  useMat,
  voteGame,
} from './service.js';
import { callback, exchange, startUrl, vtkEnabled } from './vtk.js';
import { mountPages } from './pages.js';
import { mountWeb } from './web.js';

/**
 * De HTTP-routes. Dun: valideren, wie er belt bepalen, en de functie uit
 * `service.ts` of `auth.ts` aanroepen. Elke fout wordt `{ error, message }` met
 * een code uit het contract.
 */

type Env = { Variables: { userId: string; token: string } };

const name = z.string().trim().min(2, 'Naam: minstens 2 tekens').max(60);
const email = z.string().trim().toLowerCase().email('Geen geldig e-mailadres').max(200);
const id = z.string().trim().min(1).max(80);

const schemas = {
  register: z.object({ name, email, password: z.string().min(SCHUSS_PASSWORD_MIN).max(200) }).strict(),
  login: z.object({ email: z.string().trim().max(200), password: z.string().max(200) }).strict(),
  exchange: z.object({ code: z.string().max(200), verifier: z.string().min(43).max(128) }).strict(),
  profile: z.object({ kringId: id.nullable().optional(), name: name.optional() }).strict(),
  kring: z.object({ name: z.string().max(80) }).strict(),
  mat: z.object({ matId: z.string().min(1).max(80) }).strict(),
  game: z
    .object({
      team1: z.tuple([id, id]),
      team2: z.tuple([id, id]),
      winnerTeam: z.union([z.literal(1), z.literal(2)]),
      playedAt: z.iso.datetime({ offset: true }).optional(),
    })
    .strict(),
  vote: z.object({ approve: z.boolean() }).strict(),
};

async function body<T>(c: Context, schema: z.ZodType<T>): Promise<T> {
  const length = Number(c.req.header('content-length') ?? '0');
  if (length > 32 * 1024) throw fail(SCHUSS_ERROR.invalidRequest, 'Aanvraag te groot.');
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch {
    throw fail(SCHUSS_ERROR.invalidRequest, 'Onleesbare aanvraag.');
  }
  return schema.parse(raw);
}

function clientIp(c: Context): string {
  // Achter Caddy: de laatste waarde is wat Caddy zelf toevoegde. De eerste kan de bezoeker verzinnen.
  const forwarded = c.req.header('x-forwarded-for')?.split(',').map((v) => v.trim()).filter(Boolean);
  return forwarded?.at(-1) || c.req.header('x-real-ip') || 'local';
}

/**
 * De API staat onder `/api`. Al de rest is de webversie van de app (uit
 * `WEB_DIR`, zie `web.ts`), zodat schuss.vtk.be in de browser werkt zonder de
 * echte app.
 */
export function createApp(options: { webDir?: string } = {}) {
  const root = new Hono<Env>();
  const app = new Hono<Env>();

  // Geen cookies, enkel een Bearer-token: CORS openzetten is dus veilig, en nodig voor de webversie.
  root.use('/api/*', cors({ origin: '*', allowHeaders: ['Authorization', 'Content-Type'], allowMethods: ['GET', 'POST', 'PUT', 'DELETE'] }));

  root.onError((error, c) => {
    if (error instanceof HttpError) return c.json({ error: error.code, message: error.message }, error.status as 400);
    if (error instanceof ZodError) {
      const first = error.issues[0];
      return c.json({ error: SCHUSS_ERROR.invalidRequest, message: first?.message ?? 'De aanvraag klopt niet.' }, 400);
    }
    console.error('[schuss] onverwachte fout', error);
    return c.json({ error: SCHUSS_ERROR.serverError, message: 'Er ging iets mis. Probeer het straks opnieuw.' }, 500);
  });

  root.notFound((c) => c.json({ error: SCHUSS_ERROR.notFound, message: 'Niet gevonden.' }, 404));

  app.get('/health', (c) => c.json({ ok: true }));

  // --- Inloggen -------------------------------------------------------------

  app.get('/auth/config', (c) => c.json({ password: true, vtk: vtkEnabled } satisfies SchussAuthConfig));

  app.post('/auth/register', async (c) => {
    throttle(`register:${clientIp(c)}`);
    const input = await body(c, schemas.register);
    if (input.email === DEMO_EMAIL) throw fail(SCHUSS_ERROR.emailTaken);
    return c.json(await register(input));
  });

  app.post('/auth/login', async (c) => {
    const input = await body(c, schemas.login);
    throttle(`login:${clientIp(c)}`);
    throttle(`login:${input.email.toLowerCase()}`);
    if (isDemoLogin(input.email, input.password)) return c.json(await demoLogin());
    return c.json(await login(input));
  });

  app.get('/auth/vtk/start', async (c) => {
    const target = await startUrl(c.req.query('return') ?? '', c.req.query('challenge') ?? '');
    return c.redirect(target, 302);
  });

  app.get('/auth/vtk/callback', async (c) => {
    const target = await callback({ code: c.req.query('code'), state: c.req.query('state'), error: c.req.query('error') });
    return c.redirect(target, 302);
  });

  app.post('/auth/vtk/exchange', async (c) => {
    throttle(`exchange:${clientIp(c)}`);
    const { code, verifier } = await body(c, schemas.exchange);
    return c.json(await exchange(code, verifier));
  });

  // --- Alles hieronder vraagt een sessie ------------------------------------

  const authed = new Hono<Env>();
  authed.use('*', async (c, next) => {
    const header = c.req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    const handle = async () => {
      const userId = token ? await userForToken(token) : null;
      if (!userId) throw fail(SCHUSS_ERROR.unauthenticated);
      c.set('userId', userId);
      c.set('token', token);
      await next();
    };
    // Een demosessie leeft in de demowereld, en alles wat ze doet ook (zie `demo.ts`).
    await (isDemoToken(token) ? inDemo(handle) : handle());
  });

  authed.post('/auth/logout', async (c) => {
    await deleteSession(c.get('token'));
    return c.json({ ok: true });
  });

  authed.delete('/me', async (c) => {
    await deleteAccount(c.get('userId'));
    return c.json({ ok: true });
  });

  authed.get('/home', async (c) => c.json(await schussHome(c.get('userId'))));

  authed.get('/me', async (c) => c.json(await schussMe(c.get('userId'))));

  authed.put('/me', async (c) => {
    const input = await body(c, schemas.profile);
    const userId = c.get('userId');
    if (input.name !== undefined) await setName(userId, input.name);
    if (input.kringId !== undefined) return c.json(await setKring(userId, input.kringId));
    return c.json(await schussMe(userId));
  });

  authed.get('/kringen', async (c) => c.json({ kringen: await listKringen() }));

  authed.post('/kringen', async (c) => {
    const { name: kringName } = await body(c, schemas.kring);
    return c.json(await createKring(c.get('userId'), kringName));
  });

  authed.get('/kringen/stand', async (c) => c.json({ standings: await kringStandings() }));

  authed.get('/ranglijst', async (c) =>
    c.json(await leaderboard(c.get('userId'), { kringSlug: c.req.query('kring')?.trim() || undefined })),
  );

  authed.get('/spelers', async (c) => c.json(await searchPlayers(c.get('userId'), (c.req.query('q') ?? '').slice(0, 80))));

  authed.get('/spelers/:id', async (c) => c.json(await playerProfile(c.get('userId'), c.req.param('id'))));

  authed.get('/potjes', async (c) =>
    c.json(
      await listGames(c.get('userId'), {
        playerId: c.req.query('speler') || undefined,
        cursor: c.req.query('cursor') || undefined,
      }),
    ),
  );

  authed.post('/potjes', async (c) => {
    const result = await createGame(c.get('userId'), await body(c, schemas.game));
    return c.json(isDemo() ? await demoConfirm(c.get('userId'), result) : result);
  });

  authed.get('/potjes/:id', async (c) => c.json(await getGame(c.get('userId'), c.req.param('id'))));

  authed.delete('/potjes/:id', async (c) => c.json(await cancelGame(c.get('userId'), c.req.param('id'))));

  authed.post('/potjes/:id/stem', async (c) => {
    const { approve } = await body(c, schemas.vote);
    return c.json(await voteGame(c.get('userId'), c.req.param('id'), approve));
  });

  authed.get('/shop', async (c) => c.json(await shop(c.get('userId'))));

  authed.post('/shop/kopen', async (c) => {
    const { matId } = await body(c, schemas.mat);
    return c.json(await buyMat(c.get('userId'), matId));
  });

  authed.post('/shop/gebruiken', async (c) => {
    const { matId } = await body(c, schemas.mat);
    return c.json(await useMat(c.get('userId'), matId));
  });

  app.route('/', authed);

  root.route('/api', app);
  mountPages(root);
  if (options.webDir) mountWeb(root, options.webDir);
  return root;
}
