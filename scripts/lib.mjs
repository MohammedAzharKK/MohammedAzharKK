// Shared settings, lettering and SVG frame.
import fs from 'node:fs/promises';
import opentype from 'opentype.js';
import wawoff2 from 'wawoff2';

// ---- Edit me ---------------------------------------------------------------
export const config = {
  user: 'MohammedAzharKK',
  name: ['MOHAMMED', 'AZHAR K K'],
  roles: ['FLUTTER DEVELOPER', 'SAAS BUILDER', 'CALL SYSTEMS'],
  stack: ['Flutter', 'Dart', 'Django', 'Firebase', 'PostgreSQL', 'MongoDB', 'Docker', 'Linux'],
  country: 'India', // added after the city from your GitHub profile
  accent: '#D2FF3A',
  ink: '#0C0D0B',
  paper: '#F3F4EC',
  muted: '#8D9087',
};
// ----------------------------------------------------------------------------

export const root = new URL('../', import.meta.url);

// ---- Lettering ----
const loadFont = async (file) => {
  const bytes = await wawoff2.decompress(await fs.readFile(new URL(`node_modules/@fontsource/${file}`, root)));
  return opentype.parse(Uint8Array.from(bytes).buffer);
};
export const display = await loadFont('big-shoulders-display/files/big-shoulders-display-latin-900-normal.woff2');
export const mono = await loadFont('jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2');

export function text(font, str, x, y, size, { attrs = '', track = 0, anchor = 'start' } = {}) {
  const scale = size / font.unitsPerEm;
  const glyphs = [...str].map((c) => font.charToGlyph(c));
  const width = glyphs.reduce((w, g) => w + g.advanceWidth * scale + track, -track);
  let cx = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
  const d = glyphs.map((g) => {
    const p = g.getPath(cx, y, size).toPathData(1);
    cx += g.advanceWidth * scale + track;
    return p;
  }).join('');
  return { svg: `<path d="${d}" ${attrs}/>`, width };
}
export const fill = (c) => ({ attrs: `fill="${c}"` });

// ---- SVG shell ----
export const svg = (w, h, title, css, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}"><title>${title}</title><style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><defs><clipPath id="card"><rect width="${w}" height="${h}" rx="28"/></clipPath>${defs}</defs><g clip-path="url(#card)">${body}</g></svg>`;
