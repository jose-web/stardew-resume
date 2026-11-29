// Recomprime sin pérdida todos los PNG de public/ (sharp, nivel 9) y solo guarda los que quedan más
// pequeños y son idénticos píxel a píxel. Pásalo después de los scripts que generan sprites (pngjs
// escribe PNG sin optimizar). Sin --write solo dice cuánto se ahorraría. Uso:
//   node scripts/optimize-pngs.mjs --write
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';
const write = process.argv[2] === '--write';
const walk = d => readdirSync(d).flatMap(n => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });
let before = 0, after = 0, changed = 0;
for (const file of walk('public').filter(f => f.endsWith('.png'))) {
  const input = readFileSync(file);
  const out = await sharp(input).png({ compressionLevel: 9, effort: 10, palette: false }).toBuffer();
  before += input.length;
  if (out.length >= input.length) { after += input.length; continue; }
  const [a, b] = await Promise.all([sharp(input).ensureAlpha().raw().toBuffer(), sharp(out).ensureAlpha().raw().toBuffer()]);
  if (!a.equals(b)) { console.log('distinto, se deja:', file); after += input.length; continue; }
  after += out.length;
  changed++;
  if (write) writeFileSync(file, out);
}
console.log(`${changed} ficheros más pequeños; ${Math.round(before / 1024)} KB → ${Math.round(after / 1024)} KB`);
