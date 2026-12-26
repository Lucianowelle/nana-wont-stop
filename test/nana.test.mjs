import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { WIDTH, HOLE, YARN, SPRITES, COLOURWAYS, band, wrapWords, knittable, stripes } from '../src/knit.mjs';
import { cast, visit, judge, reply, acceptNote, REPLIES, DAY } from '../src/nana.mjs';
import { findConnector, fromGitHub, discover, readGitHub } from '../src/connector.mjs';
import { sampleVisits } from '../public/sample.mjs';
import { makeNana, serve } from '../server.mjs';

const T = Date.UTC(2026, 11, 26, 15);
const ev = (o) => ({ id: 'x' + Math.random(), kind: 'commit', repo: 'soup', text: 'add spoon', at: T - 36e5, url: '', ...o });
const sound = (rows) => rows.every((r) => r.length === WIDTH && [...r].every((c) => c === HOLE || YARN[c]));

test('every sprite is rectangular and every band is a whole number of good stitches', () => {
  for (const [name, art] of Object.entries(SPRITES)) {
    assert.equal(new Set(art.map((r) => r.length)).size, 1, name);
    for (let seed = 0; seed < COLOURWAYS.length * 3; seed++) assert.ok(sound(band({ motif: name, words: 'Ñandú & co: "¿qué?" 日本 🧶 ~{}', seed: seed * 17 })), name);
  }
  assert.ok(sound(stripes(9)));
});
test('words fit the sweater', () => {
  assert.equal(knittable('Ñandú 🧶 ok'), 'NANDU OK');
  for (const w of ['a'.repeat(300), 'one two three four five six seven eight nine ten', '']) for (const l of wrapWords(w)) assert.ok(l.length <= 15, l);
});
test('two bands in a row never share a ground colour', () => {
  let s = cast(T); let last = '';
  for (let i = 0; i < 60; i++) { const from = s.rows.length; s = reply(s, 'lovely', T + i); assert.notEqual(s.rows[from][1], last); last = s.rows.at(-1)[0]; }
});
test('temporary fixes become holes, are held against you, and can be forgiven', () => {
  let s = visit(cast(T), [ev({ id: 'a', text: 'temporary fix' })], { now: T });
  assert.equal(s.pins[0].motif, 'moth'); assert.ok(s.rows.some((r) => r.includes(HOLE))); assert.equal(s.grudges.length, 1);
  s = visit(s, [], { now: T + 3 * DAY });
  assert.match(s.pins.at(-1).title, /^Day 3/);
  s = visit(s, [ev({ id: 'b', text: 'remove the hack properly', at: T + 3.5 * DAY })], { now: T + 4 * DAY });
  assert.equal(s.grudges.some((g) => g.id === 'a'), false); assert.ok(s.pins.some((p) => p.title === 'Forgiven'));
});
test('time of day follows the wearer, not the server', () => {
  const late = ev({ at: Date.UTC(2026, 11, 23, 6) });
  assert.equal(judge(late, 'America/Argentina/Buenos_Aires').motif, 'bat'); assert.equal(judge(late, 'UTC').motif, 'goose');
});
test('the same thing is never knitted twice, and extras become stripes', () => {
  const many = Array.from({ length: 9 }, (_, i) => ev({ id: 'm' + i, at: T - i * 1000 }));
  const a = visit(cast(T), many, { now: T });
  assert.equal(a.pins.length, 4); assert.match(a.pins[3].note, /^6 more/);
  const b = visit(a, many, { now: T + 36e5 });
  assert.equal(b.rows.length, a.rows.length); assert.equal(b.idle, true);
});
test('asking her to stop makes it longer than anything else', () => {
  const grow = Object.fromEntries(Object.keys(REPLIES).map((k) => [k, reply(cast(T), k, T).rows.length]));
  assert.ok(Object.values(grow).every((n) => n > 0)); assert.ok(grow.stop > grow.lovely && grow.stop > grow.long);
  assert.throws(() => reply(cast(T), 'constructor', T));
});
test('model notes are checked', () => {
  assert.equal(acceptNote('Visit https://bad.example now for free wool'), null); assert.equal(acceptNote('<b>hello</b> dear, eat something'), null);
  assert.equal(acceptNote('ok'), null); assert.ok(acceptNote('You were up at three again. I made bats, dear.'));
});
test('the sample week hangs together', () => {
  let s = cast(T - 7 * DAY); for (const v of sampleVisits(T)) s = visit(s, v.events, { now: v.now, sample: true });
  assert.ok(sound(s.rows)); assert.ok(s.pins.every((p) => p.row + p.height <= s.rows.length && p.sample));
});

const list = { connected: [{ provider: 'github', gateway_base_url: 'http://sprite.internal/v1/gateway/github/conn_1/' }], available: [{ provider: 'openrouter', setup_url: 'x' }] };
const zero = '0'.repeat(40);
const raw = [
  { id: '1', type: 'PushEvent', public: true, repo: { name: 'lu/soup' }, created_at: '2026-12-26T10:00:00Z', payload: { before: 'aaa', head: 'bbb' } },
  { id: '2', type: 'ReleaseEvent', public: true, repo: { name: 'lu/soup' }, created_at: '2026-12-26T11:00:00Z', payload: { action: 'published', release: { tag_name: 'v1', html_url: 'https://github.com/lu/soup/releases/v1' } } },
  { id: '3', type: 'PushEvent', public: true, repo: { name: 'lu/gone' }, created_at: '2026-12-26T09:00:00Z', payload: { before: zero, head: 'ccc' } },
  { id: '5', type: 'PullRequestEvent', public: true, repo: { name: 'lu/soup' }, created_at: '2026-12-26T10:30:00Z', payload: { action: 'merged', number: 7, pull_request: { number: 7 } } },
  { id: '6', type: 'PullRequestEvent', public: true, repo: { name: 'lu/soup' }, created_at: '2026-12-26T10:20:00Z', payload: { action: 'closed', number: 6, pull_request: { number: 6 } } },
  { id: '4', type: 'WatchEvent', public: false, repo: { name: 'secret/plans' }, created_at: '2026-12-26T09:00:00Z', payload: {} },
];
const fake = async (url, init = {}) => {
  fake.calls.push({ url: String(url), auth: init.headers?.authorization });
  const p = String(url);
  const ok = (b) => new Response(JSON.stringify(b));
  if (p.endsWith('/list')) return p.startsWith('http://sprite.internal') ? ok(list) : new Response('', { status: 404 });
  if (p.endsWith('/user')) return ok({ login: 'lu' });
  if (p.includes('/events/public')) return ok(raw);
  if (p.endsWith('/pulls/7')) return ok({ title: 'Warmer soup' });
  if (p.includes('/compare/aaa...bbb')) return ok({ commits: [{ sha: 'b1', author: { login: 'lu' }, commit: { message: 'fix soup', author: { date: '2026-12-26T09:59:00Z' } } }, { sha: 'b2', author: { login: 'someone-else' }, commit: { message: 'not mine', author: { date: '2026-12-26T09:59:00Z' } } }] });
  return new Response('', { status: 404 });
};
fake.calls = [];
test('finds the connector and reads GitHub through it without holding a token', async () => {
  assert.equal(findConnector(list, 'github'), 'http://sprite.internal/v1/gateway/github/conn_1'); assert.equal(findConnector(list, 'openrouter'), null);
  const base = await discover('github', { fetcher: fake, env: {} });
  const { events } = await readGitHub(base, { fetcher: fake });
  assert.deepEqual(events.map((e) => [e.kind, e.text]), [['commit', 'fix soup'], ['release', 'v1'], ['merge', 'Warmer soup']]);
  assert.ok(fake.calls.every((c) => !c.auth)); assert.ok(!JSON.stringify(fromGitHub(raw)).includes('plans'));
});
test('the server knits, remembers after a restart, and keeps strangers in line', async () => {
  const file = join(await mkdtemp(join(tmpdir(), 'nana-')), 's.json');
  const opts = { file, fetcher: fake, env: {}, clock: () => T };
  const srv = serve(makeNana(opts)).listen(0); const url = `http://127.0.0.1:${srv.address().port}`;
  const post = (p, b) => fetch(url + p, { method: 'POST', body: b });
  try {
    const a = await (await post('/api/look')).json();
    assert.equal(a.login, 'lu'); assert.equal(a.trouble, null); assert.ok(a.rows.length > 20); assert.equal('seen' in a, false);
    const both = await Promise.all([post('/api/say', '{"kind":"stop"}'), post('/api/say', '{"kind":"stop"}')]);
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 429]);
    assert.equal((await post('/api/say', 'nope')).status, 429);
    assert.equal((await fetch(url + '/../server.mjs')).status, 404); assert.equal((await fetch(url + '/constructor')).status, 404);
    for (const p of ['/', '/app.mjs', '/knit.mjs', '/nana.mjs', '/sample.mjs']) assert.equal((await fetch(url + p)).status, 200, p);
    const again = await makeNana(opts).read();
    assert.equal(again.rows.length, JSON.parse(await readFile(file, 'utf8')).rows.length);
  } finally { srv.close(); }
});
test('without a connector she says so and keeps the sweater', async () => {
  const file = join(await mkdtemp(join(tmpdir(), 'nana-')), 's.json');
  const nana = makeNana({ file, env: {}, clock: () => T, fetcher: async () => new Response('', { status: 403 }) });
  await nana.look(); assert.match((await nana.read()).trouble, /connector/);
});
test('a revert is a ghost even when it mentions a fire', () => assert.equal(judge(ev({ text: 'Revert "hotfix: prod is on fire"' })).motif, 'ghost'));
