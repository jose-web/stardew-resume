// Integración de Astro que genera dist/sw.js a partir de src/pwa/sw.js al terminar el build:
// mete la lista de ficheros a precargar (páginas, _astro/ con hash, iconos, datos) y una
// versión derivada de su contenido, para que cada despliegue distinto instale una caché nueva.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Qué se precarga (rutas relativas a dist/). Los sprites y fondos de mapa NO: pesan >10 MB. */
const PRECACHE_PATTERNS = [
  /\.html$/,
  /^_astro\//,
  /^manifest\.webmanifest$/,
  /^favicon\.(ico|svg)$/,
  /^icons\//,
  /^assets\/data\//,
  /^assets\/logo\.png$/,
  // Las hojas de iconos de objetos, vecinos y mascotas (~350 KB): todos los iconos funcionan sin
  // conexión. La de árboles no: solo la usa el mapa, como los fondos, y se guarda al verla.
  /^assets\/atlas\/(?!trees\.png$)/,
];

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
        const files = walk(outDir)
          .map(path => relative(outDir, path).split(sep).join('/'))
          .filter(path => PRECACHE_PATTERNS.some(pattern => pattern.test(path)))
          .sort();

        const hash = createHash('sha256');
        for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));
        const version = hash.digest('hex').slice(0, 12);

        // index.html de cada carpeta se pide como «carpeta/» (trailingSlash: 'always').
        const urls = files.map(file => (file === 'index.html' ? './' : file.replace(/(^|\/)index\.html$/, '$1')));

        const template = readFileSync(fileURLToPath(new URL('../src/pwa/sw.js', import.meta.url)), 'utf8');
        const sw = template
          .replace("const VERSION = '__VERSION__';", `const VERSION = '${version}';`)
          .replace('const PRECACHE = __PRECACHE__;', `const PRECACHE = ${JSON.stringify(urls, null, 2)};`)
          .replace(/^\/\/ @ts-nocheck.*\r?\n/, '');
        writeFileSync(join(outDir, 'sw.js'), sw);

        const size = files.reduce((sum, file) => sum + statSync(join(outDir, file)).size, 0);
        logger.info(`sw.js ${version}: ${files.length} ficheros precargados (${(size / 1024).toFixed(0)} KB)`);
      },
    },
  };
}
