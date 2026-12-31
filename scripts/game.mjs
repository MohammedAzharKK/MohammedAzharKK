// Shared snakes and ladders, played by opening an issue titled "roll".
//   node scripts/game.mjs          draw the board
//   node scripts/game.mjs play     take every waiting roll, then draw
//   node scripts/game.mjs reply    answer and close the issues that were played
import fs from 'node:fs/promises';
import { randomInt } from 'node:crypto';
import { config, root, text, fill, svg, display, mono } from './lib.mjs';

const { accent, ink, paper, muted } = config;
const LAST = 50;
export const jumps = { 3: 15, 8: 27, 20: 39, 33: 46, 17: 4, 31: 12, 44: 23, 49: 32 };
const stateFile = new URL('data/game.json', root);
const repliesFile = new URL('node_modules/.game-replies.json', root);
const repo = process.env.GITHUB_REPOSITORY;

export function move(state, player, die) {
  const from = state.position;
  const landed = Math.min(from + die, LAST);
  const to = jumps[landed] ?? landed;
  const won = to === LAST;
  const turn = { player, die, from, landed, to };
  return {
    turn, won,
    state: { ...state, position: won ? 1 : to, rolls: state.rolls + 1, wins: state.wins + (won ? 1 : 0), turns: [turn, ...state.turns].slice(0, 4) },
  };
}

export function draw(state) {
  const W = 1200, H = 520, c = 74, bx = 50, by = 75;
  const at = (n) => {
    const row = Math.floor((n - 1) / 10), k = (n - 1) % 10;
    return [bx + (row % 2 ? 9 - k : k) * c + c / 2, by + (4 - row) * c + c / 2];
  };
  const cells = Array.from({ length: LAST }, (_, i) => {
    const [x, y] = at(i + 1), end = i + 1 === LAST;
    return `<rect x="${x - 35}" y="${y - 35}" width="70" height="70" rx="9" fill="${end ? accent : (i + Math.floor(i / 10)) % 2 ? '#1D1F1A' : '#272923'}"/>${text(mono, String(i + 1), x - 28, y - 14, 17, fill(end ? ink : muted)).svg}`;
  }).join('');
  const links = Object.entries(jumps).map(([a, b]) => {
    const [x1, y1] = at(Number(a)), [x2, y2] = at(b);
    const len = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / len, uy = (y2 - y1) / len, nx = -uy, ny = ux;
    if (b > a) {
      let d = '';
      for (const s of [-10, 10]) d += `M${x1 + nx * s} ${y1 + ny * s}L${x2 + nx * s} ${y2 + ny * s}`;
      for (let t = 14; t < len - 6; t += 20) d += `M${x1 + ux * t + nx * 10} ${y1 + uy * t + ny * 10}l${-nx * 20} ${-ny * 20}`;
      return `<path d="${d}" fill="none" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>`;
    }
    const n = 4, seg = len / n;
    let d = `M${x1} ${y1}`;
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? -24 : 24, m = (i + 0.5) * seg, e = (i + 1) * seg;
      d += `Q${x1 + ux * m + nx * s} ${y1 + uy * m + ny * s} ${x1 + ux * e} ${y1 + uy * e}`;
    }
    return `<path d="${d}" fill="none" stroke="${paper}" stroke-width="11" stroke-linecap="round"/><circle cx="${x1}" cy="${y1}" r="12" fill="${paper}"/><circle cx="${x1 - 4}" cy="${y1 - 2}" r="2.5" fill="${ink}"/><circle cx="${x1 + 4}" cy="${y1 - 2}" r="2.5" fill="${ink}"/>`;
  }).join('');

  const t = state.turns[0];
  const [px, py] = at(state.position);
  const off = (n) => { const [x, y] = at(n); return `translate(${x - px}px,${y - py}px)`; };
  const hop = t && t.to === state.position
    ? `.tok{animation:tok 6s cubic-bezier(.6,0,.3,1) infinite}@keyframes tok{0%,12%{transform:${off(t.from)}}32%,42%{transform:${off(t.landed)}}60%,100%{transform:none}}` : '';
  const die = t?.die ?? 6;
  const pips = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }[die];
  const px0 = 846;
  const name = (p) => (p.length > 14 ? `${p.slice(0, 13)}…` : p);
  const log = state.turns.length
    ? state.turns.map((m, i) => text(mono, `${name(m.player)} ${m.die}`, px0, 306 + i * 38, 25, fill(i ? muted : paper)).svg).join('')
    : text(mono, 'No rolls yet.', px0, 306, 25, fill(paper)).svg + text(mono, 'Be the first.', px0, 344, 25, fill(muted)).svg;
  return svg(W, H, `Shared snakes and ladders. The token is on square ${state.position} of ${LAST}.`,
    `${hop}.die{transform-box:fill-box;transform-origin:center;animation:die 6s infinite}@keyframes die{0%{transform:rotate(-200deg) scale(.7)}10%,92%{transform:none}100%{transform:rotate(-200deg) scale(.7)}}`,
    `<rect width="${W}" height="${H}" fill="${ink}"/>${cells}${links}
<g class="tok"><circle cx="${px}" cy="${py}" r="22" fill="${ink}"/><circle cx="${px}" cy="${py}" r="18" fill="${accent}"/>${text(display, 'A', px, py + 10, 28, { ...fill(ink), anchor: 'middle' }).svg}</g>
<g class="die"><rect x="${px0}" y="75" width="126" height="126" rx="24" fill="${accent}"/>${pips.map((p) => `<circle cx="${px0 + 31 + (p % 3) * 32}" cy="${106 + Math.floor(p / 3) * 32}" r="11" fill="${ink}"/>`).join('')}</g>
${text(display, 'ROLL', px0 + 152, 134, 66, fill(paper)).svg}${text(display, 'THE DICE', px0 + 152, 190, 48, fill(paper)).svg}
${text(mono, 'Latest rolls', px0, 260, 22, fill(accent)).svg}${log}${text(mono, `${state.rolls} ${state.rolls === 1 ? 'roll' : 'rolls'}, ${state.wins} ${state.wins === 1 ? 'win' : 'wins'}`, px0, 444, 22, fill(muted)).svg}`);
}

async function api(path, options = {}) {
  const r = await fetch(`https://api.github.com/repos/${repo}/${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'User-Agent': 'profile-readme-game', Accept: 'application/vnd.github+json' },
  });
  if (!r.ok) throw new Error(`GitHub returned ${r.status} for ${path}`);
  return r.json();
}

async function main(mode) {
  if (mode === 'reply') {
    for (const { number, body } of JSON.parse(await fs.readFile(repliesFile, 'utf8'))) {
      await api(`issues/${number}/comments`, { method: 'POST', body: JSON.stringify({ body }) });
      await api(`issues/${number}`, { method: 'PATCH', body: JSON.stringify({ state: 'closed' }) });
    }
    return;
  }
  let state = JSON.parse(await fs.readFile(stateFile, 'utf8'));
  if (mode === 'play') {
    const replies = [];
    const open = await api('issues?state=open&sort=created&direction=asc&per_page=100');
    // Only the title, number and author are used. The issue text is never read.
    const waiting = open.filter((i) => !i.pull_request && i.title.trim().toLowerCase() === 'roll'
      && /^[a-z\d-]{1,39}$/i.test(i.user.login));
    for (const issue of waiting.slice(0, 20)) {
      if (issue.number <= state.lastIssue) {
        replies.push({ number: issue.number, body: 'This roll has already been played.' });
        continue;
      }
      const result = move(state, issue.user.login, randomInt(1, 7));
      state = { ...result.state, lastIssue: issue.number };
      const { die, landed, to } = result.turn;
      const slide = to > landed ? ` A ladder took you up to ${to}.` : to < landed ? ` A snake took you down to ${to}.` : '';
      replies.push({ number: issue.number, body: `You rolled a ${die} and landed on ${landed}.${slide}${result.won ? ' You won! The board has been reset.' : ''}\n\nThe [board](https://github.com/${repo.split('/')[0]}) updates in a few minutes.` });
    }
    await fs.writeFile(repliesFile, JSON.stringify(replies));
    await fs.writeFile(stateFile, `${JSON.stringify(state, null, 2)}\n`);
  }
  await fs.writeFile(new URL('assets/game.svg', root), draw(state));
}

if (process.argv[1]?.endsWith('game.mjs')) await main(process.argv[2]);
