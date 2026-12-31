// Builds every SVG in assets/ from public GitHub data.
// All lettering is converted to vector shapes, so it looks the same on every device.
import fs from 'node:fs/promises';
import opentype from 'opentype.js';
import sharp from 'sharp';
import wawoff2 from 'wawoff2';

// ---- Edit me ---------------------------------------------------------------
const config = {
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
// Flutter generates these files for each platform, so they are not counted as your code.
const scaffolding = new Set(['C++', 'CMake', 'C', 'Swift', 'Kotlin', 'Objective-C', 'Ruby']);
// ----------------------------------------------------------------------------

const { user, accent, ink, paper, muted } = config;
const root = new URL('../', import.meta.url);

// ---- Lettering ----
const loadFont = async (file) => {
  const bytes = await wawoff2.decompress(await fs.readFile(new URL(`node_modules/@fontsource/${file}`, root)));
  return opentype.parse(Uint8Array.from(bytes).buffer);
};
const display = await loadFont('big-shoulders-display/files/big-shoulders-display-latin-900-normal.woff2');
const mono = await loadFont('jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2');

function text(font, str, x, y, size, { attrs = '', track = 0, anchor = 'start' } = {}) {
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
const fill = (c) => ({ attrs: `fill="${c}"` });

// ---- GitHub data ----
const headers = { 'User-Agent': 'profile-readme-build' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
async function get(url, h = {}) {
  const r = await fetch(url, { headers: h });
  if (!r.ok) throw new Error(`${url} returned ${r.status}`);
  return r;
}

async function loadDays() {
  const html = await (await get(`https://github.com/users/${user}/contributions`)).text();
  const dates = new Map();
  for (const [tag] of html.matchAll(/<td[^>]*data-date[^>]*>/g)) {
    dates.set(tag.match(/ id="([^"]+)"/)[1], tag.match(/data-date="([^"]+)"/)[1]);
  }
  const days = [];
  for (const m of html.matchAll(/<tool-tip[^>]* for="([^"]+)"[^>]*>([^<]*)</g)) {
    if (!dates.has(m[1])) continue;
    const n = m[2].match(/^([\d,]+) contribution/);
    days.push({ date: dates.get(m[1]), n: n ? Number(n[1].replace(/,/g, '')) : 0 });
  }
  if (days.length < 300) throw new Error('Could not read the contribution calendar');
  return days.sort((a, b) => a.date.localeCompare(b.date));
}

async function loadLanguages() {
  const repos = await (await get(`https://api.github.com/users/${user}/repos?per_page=100`, headers)).json();
  const sums = {};
  for (const repo of repos.filter((r) => !r.fork)) {
    const langs = await (await get(repo.languages_url, headers)).json();
    for (const [k, v] of Object.entries(langs)) if (!scaffolding.has(k)) sums[k] = (sums[k] || 0) + v;
  }
  const total = Object.values(sums).reduce((a, b) => a + b, 0);
  return Object.entries(sums).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([name, v]) => ({ name, share: v / total }));
}

async function loadPhoto(profile) {
  const raw = Buffer.from(await (await get(profile.avatar_url)).arrayBuffer());
  const out = await sharp(raw).resize(720, 720).grayscale().linear(1.12, -14).jpeg({ quality: 74 }).toBuffer();
  return `data:image/jpeg;base64,${out.toString('base64')}`;
}

const profile = await (await get(`https://api.github.com/users/${user}`, headers)).json();
const place = !profile.location ? '' : profile.location.includes(',') ? profile.location : `${profile.location}, ${config.country}`;
const [days, languages, photo] = await Promise.all([loadDays(), loadLanguages(), loadPhoto(profile)]);

// ---- SVG shell ----
const svg = (w, h, title, css, body, defs = '') => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${w} ${h}" role="img" aria-label="${title}"><title>${title}</title><style>${css}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><defs><clipPath id="card"><rect width="${w}" height="${h}" rx="28"/></clipPath>${defs}</defs><g clip-path="url(#card)">${body}</g></svg>`;
const files = {};

// ---- 1. Hero: a lime scan line develops the photo, roles change, stack ticker runs ----
{
  const W = 1200, H = 740, bar = 84;
  const nameSize = 174;
  const lines = config.name.map((l, i) => text(display, l, 52, 310 + i * 148, nameSize, fill(paper)));
  const cursorX = 52 + lines.at(-1).width + 16;
  const step = 100 / config.roles.length;
  const secs = config.roles.length * 3;
  const roles = config.roles.map((r, i) =>
    `<g class="role" style="animation-delay:${i * 3 - secs}s;opacity:${i ? 0 : 1}">${text(display, r, 54, 580, 92, { attrs: `fill="none" stroke="${paper}" stroke-width="2.2"`, track: 2 }).svg}</g>`).join('');

  let x = 0, run = '';
  for (const s of config.stack) {
    const t = text(display, s.toUpperCase(), x, H - 26, 50, { ...fill(ink), track: 1 });
    run += t.svg;
    x += t.width + 34;
    run += `<path d="M${x} ${H - 57}l4 11 11 4-11 4-4 11-4-11-11-4 11-4z" fill="${ink}"/>`;
    x += 34;
  }
  const copies = Math.ceil(W / x) + 1;
  const ticker = Array.from({ length: copies }, (_, i) => `<use xlink:href="#run" x="${(i * x).toFixed(1)}"/>`).join('');

  files['hero.svg'] = svg(W, H, 'Mohammed Azhar K K, Flutter developer',
    `.l{animation:up .9s cubic-bezier(.16,1,.3,1) both}.l2{animation-delay:.12s}@keyframes up{from{transform:translateY(190px)}}
.cur{animation:blink 1.1s steps(1) infinite}@keyframes blink{50%{opacity:0}}
.role{animation:role ${secs}s infinite}@keyframes role{0%{opacity:0;transform:translateY(26px)}4%,${(step - 4).toFixed(1)}%{opacity:1;transform:none}${step.toFixed(1)}%,100%{opacity:0;transform:translateY(-26px)}}
.scan{animation:scan 7s cubic-bezier(.6,0,.4,1) infinite}@keyframes scan{0%,12%{transform:translateX(-140px)}70%,100%{transform:translateX(760px)}}
.tick{animation:tick 24s linear infinite}@keyframes tick{to{transform:translateX(-${x.toFixed(1)}px)}}`,
    `<rect width="${W}" height="${H}" fill="${ink}"/>
<g mask="url(#fade)"><use xlink:href="#photo"/><g clip-path="url(#slice)"><use xlink:href="#photo" filter="url(#lime)"/></g></g>
${text(mono, `@${user}`, 54, 74, 23, fill(paper)).svg}${text(mono, place, W - 54, 74, 23, { ...fill(paper), anchor: 'end' }).svg}
<g clip-path="url(#n1)"><g class="l">${lines[0].svg}</g></g><g clip-path="url(#n2)"><g class="l l2">${lines[1].svg}</g></g>
<rect class="cur" x="${cursorX.toFixed(1)}" y="430" width="28" height="28" fill="${accent}"/>
${roles}
<rect y="${H - bar}" width="${W}" height="${bar}" fill="${accent}"/><g class="tick">${ticker}</g>`,
    `<image id="photo" x="544" y="0" width="656" height="656" xlink:href="${photo}"/><g id="run">${run}</g>
<linearGradient id="g"><stop offset="0" stop-color="#000"/><stop offset=".48" stop-color="#fff"/></linearGradient><mask id="fade"><rect x="544" width="656" height="656" fill="url(#g)"/></mask>
<filter id="lime" color-interpolation-filters="sRGB"><feColorMatrix values=".95 0 0 0 .02 0 1.15 0 0 .03 0 0 .26 0 .02 0 0 0 1 0"/></filter>
<clipPath id="slice"><rect class="scan" x="544" y="0" width="96" height="656"/></clipPath>
<clipPath id="n1"><rect y="150" width="${W}" height="166"/></clipPath><clipPath id="n2"><rect y="316" width="${W}" height="150"/></clipPath>`);
}

// ---- 2. Projects: each strip has a small scene showing how the system behaves ----
{
  const W = 1200, H = 250;
  const line = `fill="none" stroke="${paper}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
  const strip = (title, sub, css, scene) => svg(W, H, `${title}. ${sub}`, css,
    `<rect width="${W}" height="${H}" fill="${ink}"/>${text(display, title.toUpperCase(), 50, 134, 84, fill(paper)).svg}${text(mono, sub, 52, 190, 27, fill(muted)).svg}<g transform="translate(790 0)">${scene}</g>`);

  const shop = (i) => `<g transform="translate(${i * 122} 70)"><g ${line}><path d="M6 42v66h84V42M0 42L12 0h72l12 42z"/><path d="M36 108V72h24v36"/></g><path class="s" style="animation-delay:${i * 1.2}s" d="M0 42L12 0h72l12 42z" fill="${accent}" opacity="${i ? 0 : 1}"/></g>`;
  files['work-stores.svg'] = strip('Store platform', 'One system, every store kept separate',
    `.s{animation:s 3.6s infinite}@keyframes s{0%,30%{opacity:1}34%,96%{opacity:0}}`, [0, 1, 2].map(shop).join(''));

  const phone = (px) => `<rect x="${px}" y="58" width="78" height="134" rx="14" ${line}/><path d="M${px + 30} 174h18" ${line}/>`;
  files['work-calls.svg'] = strip('App to phone calls', 'Call any normal number from inside an app',
    `.d{animation:d 1.8s linear infinite}@keyframes d{0%{transform:none;opacity:0}15%,85%{opacity:1}100%{transform:translateX(150px);opacity:0}}.r{transform-origin:319px 125px;animation:r 1.8s ease-in-out infinite}@keyframes r{0%,60%,100%{transform:none}70%,90%{transform:rotate(-5deg)}80%{transform:rotate(5deg)}}`,
    phone(0) + `<g class="r">${phone(280)}</g>` + [0, 1, 2].map((i) => `<circle class="d" style="animation-delay:${i * -0.6}s" cx="100" cy="125" r="9" fill="${accent}"/>`).join(''));

  files['work-shopify.svg'] = strip('Shopify mobile app', 'Orders, products and customers in sync',
    `.b{animation:b 4s cubic-bezier(.7,0,.3,1) infinite alternate}@keyframes b{0%,15%{transform:none}85%,100%{transform:translateX(232px)}}`,
    `<rect x="0" y="58" width="140" height="134" rx="12" ${line}/><path d="M0 88h140" ${line}/><rect x="250" y="46" width="92" height="158" rx="16" ${line}/><path d="M284 186h24" ${line}/><g class="b"><path d="M42 110h44v44H42z" fill="${accent}"/><path d="M42 124h44M64 110v14" stroke="${ink}" stroke-width="4"/></g>`);
}

// ---- 3. Activity: 52 weeks drawn as a call waveform ----
{
  const W = 1200, H = 560;
  const total = days.reduce((a, d) => a + d.n, 0);
  let longest = 0, run = 0;
  for (const d of days) { run = d.n ? run + 1 : 0; longest = Math.max(longest, run); }
  const active = days.filter((d) => d.n).length;
  const weeks = [];
  for (let i = days.length; i > 0; i -= 7) weeks.unshift(days.slice(Math.max(0, i - 7), i));
  const totals = weeks.slice(-52).map((w) => ({ n: w.reduce((a, d) => a + d.n, 0), date: w[0].date }));
  const max = Math.max(...totals.map((t) => t.n), 1);
  const peak = totals.findIndex((t) => t.n === max);
  const gap = 1096 / totals.length, mid = 318;
  const bars = totals.map((t, i) => {
    const h = Math.max(6, Math.sqrt(t.n / max) * 190);
    return `<rect class="w" style="animation-delay:${(i * 0.022).toFixed(3)}s" x="${(52 + i * gap).toFixed(1)}" y="${(mid - h / 2).toFixed(1)}" width="12" height="${h.toFixed(1)}" rx="6" fill="${i === peak ? accent : paper}"/>`;
  }).join('');
  const when = new Date(`${totals[peak].date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const big = text(display, total.toLocaleString('en-US'), 50, 160, 150, fill(paper));

  let lx = 52;
  const shades = [accent, paper, muted, '#4C4F48'];
  const langBar = languages.map((l, i) => { const w = l.share * 1096; const r = `<rect x="${lx.toFixed(1)}" y="464" width="${Math.max(w - 4, 3).toFixed(1)}" height="12" fill="${shades[i]}"/>`; lx += w; return r; }).join('');
  let kx = 52;
  const langKey = languages.map((l, i) => {
    const t = text(mono, `${l.name} ${Math.round(l.share * 100)}%`, kx + 28, 520, 25, fill(paper));
    const r = `<rect x="${kx.toFixed(1)}" y="502" width="18" height="18" fill="${shades[i]}"/>${t.svg}`; kx += t.width + 72; return r;
  }).join('');

  files['activity.svg'] = svg(W, H, `${total} contributions in the last year, ${active} active days, longest streak ${longest} days`,
    `.w{transform-box:fill-box;transform-origin:center;animation:w .7s cubic-bezier(.16,1,.3,1) both}@keyframes w{from{transform:scaleY(0)}}.p{animation:p 12s linear infinite}@keyframes p{to{transform:translateX(1096px)}}`,
    `<rect width="${W}" height="${H}" fill="${ink}"/>${big.svg}
${text(mono, 'contributions in the last year', 74 + big.width, 76, 27, fill(paper)).svg}${text(mono, `${active} active days, longest streak ${longest}`, 74 + big.width, 118, 27, fill(muted)).svg}
${bars}<rect class="p" x="52" y="206" width="3" height="224" fill="${accent}"/>
${text(mono, `Busiest week began ${when}, with ${max}`, 74 + big.width, 160, 27, fill(accent)).svg}${langBar}${langKey}`);
}

// ---- 4. Contact: an incoming call you slide to answer ----
files['call.svg'] = svg(1200, 250, 'Got a system to build? Email me',
  `.k{animation:k 4.5s cubic-bezier(.7,0,.2,1) infinite}@keyframes k{0%,35%{transform:none}70%,88%{transform:translateX(286px)}100%{transform:none}}.h{animation:h 4.5s infinite}@keyframes h{0%,38%{opacity:1}55%,92%{opacity:0}}.o{transform-origin:118px 125px;animation:o 2.2s ease-out infinite}@keyframes o{from{transform:scale(.8);opacity:.7}to{transform:scale(1.5);opacity:0}}`,
  `<rect width="1200" height="250" fill="${accent}"/><circle class="o" cx="118" cy="125" r="66" fill="none" stroke="${ink}" stroke-width="4" opacity="0"/><circle cx="118" cy="125" r="62" fill="${ink}"/><g clip-path="url(#av)"><image x="6" y="55" width="190" height="190" xlink:href="${photo}"/></g>
${text(display, 'GOT A SYSTEM TO BUILD?', 216, 122, 56, fill(ink)).svg}${text(mono, 'Pick up. I reply by email.', 218, 166, 26, fill(ink)).svg}
<rect x="766" y="73" width="390" height="104" rx="52" fill="${ink}"/><g class="h">${text(mono, 'Slide to email', 1006, 134, 25, { ...fill(paper), anchor: 'middle' }).svg}</g><g class="k"><circle cx="818" cy="125" r="42" fill="${accent}"/><path d="M798 111h40v28h-40zl20 16 20-16" fill="none" stroke="${ink}" stroke-width="4" stroke-linejoin="round"/></g>`,
  `<clipPath id="av"><circle cx="118" cy="125" r="58"/></clipPath>`);

await fs.mkdir(new URL('assets/', root), { recursive: true });
for (const [name, body] of Object.entries(files)) {
  await fs.writeFile(new URL(`assets/${name}`, root), body);
  console.log(name.padEnd(20), `${Math.round(body.length / 1024)} KB`);
}
console.log(JSON.stringify({ total: days.reduce((a, d) => a + d.n, 0), languages }));
