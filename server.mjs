// Runs on the Sprite. No dependencies, one process, state in one JSON file on the Sprite's disk.
import http from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cast, visit, reply, acceptNote } from './src/nana.mjs';
import { discover, readGitHub, wordNote } from './src/connector.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const FILES = {
  '/': ['public/index.html', 'text/html; charset=utf-8'], '/app.mjs': ['public/app.mjs', 'text/javascript; charset=utf-8'],
  '/knit.mjs': ['src/knit.mjs', 'text/javascript; charset=utf-8'], '/nana.mjs': ['src/nana.mjs', 'text/javascript; charset=utf-8'],
  '/sample.mjs': ['public/sample.mjs', 'text/javascript; charset=utf-8'],
};
const MAX_ROWS = 40000;

export function makeNana({ file, env = process.env, fetcher = fetch, clock = Date.now }) {
  let state; let queue = Promise.resolve(); let trouble = null; let login = null;
  const every = Number(env.NANA_EVERY_HOURS || 6) * 36e5;
  const load = async () => {
    if (state) return state;
    try { state = JSON.parse(await readFile(file, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') throw e; state = cast(clock()); }
    return state;
  };
  const save = async (next) => {
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file + '.tmp', JSON.stringify(next));
    await rename(file + '.tmp', file);
    state = next;
  };
  // One pair of hands: everything that touches the sweater waits its turn.
  const turn = (fn) => { const run = queue.then(fn); queue = run.catch(() => {}); return run; };

  const look = () => turn(async () => {
    const s = await load();
    if (clock() - s.lastLook < 6e4) return s;
    try {
      const base = await discover('github', { fetcher, env });
      if (!base) throw new Error('No GitHub connector is open to this Sprite yet');
      const got = await readGitHub(base, { fetcher, login: env.NANA_GITHUB_LOGIN });
      login = got.login;
      let next = visit(s, got.events, { now: clock(), timeZone: env.NANA_TZ || 'UTC' });
      if (env.NANA_MODEL && next.notes.length > s.notes.length) {
        try {
          const router = await discover('openrouter', { fetcher, env });
          const note = router && acceptNote(await wordNote(router, env.NANA_MODEL, next.notes.at(-1).text, { fetcher }));
          if (note) next = { ...next, notes: [...next.notes.slice(0, -1), { ...next.notes.at(-1), text: note }] };
        } catch { /* her own words are fine */ }
      }
      trouble = null;
      await save(next);
    } catch (e) { trouble = e.message; await save({ ...s, lastLook: clock() }); }
    return state;
  });
  return {
    look,
    say: (kind) => turn(async () => {
      const s = await load();
      if (s.rows.length > MAX_ROWS) return s;
      await save(reply(s, kind, clock()));
      return state;
    }),
    read: async () => {
      const s = await load();
      if (clock() - s.lastLook > every) look().catch(() => {});
      const { seen, ...open } = s;
      return { ...open, login, trouble };
    },
  };
}

export function serve(nana) {
  const lastSaid = new Map();
  return http.createServer(async (req, res) => {
    const send = (code, body, type = 'application/json; charset=utf-8') => {
      res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; font-src https://cdn.jsdelivr.net; img-src 'self' data: blob:; frame-ancestors *" });
      res.end(type.startsWith('application/json') ? JSON.stringify(body) : body);
    };
    try {
      const { pathname } = new URL(req.url, 'http://nana');
      if (req.method === 'GET' && Object.hasOwn(FILES, pathname)) return send(200, await readFile(join(HERE, FILES[pathname][0])), FILES[pathname][1]);
      if (req.method === 'GET' && pathname === '/api/sweater') return send(200, await nana.read());
      if (req.method === 'POST' && pathname === '/api/look') { await nana.look(); return send(200, await nana.read()); }
      if (req.method === 'POST' && pathname === '/api/say') {
        const who = String(req.headers['fly-client-ip'] ?? req.headers['x-forwarded-for'] ?? req.socket.remoteAddress).split(',')[0];
        if (Date.now() - (lastSaid.get(who) ?? 0) < 2500) return send(429, { error: 'One at a time, dear.' });
        if (lastSaid.size > 5000) lastSaid.clear();
        let body = '';
        for await (const part of req) { body += part; if (body.length > 200) return send(413, { error: 'Keep it short, dear.' }); }
        let kind;
        try { kind = JSON.parse(body).kind; } catch { return send(400, { error: 'Speak up, dear.' }); }
        if (!['lovely', 'long', 'stop'].includes(kind)) return send(400, { error: 'Nana only understands three things.' });
        lastSaid.set(who, Date.now());
        await nana.say(kind);
        return send(200, await nana.read());
      }
      return send(404, { error: 'Not in this drawer.' });
    } catch (e) { console.error(e); return send(500, { error: 'Nana dropped a stitch.' }); }
  });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const nana = makeNana({ file: process.env.NANA_FILE || join(HERE, 'data', 'sweater.json') });
  const port = Number(process.env.PORT || 8080);
  serve(nana).listen(port, () => console.log(`Nana is knitting on :${port}`));
  nana.read().catch(console.error);
}
