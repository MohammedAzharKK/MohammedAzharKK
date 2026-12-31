// Commit Breaker, contribution stats and year buttons, all drawn from real contribution days.
import { config, text, fill, svg, display, mono, body } from './lib.mjs';

const { accent, ink, paper, muted } = config;
const shades = ['#20221D', '#4F6A14', '#7F9F1F', '#A9D02B', accent];
const sum = (list) => list.reduce((a, d) => a + d.n, 0);
const weekday = (d) => new Date(`${d.date}T00:00:00Z`).getUTCDay();
const nice = (date, options) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
const f1 = (n) => +n.toFixed(1);

// Sorts days into weeks (columns) and weekdays (rows), shaded by how busy they were.
function grid(days) {
  const busy = days.filter((d) => d.n).map((d) => d.n).sort((a, b) => a - b);
  const cut = [0.25, 0.5, 0.75].map((q) => busy[Math.floor(busy.length * q)] ?? 1);
  const first = weekday(days[0]);
  return days.map((d, i) => ({ ...d, col: Math.floor((i + first) / 7), row: (i + first) % 7, level: d.n ? 1 + cut.filter((c) => d.n > c).length : 0 }));
}

// ---- Commit Breaker ----
// Plays a real game of brick breaker ahead of time, then writes it down as an animation.
export function simulate(cells, box) {
  const bricks = new Map(cells.filter((c) => c.n).map((c) => [`${c.col},${c.row}`, c]));
  const { x0, y0, pitch, cols, paddleY, start, end, speed } = box;
  const right = x0 + cols * pitch, top = y0 - 6;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let x = (x0 + right) / 2, y = paddleY, vx = 0, vy = 0, t = start, pierced = 0;
  const path = [{ t, x, y }], catches = [{ t, x }], hits = [];
  const aim = () => {
    const targets = [...bricks.values()]
      .map((c) => ({ dx: x0 + (c.col + 0.5) * pitch - x, dy: y0 + (c.row + 0.5) * pitch - y, w: c.n * (0.4 + random()) }))
      .filter((c) => Math.abs(c.dx) < Math.abs(c.dy) * 1.25).sort((a, b) => b.w - a.w);
    const { dx, dy } = targets[0] ?? { dx: (random() - 0.5) * 300, dy: -300 };
    const len = Math.hypot(dx, dy);
    vx = (dx / len) * speed; vy = (dy / len) * speed; pierced = 0;
  };
  aim();
  const step = 0.003;
  while (t < end || vy < 0 || y < paddleY - 4) {
    x += vx * step; y += vy * step; t += step;
    let turned = false;
    if ((x < x0 + 8 && vx < 0) || (x > right - 8 && vx > 0)) { vx = -vx; turned = true; }
    const key = `${Math.floor((x - x0) / pitch)},${Math.floor((y - y0) / pitch)}`;
    const brick = bricks.get(key);
    if (brick && pierced < 7) {
      bricks.delete(key); hits.push({ t, brick }); pierced++;
      if (pierced === 4 && vy < 0) { vy = -vy; turned = true; }
    }
    if (y < top && vy < 0) { vy = -vy; turned = true; }
    if (y >= paddleY && vy > 0) {
      y = paddleY; path.push({ t, x, y }); catches.push({ t, x });
      if (t >= end) break;
      aim();
    } else if (turned) path.push({ t, x, y });
  }
  return { path, catches, hits };
}

function breaker(days) {
  const W = 1200, H = 640, T = 40, pitch = 20.6, size = 16.6, x0 = 52, y0 = 206, paddleY = 566;
  const cells = grid(days), cols = cells.at(-1).col + 1;
  const total = sum(days), fillEnd = 6;
  const { path, catches, hits } = simulate(cells, { x0, y0, pitch, cols, paddleY, start: 7, end: 35, speed: 880 });
  const pc = (t) => +((t / T) * 100).toFixed(2);
  const hitAt = new Map(hits.map((h) => [h.brick, h.t]));

  let css = '.c{transform-box:fill-box;transform-origin:center}';
  let art = '';
  cells.forEach((c, i) => {
    const x = f1(x0 + c.col * pitch), y = f1(y0 + c.row * pitch);
    const box = (color, extra = '') => `<rect ${extra}x="${x}" y="${y}" width="${size}" height="${size}" rx="4" fill="${color}"/>`;
    art += box(shades[0]);
    if (!c.n) return;
    const a = pc(0.3 + (i / cells.length) * (fillEnd - 0.3)), gone = pc(hitAt.get(c) ?? 38.6);
    css += `.c${i}{animation:c${i} ${T}s infinite}@keyframes c${i}{0%,${a}%{transform:scale(0)}${+(a + 0.5).toFixed(2)}%{transform:scale(1.35)}${+(a + 1).toFixed(2)}%,${gone}%{transform:none;opacity:1}${+(gone + 0.9).toFixed(2)}%{transform:scale(1.9);opacity:0}100%{transform:scale(0);opacity:0}}`;
    art += box(shades[c.level], `class="c c${i}" `);
  });

  const months = [];
  let lastMonth = '', lastCol = -9;
  for (const c of cells) {
    const m = nice(c.date, { month: 'short' });
    if (m === lastMonth) continue;
    lastMonth = m;
    if (c.col > cols - 2) continue;
    if (c.col - lastCol < 3) months.pop(); // too close: keep the fuller month
    lastCol = c.col;
    months.push(text(mono, m, x0 + c.col * pitch, y0 - 16, 19, fill(muted)).svg);
  }

  const last = path.at(-1);
  css += `.ball{animation:ball ${T}s linear infinite}@keyframes ball{0%,${pc(6.4)}%{transform:translate(${f1(path[0].x)}px,${paddleY}px);opacity:0}${pc(6.6)}%{opacity:1}${path.map((p) => `${pc(p.t)}%{transform:translate(${f1(p.x)}px,${f1(p.y)}px);opacity:1}`).join('')}${pc(last.t + 0.3)}%,100%{transform:translate(${f1(last.x)}px,${paddleY}px);opacity:0}}`;
  css += `.pad{animation:pad ${T}s cubic-bezier(.5,0,.4,1) infinite}@keyframes pad{0%{transform:translateX(${f1(path[0].x)}px)}${catches.map((p) => `${pc(p.t)}%{transform:translateX(${f1(p.x)}px)}`).join('')}100%{transform:translateX(${f1(path[0].x)}px)}}`;

  // The counter first adds up the contributions, then keeps score.
  const digitWidth = (d) => text(display, d, 0, 0, 104).width;
  const digits = [...'0123456789,'].map((d) => text(display, d, 0, 0, 104, { attrs: `id="d${d === ',' ? 'c' : d}"` }).svg).join('');
  const number = (n) => {
    let x = W - 52;
    return [...n.toLocaleString('en-US')].reverse().map((d) => { x = f1(x - digitWidth(d)); return `<use xlink:href="#d${d === ',' ? 'c' : d}" x="${x}"/>`; }).join('');
  };
  const ticks = [{ t: 0, n: 0 }];
  for (let i = 1; i <= 14; i++) ticks.push({ t: 0.3 + (i / 14) * (fillEnd - 0.3), n: sum(days.slice(0, Math.round((i / 14) * days.length))) });
  ticks.push({ t: 7, n: 0, score: true });
  let score = 0, next = 0;
  for (const c of catches.slice(1)) {
    while (next < hits.length && hits[next].t <= c.t) score += hits[next++].brick.n;
    if (c.t - ticks.at(-1).t > 0.5) ticks.push({ t: c.t, n: score, score: true });
  }
  ticks.push({ t: ticks.at(-1).t + 0.1, n: score, score: true });
  const show = (from, to) => `{0%,${Math.max(0, pc(from) - 0.01).toFixed(2)}%{opacity:0}${pc(from)}%,${(pc(to) - 0.01).toFixed(2)}%{opacity:1}${pc(to)}%,100%{opacity:0}}`;
  const counter = ticks.map((k, i) => {
    const to = ticks[i + 1]?.t ?? T;
    css += `.n${i}{animation:n${i} ${T}s step-end infinite}@keyframes n${i}${i ? show(k.t, to) : `{0%{opacity:1}${pc(to)}%,100%{opacity:0}}`}`;
    return `<g class="n${i}" opacity="${i === 14 ? 1 : 0}" transform="translate(0 116)" fill="${k.score ? accent : paper}">${number(k.n)}</g>`;
  }).join('');
  css += `.la{animation:la ${T}s step-end infinite}@keyframes la{0%{opacity:1}${pc(7)}%,100%{opacity:0}}.lb{animation:lb ${T}s step-end infinite}@keyframes lb{0%{opacity:0}${pc(7)}%,100%{opacity:1}}`;

  const legend = shades.map((s, i) => `<rect x="${W - 246 + i * 24}" y="${H - 38}" width="17" height="17" rx="4" fill="${s}"/>`).join('');
  return svg(W, H, `Commit Breaker: ${total} contributions in the last year fill the grid, then a ball breaks them for points`, css,
    `<rect width="${W}" height="${H}" fill="${ink}"/>${text(display, 'COMMIT BREAKER', 50, 98, 84, fill(paper)).svg}${text(mono, 'Every box is a day I contributed.', 52, 144, 25, fill(muted)).svg}
${counter}<g class="la">${text(mono, 'contributions', W - 52, 150, 22, { ...fill(muted), anchor: 'end' }).svg}</g><g class="lb" opacity="0">${text(mono, 'points', W - 52, 150, 22, { ...fill(muted), anchor: 'end' }).svg}</g>
${months.join('')}${art}
<g class="pad" transform="translate(${W / 2} 0)"><rect x="-70" y="${paddleY + 12}" width="140" height="16" rx="8" fill="${paper}"/></g><g class="ball" opacity="0"><circle r="11" fill="${paper}"/></g>
${text(mono, 'Less', W - 258, H - 23, 19, { ...fill(muted), anchor: 'end' }).svg}${legend}${text(mono, 'More', W - 118, H - 23, 19, fill(muted)).svg}`,
    digits);
}

// ---- Stats ----
export function streaks(days) {
  let longest = 0, run = 0;
  for (const d of days) { run = d.n ? run + 1 : 0; longest = Math.max(longest, run); }
  // Today only counts once something has been pushed, so an empty today does not end a streak.
  let current = 0;
  for (let i = days.at(-1).n ? days.length - 1 : days.length - 2; i >= 0 && days[i].n; i--) current++;
  return { longest, current };
}

function stats(days, wide) {
  const { longest, current } = streaks(days);
  const best = days.reduce((a, d) => (d.n > a.n ? d : a));
  const names = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const by = names.map((_, i) => sum(days.filter((d) => weekday(d) === i)));
  const top = by.indexOf(Math.max(...by));
  const plural = (n) => (n === 1 ? 'day' : 'days');
  const items = [[current, 'Current streak', plural(current)], [longest, 'Longest streak', plural(longest)], [best.n, 'Best day', nice(best.date, { day: 'numeric', month: 'short', year: 'numeric' })]];
  const W = wide ? 1200 : 640, x = wide ? 50 : 26, H = wide ? 330 : 640, cell = wide ? 226 : 200;
  const label = wide ? 25 : 27;
  let art = items.map(([n, name, sub], i) => {
    const gx = x + i * cell;
    return `${text(body, name, gx + 2, 52, label, fill(paper)).svg}<g class="s" style="animation-delay:${i * 0.4}s">${text(display, String(n), gx, 190, 150, fill(accent)).svg}</g>${text(body, sub, gx + 2, 236, label - 1, fill(muted)).svg}`;
  }).join('');
  const bx = wide ? 756 : x, by0 = wide ? 0 : 290, bw = wide ? 56 : 84, height = 150;
  art += text(body, `${names[top]} is my busiest day`, bx + 2, by0 + 52, label, fill(paper)).svg;
  by.forEach((n, i) => {
    const h = Math.max(8, (n / by[top]) * height), px = bx + i * bw, w = bw - 14;
    art += `<rect class="b" style="animation-delay:${(i * 0.12).toFixed(2)}s" x="${px}" y="${f1(by0 + 236 - h)}" width="${w}" height="${f1(h)}" rx="8" fill="${i === top ? accent : '#3A3D34'}"/>${text(mono, names[i][0], px + w / 2, by0 + 274, 22, { ...fill(i === top ? accent : muted), anchor: 'middle' }).svg}`;
  });
  return svg(W, H, `Current streak ${current} ${plural(current)}. Longest streak ${longest} ${plural(longest)}. Best day ${best.n} contributions on ${best.date}. Busiest weekday ${names[top]}.`,
    '.s{transform-box:fill-box;transform-origin:left bottom;animation:s 6s cubic-bezier(.2,1.6,.4,1) infinite}@keyframes s{0%{transform:scale(.6,.2)}10%,100%{transform:none}}.b{transform-box:fill-box;transform-origin:bottom;animation:b 6s cubic-bezier(.2,1.5,.4,1) infinite}@keyframes b{0%{transform:scaleY(.05)}16%,100%{transform:none}}',
    art);
}

// ---- Year buttons ----
function yearButton(year, days, slot) {
  const W = 400, H = 216, left = [17, 10, 7][slot], w = 372;
  const cells = days.length ? grid(days) : [];
  const p = 6.35, gx = left + 20;
  const boxes = cells.map((c) => `<rect class="y" style="animation-delay:${(c.col * 0.05).toFixed(2)}s" x="${f1(gx + c.col * p)}" y="${f1(142 + c.row * p)}" width="5" height="5" rx="1" fill="${c.level ? shades[c.level] : '#30332B'}"/>`).join('');
  return svg(W, H, `${year}: ${sum(days)} contributions`,
    '.y{animation:y 5s infinite}@keyframes y{0%,12%,100%{opacity:1}5%{opacity:.15}}',
    `<rect x="${left}" y="10" width="${w}" height="196" rx="22" fill="#1D1F1A"/>${text(display, String(year), gx, 84, 72, fill(accent)).svg}${text(mono, sum(days).toLocaleString('en-US'), left + w - 20, 62, 27, { ...fill(paper), anchor: 'end' }).svg}${text(mono, 'contributions', left + w - 20, 92, 17, { ...fill(muted), anchor: 'end' }).svg}${boxes}`);
}

export function contributionArt(days, years) {
  const art = { 'breaker.svg': breaker(days), 'stats-wide.svg': stats(days, true), 'stats-narrow.svg': stats(days, false) };
  years.forEach(({ year, days: list }, i) => { art[`year-${i}.svg`] = yearButton(year, list, i); });
  return art;
}
