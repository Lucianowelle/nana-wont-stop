// Makes dist/sample.html: the whole page in one file, with the made-up week, no server needed.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
const read = (p, enc = 'utf8') => readFile(new URL(`../${p}`, import.meta.url), enc);
const strip = (js) => js.replace(/^import .*$/gm, '').replace(/^export /gm, '');
const code = (await Promise.all(['src/knit.mjs', 'src/nana.mjs', 'public/sample.mjs', 'public/app.mjs'].map((p) => read(p)))).map(strip);
const html = (await read('public/index.html'))
  .replace('<script type="module" src="app.mjs"></script>', () => `<script type="module">\nglobalThis.NANA_SAMPLE = true;\n${code.join('\n')}\n</script>`);
await mkdir(new URL('../dist/', import.meta.url), { recursive: true });
await writeFile(new URL('../dist/sample.html', import.meta.url), html);
console.log(`dist/sample.html, ${(html.length / 1024).toFixed(0)} KB`);
