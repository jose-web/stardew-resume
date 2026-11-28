// Genera los iconos de la PWA (SVG) — un cartel de madera colgado con un corazón pixelado,
// sobre tablones. Los PNG se sacan de estos SVG (ver README: "Regenerar iconos").
import { writeFileSync } from 'node:fs';

const HEART = 'M1 0h2v1h1V0h2v1h1v2H6v1H5v1H4v1H3V5H2V4H1V3H0V1h1z';

function icon({ maskable }) {
  // En el icono «maskable» el dibujo se encoge para quedar dentro de la zona segura (80 %).
  const art = `
    <g transform="${maskable ? 'translate(16 16) scale(.72) translate(-16 -16)' : ''}">
      <rect x="10" y="0" width="1" height="10" fill="#2A1203"/>
      <rect x="21" y="0" width="1" height="10" fill="#2A1203"/>
      <rect x="10" y="1" width="1" height="1" fill="#6B3410"/><rect x="10" y="4" width="1" height="1" fill="#6B3410"/><rect x="10" y="7" width="1" height="1" fill="#6B3410"/>
      <rect x="21" y="1" width="1" height="1" fill="#6B3410"/><rect x="21" y="4" width="1" height="1" fill="#6B3410"/><rect x="21" y="7" width="1" height="1" fill="#6B3410"/>
      <rect x="4" y="10" width="24" height="17" fill="#2A1203" opacity=".35" transform="translate(0 1.5)"/>
      <rect x="4" y="9" width="24" height="17" fill="#4A2006"/>
      <rect x="5" y="10" width="22" height="15" fill="#B8692E"/>
      <rect x="5" y="23" width="22" height="2" fill="#000" opacity=".18"/>
      <rect x="5" y="10" width="22" height="1" fill="#D68F54"/>
      <path d="${HEART}" fill="#4A2006" transform="translate(9.5 12.5) scale(2)"/>
      <path d="${HEART}" fill="#D8304A" transform="translate(9 12) scale(2)"/>
      <rect x="11" y="13" width="2" height="2" fill="#FF8FA0"/>
    </g>`;
  const planks = [0, 8, 16, 24].map(y => `<rect x="0" y="${y}" width="32" height="1" fill="#000" opacity=".2"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" shape-rendering="crispEdges">
  <rect width="32" height="32" fill="#7A3F17"/>${planks}${art}
</svg>
`;
}

writeFileSync('public/icons/icon.svg', icon({ maskable: false }));
writeFileSync('public/icons/icon-maskable.svg', icon({ maskable: true }));
console.log('ok');
