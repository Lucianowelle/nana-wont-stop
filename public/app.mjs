import { YARN, HOLE, WIDTH, SPRITES, letterRows, metres, hash } from './knit.mjs';
import { cast, visit, reply, REPLIES } from './nana.mjs';
import { sampleVisits } from './sample.mjs';

const $ = (s, root = document) => root.querySelector(s);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const W = 12; const H = 11;
const COLOURS = { ...YARN, s: '#f4b48c', h: '#d9d2e6', H: '#b3a7c9', L: '#cdeeff', c: '#ff7f8f' };

// One stitch per colour, drawn once: two leaning loops, lit from the left.
const tiles = {};
function tile(key) {
  if (tiles[key]) return tiles[key];
  const c = document.createElement('canvas'); c.width = W; c.height = H + 5;
  const g = c.getContext('2d');
  g.fillStyle = COLOURS[key]; g.fillRect(0, 0, W, H + 5); g.fillStyle = '#0005'; g.fillRect(0, 0, W, H + 5);
  for (const side of [-1, 1]) {
    g.save(); g.translate(W / 2 + side * W / 4, H / 2 + 2.4); g.rotate(side * -0.42);
    g.beginPath(); g.ellipse(0, 0, W / 4 + 0.4, H * 0.66, 0, 0, 7); g.fillStyle = COLOURS[key]; g.fill();
    g.beginPath(); g.ellipse(-0.7, -1, W / 9, H * 0.42, 0, 0, 7); g.fillStyle = side < 0 ? '#ffffff52' : '#ffffff26'; g.fill();
    g.restore();
  }
  return (tiles[key] = c);
}
function knit(rows) {
  const c = document.createElement('canvas'); c.width = rows[0].length * W; c.height = rows.length * H;
  const g = c.getContext('2d');
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) if (COLOURS[row[x]]) g.drawImage(tile(row[x]), 0, 0, W, H, x * W, y * H, W, H); });
  g.lineCap = 'round'; g.lineWidth = 2.6;
  rows.forEach((row, y) => { for (let x = 0; x < row.length; x++) {
    if (row[x] !== HOLE) continue;
    const near = [[x, y - 1], [x - 1, y], [x + 1, y]].find(([a, b]) => COLOURS[rows[b]?.[a]]);
    if (!near || (x * 7 + y * 5) % 3 === 0) continue;
    g.strokeStyle = COLOURS[rows[near[1]][near[0]]]; g.beginPath(); g.moveTo(near[0] * W + W / 2, near[1] * H + H / 2);
    g.bezierCurveTo(x * W + 16, y * H + 3, x * W - 5, y * H + 11, x * W + ((x * 5 + y) % 13), y * H + 13 + (x % 3) * 6); g.stroke();
  } });
  return c;
}

function portrait(blink) {
  const inside = (x, y, cx, cy, rx, ry) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1;
  const rows = [];
  for (let y = 0; y < 46; y++) {
    let r = '';
    for (let x = 0; x < 44; x++) {
      const m = Math.abs(x - 21.5); let k = (x + y) % 8 < 4 ? 't' : 'v';
      if (inside(x, y, 21.5, 47, 20, 12)) k = (x + y * 2) % 6 < 3 ? 'p' : 'l';
      if (inside(x, y, 21.5, 8, 7, 6)) k = (x + y) % 4 ? 'h' : 'H';
      if (inside(x, y, 21.5, 20, 15, 13)) k = (x * y) % 5 ? 'h' : 'H';
      if (inside(x, y, 21.5, 24, 11.5, 13)) k = 's';
      if (y === 15 && m < 9) k = x % 3 ? 'h' : 'H';
      if (inside(m, y, 7, 31, 3, 2)) k = 'c';
      if (inside(m, y, 7, 23, 6.6, 6)) k = 'r';
      if (inside(m, y, 7, 23, 4.7, 4.2)) k = 'L';
      if (y === 23 && m < 1.5) k = 'r';
      if (inside(m, y, 6.4, 23.5, 1.9, blink ? 0.4 : 2.2)) k = 'k';
      if (!blink && Math.abs(m - 5.5) < 0.6 && y === 22) k = 'w';
      if (inside(x, y, 21.5, 29, 1.6, 2)) k = 'o';
      if ((y === 34 && m < 4) || (y === 33 && m > 3.6 && m < 5.6)) k = 'r';
      if (inside(m, y, 13.5, 32, 1.6, 2)) k = 'm';
      r += k;
    }
    rows.push(r);
  }
  return knit(rows);
}

function sleeve(seed, side) {
  const keys = 'rgmptovbln'; const a = keys[seed % 10]; const b = keys[(seed >> 3) % 10] === a ? 'w' : keys[(seed >> 3) % 10];
  const rows = [];
  for (let y = 0; y < 62; y++) {
    const half = y < 44 ? 15 - y * 0.13 : y < 49 ? 7 : Math.sqrt(Math.max(0, 1 - ((y - 54) / 7.5) ** 2)) * 8.5;
    const thumb = y > 49 && y < 57 ? 5 - Math.abs(y - 53) : 0;
    let r = '';
    for (let x = 0; x < 34; x++) {
      const d = x - 16.5; const reach = (side === 'left' ? d < 0 : d > 0) ? half + thumb : half;
      r += Math.abs(d) > reach ? ' ' : y >= 49 ? 'p' : y >= 44 ? (x % 2 ? 'w' : 'k') : Math.floor((y + Math.abs(d) * 0.6) / 4) % 2 ? a : b;
    }
    rows.push(r);
  }
  return knit(rows);
}

// A sweater is shown newest first, the way knitting hangs from the needles.
function pieces(state) {
  const out = []; let at = 0;
  for (const p of [...state.pins].sort((a, b) => a.row - b.row)) {
    if (p.row > at) out.push({ from: at, to: p.row });
    out.push({ from: p.row, to: p.row + p.height, pin: p }); at = p.row + p.height;
  }
  if (at < state.rows.length) out.push({ from: at, to: state.rows.length });
  return out;
}

const fabric = $('.fabric'); const sweater = $('.sweater');
const lazy = new IntersectionObserver((seen) => seen.forEach((s) => { if (s.isIntersecting) { lazy.unobserve(s.target); s.target.draw(); } }), { rootMargin: '900px' });
let shown = 0; let sleeves = 0;

function hang(state, p, index) {
  const rows = state.rows.slice(p.from, p.to);
  const box = el('div', 'piece'); const cloth = el('div', 'cloth');
  cloth.style.aspectRatio = `${WIDTH * W} / ${rows.length * H}`;
  const side = index % 2 ? 'left' : 'right';
  box.append(cloth);
  box.draw = () => {
    if (cloth.firstChild) return;
    cloth.append(knit(rows));
    if (box.dataset.sleeve) { const s = sleeve(hash(rows[0] + index), side); s.className = `sleeve ${side}`; box.append(s); }
  };
  if (p.pin && index % 3 === 1) { box.dataset.sleeve = 1; sleeves++; }
  if (p.pin) {
    const away = side === 'left' ? 'right' : 'left';
    const tag = el('div', `tag ${away}`); tag.id = `tag-${index}`;
    tag.append(el('b', '', p.pin.title), p.pin.note);
    const pin = el('button', 'pin', '?'); pin.setAttribute('aria-label', `What Nana says about: ${p.pin.title}`); pin.setAttribute('aria-expanded', 'false'); pin.setAttribute('aria-controls', tag.id);
    pin.onclick = () => pin.setAttribute('aria-expanded', String(tag.classList.toggle('open')));
    box.append(pin, tag);
  }
  fabric.prepend(box);
  lazy.observe(box);
  return { box, cloth, rows };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function grow({ box, cloth, rows }) {
  box.draw();
  if (calm) return;
  const full = cloth.getBoundingClientRect().height; const step = full / rows.length;
  box.classList.add('growing'); sweater.classList.add('knitting'); cloth.style.aspectRatio = 'auto';
  for (let n = 1; n <= rows.length; n++) { cloth.style.height = `${n * step}px`; await wait(38); }
  cloth.style.height = ''; cloth.style.aspectRatio = `${WIDTH * W} / ${rows.length * H}`;
  box.classList.remove('growing'); sweater.classList.remove('knitting');
}

function talk(state, sample) {
  const note = state.notes.at(-1);
  $('.note').textContent = note ? note.text : 'I have cast on, dear. Do something and I will knit it.';
  const bits = [`${metres(state.rows).toFixed(2)} m long`, `${sleeves} ${sleeves === 1 ? 'sleeve' : 'sleeves'}`, `${state.grudges.length} ${state.grudges.length === 1 ? 'grudge' : 'grudges'} held`];
  $('.facts').textContent = `${bits.join(', ')}. ` + (sample ? 'Sample sweater: these commits are made up.' : state.trouble ? `Nana cannot see GitHub right now: ${state.trouble}.` : state.login ? `Knitted for ${state.login}.` : '');
}

async function show(state, { live, sample }) {
  const all = pieces(state); const fresh = all.slice(shown); const first = shown; shown = all.length;
  const still = live ? fresh.length - (first ? fresh.length : 1) : fresh.length;
  for (let i = 0; i < still; i++) hang(state, fresh[i], first + i);
  talk(state, sample);
  for (let i = still; i < fresh.length; i++) await grow(hang(state, fresh[i], first + i));
  talk(state, sample);
}

async function call(path, body) {
  const res = await fetch(path, body ? { method: 'POST', body: JSON.stringify(body) } : undefined);
  if (!(res.headers.get('content-type') ?? '').includes('json')) throw new Error('no Sprite here');
  const got = await res.json();
  if (!res.ok) throw Object.assign(new Error(got.error), { nana: true });
  return got;
}

function decorate() {
  const lights = $('.lights');
  for (let i = 0; i < Math.ceil(innerWidth / 58); i++) { const b = el('i'); b.style = `--c:${['#ff2d46', '#ffd21f', '#23d16b', '#29a8ff', '#ff5cf0'][i % 5]};--d:${-(i * 7 % 5) * 0.37}s`; lights.append(b); }
  const word = letterRows("NANA WON'T STOP", 'g', 'w').map((r, y) => [...r].map((c, x) => (c === 'w' ? 'wmpl'[Math.floor((x - 3) / 6) % 4] : 'g')).join(''));
  const edge = (o) => Array.from({ length: WIDTH }, (_, x) => ((x + o) % 4 < 2 ? 'r' : 'w')).join('');
  const blank = 'g'.repeat(WIDTH);
  $('h1').append(knit([edge(0), blank, blank, ...word, blank, blank, edge(2)]));
  const face = $('.portrait'); const open = portrait(false); const shut = portrait(true); face.append(open);
  if (!calm) setInterval(() => { face.replaceChildren(shut); setTimeout(() => face.replaceChildren(open), 160); }, 4300);
  const meaning = { moth: 'Holes: you wrote “temporary”, “hack” or “TODO”. She checks back.', bat: 'Bats: a commit between midnight and five.', reindeer: 'Reindeer: you worked on a weekend.', bug: 'Bugs: you fixed something.', fire: 'Fire: “hotfix” or “prod”.', ghost: 'Ghosts: you reverted something.', gift: 'Presents: you published a release.', snowman: 'Snowmen: a pull request was merged.', tree: 'Trees: a new repository, or a quiet day.', heart: 'Hearts: she forgives you.', goose: 'Geese: she did not understand the commit.', cat: 'Cats: you opened an issue.' };
  for (const [name, text] of Object.entries(meaning)) {
    const art = SPRITES[name]; const wide = Math.max(17, art[0].length + 2); const pad = (r) => { const l = Math.floor((wide - r.length) / 2); return 'v'.repeat(l) + r + 'v'.repeat(wide - l - r.length); };
    const map = { '.': 'v', a: 'l', b: 'o', c: 'k', d: 'w', _: '_' };
    const body = art.map((r) => pad([...r].map((c) => map[c]).join(''))); while (body.length < 14) body.length % 2 ? body.push(pad('')) : body.unshift(pad(''));
    const li = el('li'); li.append(knit(body), el('span', '', text)); $('.legend').append(li);
  }
}

async function start() {
  decorate();
  let sample = false; let state;
  try {
    if (globalThis.NANA_SAMPLE || new URLSearchParams(location.search).has('sample')) throw new Error('sample');
    state = await call('/api/sweater');
    if (!state.rows.length) state = await call('/api/look', {});
  } catch {
    sample = true; const now = Date.now(); state = cast(now - 7 * 864e5);
    for (const v of sampleVisits(now)) state = visit(state, v.events, { now: v.now, sample: true });
  }
  let busy = true;
  const buttons = [...document.querySelectorAll('.says button')];
  const hold = (on) => { busy = on; buttons.forEach((b) => b.setAttribute('aria-disabled', on)); };
  for (const b of buttons) b.onclick = async () => {
    if (busy) return;
    hold(true);
    try {
      state = sample ? reply(state, b.dataset.kind, Date.now()) : await call('/api/say', { kind: b.dataset.kind });
      await show(state, { live: true, sample });
    } catch (e) { $('.note').textContent = e.nana ? e.message : 'I cannot hear you from here, dear. Try again in a moment.'; }
    hold(false);
  };
  hold(true); await show(state, { live: true, sample }); hold(false);
  if (!sample) setInterval(async () => { if (!busy && !document.hidden) { try { const s = await call('/api/sweater'); if (s.rows.length > state.rows.length) { hold(true); state = s; await show(state, { live: true }); hold(false); } } catch { /* she will be there next time */ } } }, 60000);
}
start();
