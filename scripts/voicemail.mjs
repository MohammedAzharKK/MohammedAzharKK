// Voicemail wall. A visitor opens an issue titled "voicemail"; it shows once the owner labels it "approved".
//   node scripts/voicemail.mjs          draw the wall
//   node scripts/voicemail.mjs update   add or remove the message from the current GitHub event
//   node scripts/voicemail.mjs reply    tell the visitor and close the issue
import fs from 'node:fs/promises';
import { config, root, text, fill, svg, paragraph, display, mono, body } from './lib.mjs';

const { accent, ink, paper, muted } = config;
const LIMIT = 120, SHOWN = 4, KEPT = 30;
const file = new URL('data/voicemail.json', root);

// Keeps one short line of characters the lettering can draw. Everything else is dropped.
export function clean(raw) {
  const drawable = [...String(raw ?? '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/\s+/g, ' ')]
    .filter((c) => c === ' ' || body.charToGlyph(c).index > 0).join('').replace(/ +/g, ' ').trim();
  return drawable.length > LIMIT ? `${drawable.slice(0, LIMIT - 1).trim()}…` : drawable;
}

export function update(messages, event, owner) {
  const { action, label, sender, issue } = event;
  const allowed = label?.name === 'approved' && sender?.login === owner
    && issue.title.trim().toLowerCase() === 'voicemail' && /^[a-z\d-]{1,39}$/i.test(issue.user.login);
  if (!allowed) return messages;
  const others = messages.filter((m) => m.issue !== issue.number);
  if (action === 'unlabeled') return others;
  const message = clean(issue.body);
  if (action !== 'labeled' || !message) return messages;
  return [{ issue: issue.number, from: issue.user.login, message, date: issue.created_at.slice(0, 10) }, ...others].slice(0, KEPT);
}

export function draw(messages, wide) {
  const W = wide ? 1200 : 640, x = wide ? 50 : 26, w = W - x * 2, size = wide ? 28 : 29, turn = 5;
  const list = messages.slice(0, SHOWN);
  const T = Math.max(list.length, 1) * turn;
  let y = 8, art = '', defs = '', css = '';
  if (list.length) {
    css = `.m{animation:m ${T}s linear infinite both}@keyframes m{0%{transform:scaleX(0)}${(90 / list.length).toFixed(1)}%{transform:scaleX(1)}${(96 / list.length).toFixed(1)}%,100%{transform:scaleX(0)}}`;
  }
  list.forEach((m, i) => {
    const tx = x + (wide ? 124 : 100), tw = wide ? 600 : w - 126;
    const p = paragraph(body, m.message, tx, y + 92, size, tw, paper, 1.35);
    const waveY = wide ? 0 : p.height + 18;
    const h = Math.max(wide ? 132 : 0, 74 + p.height + 16 + (wide ? 0 : 74));
    const bars = 34, wx = wide ? 812 : tx, ww = wide ? 308 : tw, mid = wide ? y + h / 2 : y + 74 + waveY + 24;
    // The waveform shape comes from the message itself, so each one looks different.
    const wave = (color) => Array.from({ length: bars }, (_, k) => {
      const code = m.message.charCodeAt(k % m.message.length) * (k + 3);
      const bh = 8 + (code % (wide ? 52 : 40));
      return `<rect x="${(wx + (k * ww) / bars).toFixed(1)}" y="${(mid - bh / 2).toFixed(1)}" width="5" height="${bh}" rx="2.5" fill="${color}"/>`;
    }).join('');
    const cx = x + (wide ? 62 : 52), cy = y + (wide ? h / 2 : 58), r = wide ? 34 : 30;
    const when = new Date(`${m.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const from = m.from.length > 20 ? `${m.from.slice(0, 19)}…` : m.from;
    defs += `<clipPath id="v${i}"><rect class="m" style="animation-delay:${i * turn}s;transform-origin:${wx}px 0" x="${wx}" y="${y}" width="${ww}" height="${h}"/></clipPath>`;
    const name = text(mono, `@${from}`, tx, y + 50, 23, fill(accent));
    art += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="24" fill="#1D1F1A"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}"/><path d="M${cx - 9} ${cy - 14}v28l24-14z" fill="${ink}"/>${name.svg}${text(mono, when, tx + name.width + 18, y + 50, 20, fill(muted)).svg}${p.svg}${wave('#565A4F')}<g clip-path="url(#v${i})">${wave(accent)}</g>`;
    y += h + 16;
  });
  if (!list.length) {
    art += `<rect x="${x + 2}" y="${y + 2}" width="${w - 4}" height="150" rx="24" fill="none" stroke="#3A3D34" stroke-width="4" stroke-dasharray="14 12"/>${text(body, 'No messages yet. Yours could be the first.', W / 2, y + 86, wide ? 32 : 27, { ...fill(paper), anchor: 'middle' }).svg}`;
    y += 170;
  }
  css += '.rec{animation:rec 1.4s ease-in-out infinite}@keyframes rec{50%{opacity:.25}}';
  const label = text(display, 'LEAVE A MESSAGE', 0, 0, 58).width;
  const start = (W - label - 48) / 2;
  art += `<rect x="${x}" y="${y}" width="${w}" height="104" rx="52" fill="${accent}"/><circle class="rec" cx="${start + 14}" cy="${y + 52}" r="14" fill="${ink}"/>${text(display, 'LEAVE A MESSAGE', start + 48, y + 73, 58, fill(ink)).svg}`;
  return svg(W, Math.ceil(y + 104 + 44), `Voicemail wall with ${list.length} recent ${list.length === 1 ? 'message' : 'messages'}. Select it to leave one.`, css, art, defs);
}

async function main(mode) {
  const messages = JSON.parse(await fs.readFile(file, 'utf8'));
  if (!mode || mode === 'update') {
    let next = messages;
    if (mode === 'update') {
      const event = JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
      next = update(messages, event, process.env.GITHUB_REPOSITORY_OWNER);
      await fs.writeFile(file, `${JSON.stringify(next, null, 2)}\n`);
    }
    for (const kind of ['wide', 'narrow']) await fs.writeFile(new URL(`assets/voicemail-${kind}.svg`, root), draw(next, kind === 'wide'));
    return;
  }
  const { action, issue } = JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  if (action !== 'labeled') return;
  const added = messages.some((m) => m.issue === issue.number);
  const send = async (path, method, data) => {
    const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/issues/${issue.number}${path}`, {
      method, body: JSON.stringify(data), headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'User-Agent': 'profile-readme-voicemail', Accept: 'application/vnd.github+json' },
    });
    if (!r.ok) throw new Error(`GitHub returned ${r.status}`);
  };
  await send('/comments', 'POST', { body: added
    ? `Thanks for the message! It's on [the wall](https://github.com/${process.env.GITHUB_REPOSITORY_OWNER}) and will show in a few minutes.`
    : "This message couldn't be shown. The wall can only draw Latin letters, numbers and punctuation. Please send it again without emoji or other scripts." });
  await send('', 'PATCH', { state: 'closed' });
}

if (process.argv[1]?.endsWith('voicemail.mjs')) await main(process.argv[2]);
