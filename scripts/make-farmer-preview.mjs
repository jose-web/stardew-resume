// Texturas del granjero para su vista previa (public/assets/farmer/), sacadas de TU instalación
// de Stardew Valley (Content/Characters/Farmer): cuerpo de chico y de chica, peinados, camisas,
// pantalones, accesorios y las paletas de piel y de botas. La vista previa se monta en el
// navegador con src/lib/farmer-sprite.ts. Uso:
//   node scripts/make-farmer-preview.mjs "C:/Program Files (x86)/Steam/steamapps/common/Stardew Valley"
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { bufferToContents, setReaders } from '@xnb-js/core';
import * as Readers from '@xnb-js/readers';

const gameDir = process.argv[2];
if (!gameDir) {
  console.error('Uso: node scripts/make-farmer-preview.mjs <carpeta de Stardew Valley>');
  process.exit(1);
}
const OUT = fileURLToPath(new URL('../public/assets/farmer/', import.meta.url));
mkdirSync(OUT, { recursive: true });
setReaders(Readers);

const FILES = ['farmer_base', 'farmer_girl_base', 'hairstyles', 'hairstyles2', 'shirts', 'pants', 'accessories', 'skinColors', 'shoeColors'];
for (const name of FILES) {
  const buffer = readFileSync(join(gameDir, 'Content', 'Characters', 'Farmer', name + '.xnb'));
  const { content } = bufferToContents(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  writeFileSync(join(OUT, name + '.png'), Buffer.from(await content.arrayBuffer()));
}
console.log(`${FILES.length} texturas en public/assets/farmer/`);
