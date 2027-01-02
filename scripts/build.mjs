// Builds every SVG in assets/ from public GitHub data.
// All lettering is converted to vector shapes, so it looks the same on every device.
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { contributionArt } from './contributions.mjs';
import { config, root, text, fill, svg, paragraph, display, mono, body } from './lib.mjs';

// Flutter generates these files for each platform, so they are not counted as your code.
const scaffolding = new Set(['C++', 'CMake', 'C', 'Swift', 'Kotlin', 'Objective-C', 'Ruby', 'Makefile']);

const { user, accent, ink, paper, muted } = config;

// Used when a pinned repo has no description on GitHub.
const pinNotes = {
  waybar: 'Waybar theme for Hyprland with animated system, weather and coding-time widgets.',
  VidCall: 'Video calling app set up with Agora App Builder.',
  frappe_flutter_utils: 'Login, OTP and error-handling tools that connect Flutter apps to Frappe.',
  shopify_flutter_proxy: 'Flutter package that sends Shopify requests through your own proxy, for networks that block them.',
};

// ---- GitHub data ----
const headers = { 'User-Agent': 'profile-readme-build' };
if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
const escape = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\s+/g, ' ');
async function get(url, h = {}) {
  const r = await fetch(url, { headers: h });
  if (!r.ok) throw new Error(`${url} returned ${r.status}`);
  return r;
}

async function loadDays(year) {
  const range = year ? `?from=${year}-01-01&to=${year}-12-31` : '';
  const html = await (await get(`https://github.com/users/${user}/contributions${range}`)).text();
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

// The repos pinned on the profile, in the same order. GitHub only lists pins to signed-in requests.
async function loadPins() {
  if (!process.env.GITHUB_TOKEN) return null;
  const query = `query($login:String!){user(login:$login){pinnedItems(first:6,types:REPOSITORY){nodes{... on Repository{name url description isFork isPrivate stargazerCount languages(first:10,orderBy:{field:SIZE,direction:DESC}){nodes{name}}}}}}}`;
  const response = await fetch('https://api.github.com/graphql', { method: 'POST', headers, body: JSON.stringify({ query, variables: { login: user } }) });
  const nodes = response.ok ? (await response.json()).data?.user?.pinnedItems?.nodes : null;
  return nodes?.length ? nodes.filter((n) => !n.isPrivate) : null;
}

async function loadPhoto(profile) {
  const raw = Buffer.from(await (await get(profile.avatar_url)).arrayBuffer());
  const out = await sharp(raw).resize(720, 720).grayscale().linear(1.12, -14).jpeg({ quality: 74 }).toBuffer();
  return `data:image/jpeg;base64,${out.toString('base64')}`;
}

const profile = await (await get(`https://api.github.com/users/${user}`, headers)).json();
const place = !profile.location ? '' : profile.location.includes(',') ? profile.location : `${profile.location}, ${config.country}`;
const thisYear = new Date().getUTCFullYear();
const loadYears = Promise.all([0, 1, 2].map(async (back) => ({ year: thisYear - back, days: await loadDays(thisYear - back) })));
const [days, languages, photo, years, pins] = await Promise.all([loadDays(), loadLanguages(), loadPhoto(profile), loadYears, loadPins()]);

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
<clipPath id="n1"><rect y="150" width="${W}" height="166"/></clipPath><clipPath id="n2"><rect y="316" width="${W}" height="150"/></clipPath>`, 'top');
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
  `<clipPath id="av"><circle cx="118" cy="125" r="58"/></clipPath>`, 'bottom');

// ---- 5. Phone menu: every key is its own image so the README can link it ----
{
  const dialled = '1 2 3 * 0 #'.split(' ');
  files['menu.svg'] = svg(1200, 190, 'You have reached Azhar. Press a key.',
    `.n{animation:n 9s infinite both}@keyframes n{0%{opacity:0}2%,80%{opacity:1}86%,100%{opacity:0}}.e{transform-box:fill-box;transform-origin:center;animation:e 1.1s ease-in-out infinite alternate}@keyframes e{from{transform:scaleY(.25)}}`,
    `<rect width="1200" height="190" fill="${ink}"/>${text(display, "YOU'VE REACHED AZHAR", 50, 104, 84, fill(paper)).svg}${text(mono, 'Press a key below. They all work.', 52, 152, 27, fill(muted)).svg}
${dialled.map((k, i) => `<g class="n" style="animation-delay:${i * 0.45}s">${text(display, k, 800 + i * 40, 152, 48, { ...fill(accent), anchor: 'middle' }).svg}</g>`).join('')}
${Array.from({ length: 24 }, (_, i) => `<rect class="e" style="animation-delay:${-((i * 7) % 11) / 5}s" x="${784 + i * 15}" y="${66 - (14 + ((i * 13) % 34)) / 2}" width="7" height="${14 + ((i * 13) % 34)}" rx="3.5" fill="${paper}"/>`).join('')}`);

  const keys = [['1', 'See projects'], ['2', 'Play a game'], ['3', 'My year'], ['star', 'LinkedIn'], ['0', 'Email me'], ['hash', 'All repos']];
  const glyph = { star: '*', hash: '#' };
  keys.forEach(([id, label], i) => {
    files[`key-${id}.svg`] = svg(400, 176, `Press ${glyph[id] || id}: ${label}`,
      `.g{animation:g 6s ${i * 0.45}s infinite both}@keyframes g{0%,9%,100%{opacity:0}2%,5%{opacity:1}}`,
      `<rect x="7" y="7" width="386" height="162" rx="24" fill="#1D1F1A"/><g>${text(display, glyph[id] || id, 72, id === 'star' ? 148 : 122, 92, { ...fill(accent), anchor: 'middle' }).svg}${text(mono, label, 124, 99, 31, fill(paper)).svg}</g>
<g class="g" opacity="0"><rect x="7" y="7" width="386" height="162" rx="24" fill="${accent}"/>${text(display, glyph[id] || id, 72, id === 'star' ? 148 : 122, 92, { ...fill(ink), anchor: 'middle' }).svg}${text(mono, label, 124, 99, 31, fill(ink)).svg}</g>`);
  });
}

// ---- 6. Hot reload: one line of Dart is retyped, and the phone follows ----
{
  const W = 1200, H = 620, cw = 0.6 * 29; // JetBrains Mono letters are 0.6em wide
  const code = (str, col, row, c) => text(mono, str, 104 + col * cw, 150 + row * 52, 29, fill(c)).svg;
  const dim = '#5F625A';
  const screens = ['StoreScreen', 'CallScreen', 'DashboardScreen'];
  const stroke = `fill="none" stroke="${paper}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"`;
  const tile = (x, y, on) => `<rect x="${x}" y="${y}" width="96" height="104" rx="12" fill="${on ? accent : '#2A2C27'}"/><path d="M${x + 16} ${y + 122}h52" stroke="${paper}" stroke-width="6" stroke-linecap="round"/>`;
  const ui = [
    `${text(display, 'STORE', 26, 92, 50, fill(paper)).svg}${tile(26, 118, 1)}${tile(138, 118, 0)}${tile(26, 268, 0)}${tile(138, 268, 1)}`,
    `<circle class="ring" cx="130" cy="176" r="56" fill="none" stroke="${accent}" stroke-width="4"/><circle cx="130" cy="176" r="54" fill="#2A2C27"/>${text(display, 'A', 130, 202, 74, { ...fill(paper), anchor: 'middle' }).svg}${text(display, 'CALLING', 130, 296, 44, { ...fill(paper), anchor: 'middle' }).svg}<circle cx="82" cy="372" r="34" fill="#2A2C27"/><circle cx="178" cy="372" r="34" fill="${accent}"/><path d="M163 377q15-13 30 0" fill="none" stroke="${ink}" stroke-width="8" stroke-linecap="round"/><path d="M74 364v16M90 364v16" ${stroke}/>`,
    `${text(display, 'ORDERS', 26, 92, 50, fill(paper)).svg}${[70, 120, 92, 168, 142, 210].map((h, i) => `<rect x="${26 + i * 36}" y="${356 - h}" width="24" height="${h}" rx="6" fill="${i === 5 ? accent : paper}"/>`).join('')}<path d="M26 386h208" ${stroke}/>`,
  ];
  files['hot-reload.svg'] = svg(W, H, 'Flutter hot reload: changing one line of Dart switches the phone between store, call and dashboard screens',
    `.on{animation:on 12s infinite}@keyframes on{0%,33.2%{opacity:1}33.4%,99.9%{opacity:0}}.ty{animation:ty 12s infinite}@keyframes ty{0%{transform:scaleX(0);animation-timing-function:steps(18)}8%,100%{transform:scaleX(1)}}.fl{animation:fl 4s 1.2s infinite both}@keyframes fl{0%{opacity:1}22%,100%{opacity:0}}.ring{transform-origin:130px 176px;animation:ring 1.4s ease-out infinite}@keyframes ring{to{transform:scale(1.5);opacity:0}}`,
    `<rect width="${W}" height="${H}" fill="${ink}"/>${text(mono, 'main.dart', 52, 74, 25, fill(muted)).svg}
${Array.from({ length: 8 }, (_, i) => text(mono, String(i + 1), 66, 150 + i * 52, 25, { ...fill(dim), anchor: 'end' }).svg).join('')}
${code('void', 0, 0, accent)}${code('main() {', 5, 0, paper)}${code('runApp(', 2, 1, paper)}${code('MaterialApp(', 4, 2, paper)}${code('theme:', 6, 3, muted)}${code('ThemeData.dark(),', 13, 3, paper)}
<rect x="88" y="318" width="640" height="52" rx="8" fill="#1D1F1A"/>${code('home:', 6, 4, muted)}
${screens.map((n, i) => `<g class="on" opacity="${i ? 0 : 1}" style="animation-delay:${i * 4 - 12}s"><g clip-path="url(#t${i})">${code(`${n}(),`, 12, 4, accent)}</g></g>`).join('')}
${code('),', 4, 5, paper)}${code(');', 2, 6, paper)}${code('}', 0, 7, paper)}
<g transform="translate(846 78)"><rect width="260" height="464" rx="38" fill="#141512" stroke="${paper}" stroke-width="5"/><path d="M104 24h52" ${stroke}/><path d="M92 442h76" ${stroke}/>
${ui.map((u, i) => `<g class="on" opacity="${i ? 0 : 1}" style="animation-delay:${(i * 4 - 10.8).toFixed(1)}s">${u}</g>`).join('')}
<rect class="fl" x="-10" y="-10" width="280" height="484" rx="46" fill="none" stroke="${accent}" stroke-width="8" opacity="0"/></g>`,
    screens.map((n, i) => `<clipPath id="t${i}"><rect class="ty" style="animation-delay:${i * 4 - 12}s;transform-origin:${104 + 12 * cw}px 0" x="${104 + 12 * cw}" y="318" width="${18 * cw}" height="52"/></clipPath>`).join(''));
}

// ---- 7. Written sections, each drawn wide for desktop and narrow for phones ----
{
  const heading = (n, title, W) => {
    const x = W > 700 ? 50 : 26;
    const full = text(display, `(${n}) ${title.toUpperCase()}`, 0, 0, 100).width / 100;
    const size = Math.min(W > 700 ? 112 : 92, (W - x * 2) / full);
    const num = text(display, `(${n})`, x, size + 34, size, fill(accent));
    return num.svg + text(display, title.toUpperCase(), x + num.width + size * 0.22, size + 34, size, fill(paper)).svg;
  };
  const sizes = { wide: 1200, narrow: 640 };
  const write = (name, title, draw) => {
    for (const [kind, W] of Object.entries(sizes)) {
      const wide = kind === 'wide';
      const { h, art } = draw({ W, wide, x: wide ? 52 : 28, size: wide ? 30 : 31, room: wide ? 1040 : 584 });
      files[`${name}-${kind}.svg`] = svg(W, Math.ceil(h), title, '', art);
    }
  };
  // A heading, then any paragraphs under it.
  const section = (name, n, title, paragraphs = []) => write(name, `${title}. ${paragraphs.map((p) => p[0]).join(' ')}`, ({ W, wide, x, size, room }) => {
    let y = wide ? 214 : 190, art = heading(n, title, W);
    for (const [str, color] of paragraphs) {
      const p = paragraph(body, str, x, y, size, room, color);
      art += p.svg; y += p.height + size * 0.7;
    }
    return { h: paragraphs.length ? y - 4 : (wide ? 192 : 170), art };
  });
  const details = (name, title, points) => write(name, `${title}: ${points.join('. ')}`, ({ wide, x, size, room }) => {
    let art = text(body, title, x, 40, size + 3, fill(paper)).svg;
    const cols = wide ? 2 : 1, colW = wide ? 530 : room;
    let y = 40 + size * 1.9;
    for (let i = 0; i < points.length; i += cols) {
      const row = points.slice(i, i + cols).map((p, c) => {
        const px = x + c * 560, t = paragraph(body, p, px + 28, y, size - 3, colW - 28, '#C3C6BB', 1.4);
        art += `<rect x="${px}" y="${y - size * 0.55}" width="12" height="12" fill="${accent}"/>${t.svg}`;
        return t.height;
      });
      y += Math.max(...row) + 14;
    }
    return { h: y + 34, art };
  });

  section('about', '01', 'About', [
    ["I'm a Flutter developer more interested in useful systems than trendy projects. If it doesn't scale or solve a real problem, it's not worth building.", paper],
    ["Right now I'm working on scaling SaaS architecture and making call systems more reliable.", '#C3C6BB'],
  ]);
  section('work', '02', 'Selected work');
  details('stores-details', 'How the store platform works', ['Businesses create and run their own stores, with each client logically isolated', 'Shopify-like product and order management', 'API-driven mobile apps with a Flutter frontend', 'Admin and client dashboards']);
  details('calls-details', 'How the calling works', ['Outgoing calls from the app to normal phone users', 'Call logs and recording', 'Backend call tracking and storage', 'Multi-company support for business use']);
  details('shopify-details', 'How the Shopify app works', ['Orders, products and customer sync', 'Custom UI over the Shopify backend', 'Fixed real-world issues, like product images missing in the app but not on the web']);
  write('pinned', 'Pinned repos', ({ x, size }) => ({ h: 74, art: text(body, 'Pinned repos', x, 50, size + 3, fill(paper)).svg }));

  write('toolbox', 'Toolbox. Mobile: Flutter, Dart. Backend: Django, Firebase, REST APIs. Database: PostgreSQL, MongoDB. Infra: Docker, Git, Linux', ({ W, wide, x, size }) => {
    const groups = [['Mobile', 'Flutter', 'Dart'], ['Backend', 'Django', 'Firebase', 'REST APIs'], ['Database', 'PostgreSQL', 'MongoDB'], ['Infra', 'Docker', 'Git', 'Linux']];
    let art = heading('03', 'Toolbox', W);
    groups.forEach(([name, ...tools], i) => {
      const gx = x + (wide ? i * 280 : (i % 2) * 300), gy = (wide ? 212 : 200) + (wide ? 0 : Math.floor(i / 2) * 230);
      art += text(body, name, gx, gy, size - 2, fill(accent)).svg + tools.map((t, k) => text(body, t, gx, gy + 48 + k * 44, size, fill(paper)).svg).join('');
    });
    return { h: wide ? 390 : 610, art };
  });
  section('year', '04', 'My year');
  section('move', '05', 'Your move', [['One game of snakes and ladders, shared by everyone who visits. Select the board to roll the dice, then press Create. It updates in a few minutes.', paper]]);
  section('messages-intro', '06', 'Message wall', [["Write me a short message, up to 120 characters. The button opens GitHub, where you type it and press Create. It shows up here once I've approved it.", paper]]);
  section('hi', '07', 'Say hi');

  // Pinned repos. Without a pin list, the existing pictures and links are left as they are.
  if (pins) {
    for (let i = 0; i < 6; i++) {
      const pin = pins[i];
      const name = pin?.name ?? 'More repos';
      const about = pin ? pin.description || pinNotes[pin.name] || '' : 'See everything else on my GitHub.';
      const note = about.charAt(0).toUpperCase() + about.slice(1);
      const all = (pin?.languages.nodes ?? []).map((l) => l.name).filter((l) => !scaffolding.has(l));
      // The HTML in a Flutter repo is generated for its web build.
      const langs = (all.includes('Dart') ? ['Dart', ...all.filter((l) => l !== 'Dart' && l !== 'HTML')] : all).slice(0, 2);
      const facts = [...langs, ...(pin?.isFork ? ['Fork'] : []), ...(pin?.stargazerCount ? [`${pin.stargazerCount} ${pin.stargazerCount === 1 ? 'star' : 'stars'}`] : [])];
      write(`pin-${i + 1}`, escape(name), ({ W, wide }) => {
        const x = wide ? 50 : 26, w = W - x * 2, pad = x + 30;
        const side = facts.map((f) => ({ f, width: text(mono, f, 0, 0, 21).width }));
        const sideWidth = side.reduce((a, t) => a + t.width + 46, 0);
        const title = text(mono, name, pad, 60, wide ? 31 : 32, fill(paper));
        const p = paragraph(body, note, pad, 102, wide ? 25 : 27, w - 60 - (wide ? 90 : 20), '#C3C6BB', 1.35);
        const h = 102 + p.height - (wide ? 12 : 14) + (wide ? 0 : facts.length ? 44 : 0);
        let fx = wide ? x + w - 96 - sideWidth : pad;
        const fy = wide ? 58 : h - 24;
        const row = side.map((t) => {
          const part = `<circle cx="${fx + 7}" cy="${fy - 7}" r="7" fill="${accent}"/>${text(mono, t.f, fx + 22, fy, 21, fill(muted)).svg}`;
          fx += t.width + 46;
          return part;
        }).join('');
        const ax = x + w - 62;
        return { h: h + 16, art: `<rect x="${x}" y="4" width="${w}" height="${h}" rx="22" fill="#1D1F1A"/>${title.svg}${p.svg}${row}<path d="M${ax} 64l24-24m-19 0h19v19" fill="none" stroke="${accent}" stroke-width="5"/>` };
      });
    }
  }

  // Quick messages: each opens GitHub with the text already written. The wording is also in the README links.
  [['GREAT', 'PROFILE!'], ["LET'S WORK", 'TOGETHER'], ['HI FROM A', 'FLUTTER DEV']].forEach((lines, i) => {
    const left = [17, 10, 3][i], x = left + 28;
    files[`quick-${i + 1}.svg`] = svg(400, 212, `Quick message: ${lines.join(' ')}`, `.q{animation:q 4.5s ${i * 0.5}s ease-in-out infinite}@keyframes q{0%,16%,100%{transform:none}8%{transform:translateX(9px)}}`,
      `<path d="M${left + 24} 8h332q24 0 24 24v116q0 24-24 24H${left + 74}l-30 26v-26h-20q-24 0-24-24V32q0-24 24-24z" fill="#262922"/>${lines.map((l, k) => text(display, l, x, 78 + k * 60, 58, fill(paper)).svg).join('')}<path class="q" d="M${left + 312} 74l40 16-40 16 7-16z" fill="${accent}"/>`);
  });

  // Link tiles, two to a row.
  const tiles = { 'link-linkedin': 'LinkedIn', 'link-repos': 'All repos' };
  Object.entries(tiles).forEach(([name, label], i) => {
    const left = i % 2 ? 8 : 50;
    files[`${name}.svg`] = svg(600, 124, label, '', `<rect x="${left}" y="8" width="542" height="108" rx="20" fill="#1D1F1A"/>${text(mono, label, left + 28, 72, 29, fill(paper)).svg}<path d="M${left + 494} 76l22-22m-18 0h18v18" fill="none" stroke="${accent}" stroke-width="5"/>`);
  });
}

// ---- 8. Contributions ----
Object.assign(files, contributionArt(days, years));
// The year buttons link to that year on GitHub, so their links move on each January.
const readme = new URL('README.md', root);
let slot = 0;
let page = (await fs.readFile(readme, 'utf8')).replace(/from=\d{4}-01-01&to=\d{4}-12-31/g, () => { const y = years[slot++].year; return `from=${y}-01-01&to=${y}-12-31`; });
if (pins) {
  page = page.replace(/<a href="[^"]*">(<picture><source media="[^"]*" srcset="\.\/assets\/pin-(\d)-narrow\.svg"><img [^>]*alt=")[^"]*"/g, (_, rest, n) => {
    const pin = pins[n - 1];
    return `<a href="${pin ? escape(pin.url) : `https://github.com/${user}?tab=repositories`}">${rest}${escape(pin ? `${pin.name}: ${pin.description || pinNotes[pin.name] || 'pinned repo'}` : 'All repos')}"`;
  });
}
await fs.writeFile(readme, page);

await fs.mkdir(new URL('assets/', root), { recursive: true });
for (const [name, body] of Object.entries(files)) {
  await fs.writeFile(new URL(`assets/${name}`, root), body);
  console.log(name.padEnd(20), `${Math.round(body.length / 1024)} KB`);
}
console.log(JSON.stringify({ total: days.reduce((a, d) => a + d.n, 0), languages }));
