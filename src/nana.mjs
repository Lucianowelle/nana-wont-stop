// Nana decides what is worth knitting, holds grudges, and writes notes about it.
import { band, stripes, hash, groundOf, metres, knittable } from './knit.mjs';

export const DAY = 864e5;
const PICKS = 3;
const SEEN_LIMIT = 600;

export const cast = (now) => ({ v: 1, bornAt: now, rows: [], pins: [], grudges: [], notes: [], seen: [], said: 0, lastLook: 0 });

const RULES = [
  { test: /\b(revert|rollback|undo)\b/i, motif: 'ghost', score: 7, say: (t) => `“${t}”. It is all right to change your mind, dear. The wool remembers, though.` },
  { test: /\b(temp|temporary|for now|quick fix|workaround|hack)\b/i, motif: 'moth', score: 9, grudge: true, say: (t) => `You wrote “${t}”. I have heard “temporary” before. I left a hole there so you remember.` },
  { test: /\b(todo|fixme|wip|later)\b/i, motif: 'moth', score: 8, grudge: true, say: (t) => `“${t}”. Later, is it? I have made a hole and I will bring it up again.` },
  { test: /\b(hotfix|urgent|prod|outage|on fire)\b/i, motif: 'fire', score: 8, say: (t) => `“${t}”. Something was on fire. I knitted the fire.` },
  { test: /\b(fix|bug|crash|broken)\w*\b/i, motif: 'bug', score: 5, say: (t) => `“${t}”. I have put the bugs on your sweater so they stay out of the kitchen.` },
];
const KINDS = {
  release: { motif: 'gift', score: 10, say: (t) => `You finished something! “${t}”. I got the good wool out.` },
  merge: { motif: 'snowman', score: 6, say: (t) => `“${t}” was merged. Snowmen, because it took until winter.` },
  repo: { motif: 'tree', score: 6, say: (t) => `Another new project, “${t}”. You have not finished the last one, but this is a nice tree.` },
  issue: { motif: 'cat', score: 4, say: (t) => `“${t}”. The cat has a complaint too.` },
  star: { motif: 'star', score: 3, say: (t) => `You liked “${t}”. You never say that about the sweater.` },
  fork: { motif: 'fork', score: 3, say: (t) => `You took a fork, “${t}”. Bring it back clean.` },
  commit: { motif: 'goose', score: 2, say: (t) => `“${t}”. I did not follow all of that, so I made geese.` },
};

const short = (text, n = 70) => { const t = String(text).split('\n')[0].trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };

export function localParts(at, timeZone = 'UTC') {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(new Date(at)).map((x) => [x.type, x.value]));
  return { hour: Number(p.hour), weekend: p.weekday === 'Sat' || p.weekday === 'Sun' };
}

/** event: {id, kind, repo, text, at, url} -> what Nana makes of it */
export function judge(event, timeZone) {
  const text = short(event.text);
  const rule = event.kind === 'commit' || event.kind === 'merge' ? RULES.find((r) => r.test.test(event.text)) : null;
  const base = rule ?? KINDS[event.kind] ?? KINDS.commit;
  const out = { event, motif: base.motif, score: base.score, grudge: Boolean(rule?.grudge), note: base.say(text), words: text };
  const { hour, weekend } = localParts(event.at, timeZone);
  if (event.kind === 'commit' && !rule && hour < 5) {
    return { ...out, motif: 'bat', score: 7, note: `“${text}”, at ${hour || 12} in the morning. Bats are up at that hour. You should not be.` };
  }
  if (event.kind === 'commit' && !rule && weekend) {
    return { ...out, motif: 'reindeer', score: 4, note: `“${text}”, on a weekend. Even the reindeer get time off.` };
  }
  return out;
}

const SETTLES = /\b(remove|removed|clean ?up|properly|for real|refactor|replace|finish|finished|done with)\b/i;

function add(state, rows, pin) {
  const row = state.rows.length;
  return { ...state, rows: [...state.rows, ...rows], pins: pin ? [...state.pins, { ...pin, row, height: rows.length }] : state.pins };
}

/** Look at what happened since last time, choose, knit, and leave a note. */
export function visit(state, events, { now, timeZone = 'UTC', sample = false } = {}) {
  const seen = new Set(state.seen);
  const fresh = events.filter((e) => e?.id && !seen.has(e.id)).sort((a, b) => a.at - b.at);
  let next = { ...state, lastLook: now, seen: [...state.seen, ...fresh.map((e) => e.id)].slice(-SEEN_LIMIT) };
  const lines = [];

  const settled = next.grudges.filter((g) => fresh.some((e) => e.kind === 'commit' && e.repo === g.repo && e.at > g.at && SETTLES.test(e.text)));
  next.grudges = next.grudges.filter((g) => !settled.includes(g));
  for (const g of settled.slice(0, 1)) {
    next = add(next, band({ motif: 'heart', words: 'FORGIVEN', seed: hash(g.id), avoid: groundOf(next.rows) }), { title: 'Forgiven', note: `You dealt with “${g.text}”. I am not darning the hole, but I am proud.`, repo: g.repo, sample });
    lines.push(`You finally dealt with “${g.text}”.`);
  }

  const judged = fresh.map((e) => judge(e, timeZone));
  const picks = [...judged].sort((a, b) => b.score - a.score || b.event.at - a.event.at).slice(0, PICKS).sort((a, b) => a.event.at - b.event.at);
  for (const p of picks) {
    next = add(next, band({ motif: p.motif, words: p.words, seed: hash(p.event.id), avoid: groundOf(next.rows) }), { title: p.event.repo, note: p.note, repo: p.event.repo, url: p.event.url, at: p.event.at, motif: p.motif, sample });
    lines.push(p.note);
  }
  for (const j of judged.filter((x) => x.grudge)) next.grudges = [...next.grudges, { id: j.event.id, repo: j.event.repo, text: j.words, at: j.event.at, nagged: now }].slice(-12);

  const rest = judged.length - picks.length;
  if (rest > 0) {
    next = add(next, stripes(rest, hash(now)), { title: 'And the rest', note: `${rest} more ${rest === 1 ? 'thing' : 'things'} you did. One stripe each. My hands hurt.`, sample });
  }

  const old = next.grudges.find((g) => now - g.nagged > DAY);
  if (old) {
    const days = Math.max(1, Math.floor((now - old.at) / DAY));
    next = add(next, band({ motif: 'moth', words: `STILL: ${old.text}`, seed: hash(old.id + days), avoid: groundOf(next.rows) }), { title: `Day ${days} of this`, note: `“${old.text}” is still there. I checked.`, repo: old.repo, motif: 'moth', sample });
    next.grudges = next.grudges.map((g) => (g === old ? { ...g, nagged: now } : g));
    lines.push(`And “${old.text}” is still there after ${days} ${days === 1 ? 'day' : 'days'}.`);
  }

  if (!lines.length) {
    const quiet = state.lastLook && now - state.lastLook < DAY;
    if (quiet) return { ...next, idle: true };
    next = add(next, band({ motif: 'tree', words: 'NOTHING TODAY', seed: hash(now), avoid: groundOf(next.rows) }), { title: 'A quiet day', note: 'Nothing from you today. Did you eat?', sample });
    lines.push('Nothing from you today. Did you eat?');
  }
  return write(next, lines.slice(-2).join(' '), now);
}

const PARTINGS = ['Do not stretch it.', 'Try it on.', 'There is plenty of wool.', 'Stand up straight and I will measure you.'];

export function write(state, text, now) {
  const { idle, ...rest } = state;
  return { ...rest, notes: [...state.notes, { at: now, text: `${text} It is ${metres(state.rows).toFixed(2)} metres long now. ${PARTINGS[state.notes.length % PARTINGS.length]}` }].slice(-40) };
}

export const REPLIES = {
  lovely: { label: 'It’s lovely, Nana', motif: 'heart', words: 'SOMEBODY LIKES IT', note: 'Somebody likes it! I will make it longer, then.' },
  long: { label: 'It’s a bit long', motif: 'goose', words: 'ROOM TO GROW', note: 'Long? You will grow into it. I have added a bit in case.' },
  stop: { label: 'Please stop', motif: 'reindeer', words: 'NO', note: 'I did not catch that, dear. The needles are loud.' },
};

/** Whatever you say to Nana, the sweater gets longer. "Please stop" gets the most. */
export function reply(state, kind, now) {
  const r = REPLIES[kind];
  if (!r) throw new RangeError('Nana only understands three things');
  let next = { ...state, said: state.said + 1 };
  const seed = hash(kind + next.said);
  next = add(next, band({ motif: r.motif, words: r.words, seed, avoid: groundOf(next.rows) }), { title: r.label, note: r.note });
  if (kind === 'stop') next = add(next, stripes(12, seed), null);
  return write(next, r.note, now);
}

/** A note from a language model is only used if it is short, plain text. */
export function acceptNote(text) {
  const t = String(text ?? '').replace(/\s+/g, ' ').trim();
  return t.length >= 20 && t.length <= 360 && !/https?:|[<>{}]/.test(t) && knittable(t).length > 10 ? t : null;
}
