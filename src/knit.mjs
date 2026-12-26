// The knitting itself. Pure functions: same input, same ugly rows.
// A sweater is a list of rows; a row is a string of WIDTH characters, one per stitch.
export const WIDTH = 96;
export const HOLE = '_';
export const YARN = {
  r: '#d4122f', g: '#0d8a43', w: '#fff6e6', k: '#231a2b', m: '#e3a008', p: '#ff4fa3',
  t: '#12b5b0', o: '#f26a1b', v: '#7a2fbf', b: '#1f5fd6', l: '#a7d129', n: '#7b4a26',
};
// [ground, lettering, accent, accent]. Chosen because nobody sensible would.
export const COLOURWAYS = [
  ['r', 'w', 'l', 'p'], ['g', 'p', 'm', 'w'], ['v', 'l', 'o', 'w'], ['t', 'r', 'w', 'm'],
  ['m', 'v', 'r', 'g'], ['p', 'g', 'w', 'b'], ['o', 'b', 'w', 'k'], ['b', 'm', 'p', 'w'],
  ['l', 'v', 'r', 'k'], ['n', 't', 'p', 'w'], ['k', 'l', 'p', 'o'],
];

// Sprites: '.' is ground, a/b/c/d are colours from the band, '_' is a hole in the wool.
export const SPRITES = {
  bat: ['..a.........a..', '.aaa.a...a.aaa.', 'aaaaaaaaaaaaaaa', 'aaaaabaaabaaaaa', '.aa.aaaaaaa.aa.', '.a...aaaaa...a.', '.......a.......'],
  reindeer: ['a..a...a..a', 'aa.a...a.aa', '.aaa...aaa.', '...aa.aa...', '..bbbbbbb..', '.bbbbbbbbb.', '.bcbbbbbcb.', '.bbbbbbbbb.', '..bbbdbbb..', '..bbdddbb..', '...bbdbb...', '....bbb....'],
  bug: ['.a..aaa..a.', '..a.aaa.a..', '...aaaaa...', 'aaabbabbaaa', '...bbabb...', 'aaabbabbaaa', '...bbabb...', '..a.bab.a..', '.a...a...a.'],
  fire: ['....a....', '...aa....', '...aaa...', '.a.aaaa..', '.aaaabaa.', 'aaaabbaaa', 'aaabbbbaa', 'aabbcbbaa', 'aabbccbaa', '.aabccba.', '..aaaaa..'],
  gift: ['..aa...aa..', '.a..a.a..a.', '..aaaaaaa..', 'bbbbbabbbbb', 'bbbbbabbbbb', 'aaaaaaaaaaa', 'bbbbbabbbbb', 'bbbbbabbbbb', 'bbbbbabbbbb'],
  snowman: ['..aaaaa..', '..aaaaa..', '.aaaaaaa.', '..bbbbb..', '..babab..', '..bbcbb..', '...bbb...', '..ddddd..', '.bbbabbb.', '.bbbbbbb.', '.bbbabbb.', '..bbbbb..'],
  moth: ['....____.....', '..________...', '.__________..', '.___________.', '..__________.', '...________..', '.....____....'],
  goose: ['..aaa......', 'bbaca......', '..aaa......', '...aa......', '...aa.....a', '...aaaaaaaa', '...aaaaaaa.', '....aaaaa..', '......b....', '.....bb....'],
  star: ['.....a.....', '.....a.....', '....aaa....', 'aaaaaaaaaaa', '..aaaaaaa..', '...aaaaa...', '..aaaaaaa..', '..aa...aa..', '.a.......a.'],
  fork: ['a..a..a', 'a..a..a', 'a..a..a', 'a..a..a', 'aaaaaaa', '.aaaaa.', '...a...', '...a...', '...a...', '...a...'],
  ghost: ['...aaa...', '..aaaaa..', '.aaaaaaa.', '.aababaa.', '.aababaa.', '.aaaaaaa.', '.aaabaaa.', '.aaaaaaa.', '.aaaaaaa.', '.a.aaa.a.'],
  cat: ['a.......a', 'aa.....aa', 'aaaaaaaaa', 'abbaaabba', 'abbaaabba', 'aaaacaaaa', 'aabacabaa', 'aaabbbaaa', '.aaaaaaa.'],
  tree: ['.....b.....', '....aaa....', '...aacaa...', '....aaa....', '...aaaaa...', '..acaaada..', '...aaaaa...', '..aadaaaa..', '.aaaaaacaa.', '.....d.....', '.....d.....'],
  heart: ['.aa...aa.', 'aaaa.aaaa', 'aabaaaaaa', 'aaaaaaaaa', '.aaaaaaa.', '..aaaaa..', '...aaa...', '....a....'],
};

// Classic 5x7 display lettering, five column bytes per character, from space to Z.
const FONT = ('0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 ' +
  '0080703000 0808080808 0000606000 2010080402 3E5149453E 00427F4000 7249494946 2141494D33 1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E ' +
  '0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 ' +
  '7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 2649494932 03017F0103 3F4040403F ' +
  '1F2040201F 3F4038403F 6314081463 0304780403 6159494D43').split(' ');
const PER_LINE = Math.floor((WIDTH - 2) / 6);

export function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.codePointAt(0), 16777619);
  return h >>> 0;
}

/** Only what the needles can knit: upper case, plain characters, no surprises. */
export function knittable(text) {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase()
    .replace(/[^ -Z]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function wrapWords(text, maxLines = 2) {
  const lines = [''];
  for (const raw of knittable(text).split(' ')) {
    const word = raw.slice(0, PER_LINE);
    const line = lines[lines.length - 1];
    if (!line) lines[lines.length - 1] = word;
    else if (line.length + 1 + word.length <= PER_LINE) lines[lines.length - 1] = line + ' ' + word;
    else if (lines.length < maxLines) lines.push(word);
    else { lines[lines.length - 1] = line.slice(0, PER_LINE - 3).trimEnd() + '...'; break; }
  }
  return lines.filter(Boolean);
}

export function letterRows(line, ground, ink) {
  const left = Math.floor((WIDTH - (line.length * 6 - 1)) / 2);
  return Array.from({ length: 7 }, (_, y) => {
    const row = Array(WIDTH).fill(ground);
    [...line].forEach((ch, i) => {
      const glyph = FONT[ch.charCodeAt(0) - 32];
      for (let x = 0; x < 5; x++) if (parseInt(glyph.slice(x * 2, x * 2 + 2), 16) >> y & 1) row[left + i * 6 + x] = ink;
    });
    return row.join('');
  });
}

function spriteRows(name, colours, seed) {
  const art = SPRITES[name];
  const wide = art[0].length;
  const count = Math.floor((WIDTH - 2) / (wide + 3));
  const left = Math.floor((WIDTH - (count * (wide + 3) - 3)) / 2);
  const [ground, a, b, c] = colours;
  const ink = { '.': ground, _: HOLE, a, b, c: ground === 'k' ? 'w' : 'k', d: c };
  const alt = { ...ink, a: b, b: a };
  return art.map((line, y) => {
    const row = Array(WIDTH).fill(ground);
    for (let i = 0; i < count; i++) {
      const flip = (i + seed) % 2 === 1;
      const chars = flip ? [...line].reverse() : [...line];
      // Real moths are not that thorough: only some of the repeats are holes.
      if (name === 'moth' && (i * 7 + seed) % 5 > 1) continue;
      chars.forEach((p, x) => { row[left + i * (wide + 3) + x] = (flip ? alt : ink)[p]; });
    }
    return row.join('');
  });
}

const plain = (c) => c.repeat(WIDTH);
const TRIMS = [
  (a, b) => [0, 1, 2].map((y) => Array.from({ length: WIDTH }, (_, x) => ([0, 1, 2, 1][x % 4] === y ? b : a)).join('')),
  (a, b) => [0, 1].map((y) => Array.from({ length: WIDTH }, (_, x) => ((x + y) % 2 ? a : b)).join('')),
  (a, b) => [0, 1, 2].map((y) => Array.from({ length: WIDTH }, (_, x) => ((x % 6 === 2 && y !== 1) || (y === 1 && x % 6 > 0 && x % 6 < 4) ? b : a)).join('')),
];

/** One band of sweater: trim, words, creatures, trim. */
export function band({ motif, words, seed = 0, avoid = '' }) {
  if (!SPRITES[motif]) throw new Error(`Nana does not know how to knit a ${motif}`);
  let way = COLOURWAYS[seed % COLOURWAYS.length];
  if (way[0] === avoid) way = COLOURWAYS[(seed + 1) % COLOURWAYS.length];
  const [ground, ink, a, b] = way;
  const trim = TRIMS[(seed >>> 4) % TRIMS.length];
  const rows = [plain(ground), ...trim(ground, a), plain(ground)];
  for (const line of wrapWords(words, 3)) rows.push(...letterRows(line, ground, ink), plain(ground));
  rows.push(plain(ground), ...spriteRows(motif, [ground, a, b, ink], seed), plain(ground), ...trim(ground, b).reverse(), plain(ground));
  return rows;
}

export function stripes(count, seed = 0) {
  const keys = Object.keys(YARN);
  return Array.from({ length: Math.min(count, 24) }, (_, i) => plain(keys[(seed + i * 5) % keys.length]));
}

export const groundOf = (rows) => rows.at(-1)?.[0] ?? '';
/** 28 rows to 10 cm, like the label on the wool says. */
export const metres = (rows) => rows.length / 280;
