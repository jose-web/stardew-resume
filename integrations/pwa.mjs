// Integración de Astro que genera dist/sw.js a partir de src/pwa/sw.js al terminar el build:
// mete la lista de ficheros a precargar (páginas, _astro/ con hash, iconos, datos), la de todos los
// assets con un resumen de su contenido, y una versión derivada de todo ello, para que cada
// despliegue distinto instale una caché nueva.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** El esqueleto de la web (rutas relativas a dist/): se precarga entero o no se instala. */
const PRECACHE_PATTERNS = [
  /\.html$/,
  /^_astro\//,
  /^manifest\.webmanifest$/,
  /^favicon\.(ico|svg)$/,
  /^icons\//,
  /^assets\/data\//,
  /^assets\/logo\.png$/,
];

/**
 * El resto de public/assets/ (hojas de sprites, edificios, fondos de los mapas: ~16 MB) también se
 * precarga, pero aparte: en una caché que no cambia con cada versión y fichero a fichero, así que un
 * despliegue solo descarga los que han cambiado y un fallo de red no impide instalar la app.
 */
const ASSET_PATTERN = /^assets\//;

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

export default function pwa() {
  return {
    name: 'stardew-resume-pwa',
    hooks: {
      'astro:build:done': ({ dir, logger }) => {
        const outDir = fileURLToPath(dir);
        const all = walk(outDir).map(path => relative(outDir, path).split(sep).join('/')).sort();
        const files = all.filter(path => PRECACHE_PATTERNS.some(pattern => pattern.test(path)));
        const sha = file => createHash('sha256').update(readFileSync(join(outDir, file))).digest('hex').slice(0, 10);
        // Ruta → resumen de su contenido: el service worker solo descarga los que cambian.
        const assets = Object.fromEntries(
          all.filter(path => ASSET_PATTERN.test(path) && !files.includes(path)).map(path => [path, sha(path)]),
        );

        const hash = createHash('sha256');
        for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));
        hash.update(JSON.stringify(assets));
        const version = hash.digest('hex').slice(0, 12);

        // index.html de cada carpeta se pide como «carpeta/» (trailingSlash: 'always').
        const urls = files.map(file => (file === 'index.html' ? './' : file.replace(/(^|\/)index\.html$/, '$1')));

        const template = readFileSync(fileURLToPath(new URL('../src/pwa/sw.js', import.meta.url)), 'utf8');
        const sw = template
          .replace("const VERSION = '__VERSION__';", `const VERSION = '${version}';`)
          .replace('const PRECACHE = __PRECACHE__;', `const PRECACHE = ${JSON.stringify(urls, null, 2)};`)
          .replace('const ASSETS = __ASSETS__;', `const ASSETS = ${JSON.stringify(assets, null, 2)};`)
          .replace(/^\/\/ @ts-nocheck.*\r?\n/, '');
        writeFileSync(join(outDir, 'sw.js'), sw);

        const size = list => list.reduce((sum, file) => sum + statSync(join(outDir, file)).size, 0);
        const assetFiles = Object.keys(assets);
        logger.info(`sw.js ${version}: ${files.length} ficheros de la web (${(size(files) / 1024).toFixed(0)} KB)`
          + ` y ${assetFiles.length} assets (${(size(assetFiles) / 1024).toFixed(0)} KB) precargados`);
      },
    },
  };
}
