// Message wall. A visitor opens an issue titled "message"; it shows once the owner labels it "approved".
//   node scripts/messages.mjs          draw the wall
//   node scripts/messages.mjs update   add or remove the message from the current GitHub event
//   node scripts/messages.mjs reply    tell the visitor and close the issue
import fs from 'node:fs/promises';
import sharp from 'sharp';
import { config, root, text, fill, svg, paragraph, display, mono, body } from './lib.mjs';

const { accent, ink, paper, muted } = config;
const LIMIT = 120, SHOWN = 4, KEPT = 30;
const file = new URL('data/messages.json', root);

// Keeps one short line of characters the lettering can draw. Everything else is dropped.
export function clean(raw) {
  const drawable = [...String(raw ?? '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/\s+/g, ' ')]
    .filter((c) => c === ' ' || body.charToGlyph(c).index > 0).join('').replace(/ +/g, ' ').trim();
  return drawable.length > LIMIT ? `${drawable.slice(0, LIMIT - 1).trim()}…` : drawable;
}

export function update(messages, event, owner) {
  const { action, label, sender, issue } = event;
  const allowed = label?.name === 'approved' && sender?.login === owner
    && issue.title.trim().toLowerCase() === 'message' && /^[a-z\d-]{1,39}$/i.test(issue.user.login);
  if (!allowed) return messages;
  const others = messages.filter((m) => m.issue !== issue.number);
  if (action === 'unlabeled') return others;
  const message = clean(issue.body);
  if (action !== 'labeled' || !message) return messages;
  return [{ issue: issue.number, from: issue.user.login, message, date: issue.created_at.slice(0, 10) }, ...others].slice(0, KEPT);
}

// The visitor's GitHub photo, made small and black and white to match the page.
async function loadPhoto(id) {
  try {
    const r = await fetch(`https://avatars.githubusercontent.com/u/${Number(id)}?s=120`);
    if (!r.ok) return null;
    const small = await sharp(Buffer.from(await r.arrayBuffer())).resize(112, 112).grayscale().jpeg({ quality: 72 }).toBuffer();
    return small.toString('base64');
  } catch { return null; } // the wall shows their initial instead
}

export function draw(messages, wide) {
  const W = wide ? 1200 : 640, x = wide ? 50 : 26, w = W - x * 2, size = wide ? 29 : 30, r = wide ? 42 : 36;
  const list = messages.slice(0, SHOWN);
  let y = 12, art = '', defs = '';
  const bubble = (bx, by, bw, bh, color) => `<path d="M${bx + 24} ${by}H${bx + bw - 24}q24 0 24 24V${by + bh - 24}q0 24-24 24H${bx + 24}q-24 0-24-24V${by + 52}l-20-20 20-6V${by + 24}q0-24 24-24z" fill="${color}"/>`;
  const bx = x + r * 2 + 32, room = w - r * 2 - 32;
  list.forEach((m, i) => {
    const p = paragraph(body, m.message, bx + 30, y + 92, size, room - 60, paper, 1.35);
    const name = text(mono, `@${!wide && m.from.length > 26 ? `${m.from.slice(0, 25)}…` : m.from}`, bx + 30, y + 46, wide ? 23 : 21, fill(accent));
    const when = new Date(`${m.date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    const date = text(mono, when, bx + 48 + name.width, y + 46, 20, fill(muted));
    const longest = Math.max(name.width + date.width + 78, p.width + 60);
    const h = 74 + p.height + 8, cx = x + r, cy = y + r;
    defs += `<clipPath id="p${i}"><circle cx="${cx}" cy="${cy}" r="${r}"/></clipPath>`;
    const face = /^[A-Za-z0-9+/=]+$/.test(m.photo ?? '')
      ? `<image x="${cx - r}" y="${cy - r}" width="${r * 2}" height="${r * 2}" clip-path="url(#p${i})" xlink:href="data:image/jpeg;base64,${m.photo}"/>`
      : `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${accent}"/>${text(display, m.from[0].toUpperCase(), cx, cy + 17, 48, { ...fill(ink), anchor: 'middle' }).svg}`;
    art += `<g class="m" style="animation-delay:${(0.2 + i * 0.35).toFixed(2)}s">${face}${bubble(bx, y, Math.min(room, Math.max(longest, 260)), h, '#262922')}${name.svg}${date.svg}${p.svg}</g>`;
    y += h + 24;
  });
  if (!list.length) {
    const cx = x + r, cy = y + r;
    art += `<circle cx="${cx}" cy="${cy}" r="${r - 2}" fill="none" stroke="#565A4F" stroke-width="4" stroke-dasharray="9 8"/>${bubble(bx, y, room, 128, '#262922')}${text(body, wide ? 'No messages yet. Yours could be the first.' : 'No messages yet. Be the first.', bx + 30, y + 54, size, fill(paper)).svg}${[0, 1, 2].map((k) => `<circle class="t" style="animation-delay:${k * 0.2}s" cx="${bx + 38 + k * 26}" cy="${y + 92}" r="8" fill="${accent}"/>`).join('')}`;
    y += 156;
  }
  const label = text(display, 'WRITE A MESSAGE', 0, 0, 58).width, start = (W - label - 62) / 2;
  art += `<rect x="${x}" y="${y}" width="${w}" height="104" rx="52" fill="${accent}"/><path d="M${start} ${y + 70}l4-14 26-26 10 10-26 26z" fill="${ink}"/>${text(display, 'WRITE A MESSAGE', start + 62, y + 73, 58, fill(ink)).svg}`;
  art += text(mono, wide ? 'Opens GitHub, account needed. Or pick a ready-made message:' : 'Opens GitHub. Or pick a quick one:', W / 2, y + 142, wide ? 23 : 21, { ...fill(muted), anchor: 'middle' }).svg;
  return svg(W, Math.ceil(y + 178), `Message wall with ${list.length} recent ${list.length === 1 ? 'message' : 'messages'}. Select it to write one on GitHub.`,
    '.m{animation:m .7s cubic-bezier(.2,1.4,.4,1) both;transform-box:fill-box;transform-origin:left top}@keyframes m{from{transform:scale(.6);opacity:0}}.t{animation:t 1.2s ease-in-out infinite}@keyframes t{0%,60%,100%{transform:none;opacity:.4}30%{transform:translateY(-8px);opacity:1}}', art, defs);
}

async function main(mode) {
  const messages = JSON.parse(await fs.readFile(file, 'utf8'));
  if (!mode || mode === 'update') {
    let next = messages;
    if (mode === 'update') {
      const event = JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
      next = update(messages, event, process.env.GITHUB_REPOSITORY_OWNER);
      const added = next.find((m) => m.issue === event.issue.number && !m.photo);
      if (added) added.photo = await loadPhoto(event.issue.user.id);
      await fs.writeFile(file, `${JSON.stringify(next, null, 2)}\n`);
    }
    for (const kind of ['wide', 'narrow']) await fs.writeFile(new URL(`assets/messages-${kind}.svg`, root), draw(next, kind === 'wide'));
    return;
  }
  const { action, issue } = JSON.parse(await fs.readFile(process.env.GITHUB_EVENT_PATH, 'utf8'));
  if (action !== 'labeled') return;
  const added = messages.some((m) => m.issue === issue.number);
  const send = async (path, method, data) => {
    const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/issues/${issue.number}${path}`, {
      method, body: JSON.stringify(data), headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, 'User-Agent': 'profile-readme-messages', Accept: 'application/vnd.github+json' },
    });
    if (!r.ok) throw new Error(`GitHub returned ${r.status}`);
  };
  await send('/comments', 'POST', { body: added
    ? `Thanks for the message! It's on [the wall](https://github.com/${process.env.GITHUB_REPOSITORY_OWNER}) and will show in a few minutes.`
    : "This message couldn't be shown. The wall can only draw Latin letters, numbers and punctuation. Please send it again without emoji or other scripts." });
  await send('', 'PATCH', { state: 'closed' });
}

if (process.argv[1]?.endsWith('messages.mjs')) await main(process.argv[2]);
