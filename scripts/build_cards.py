#!/usr/bin/env python3
"""Builds the animated README cards in assets/. Restyle everything via THEME."""
from pathlib import Path

THEME = dict(bg="#0B1220", panel="#131D30", line="#2A3A57", text="#EAF2FB",
             muted="#9DB0CB", accent="#6AD3F3", warm="#FFB454", ok="#5EE0A0")
SANS = "font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif"
MONO = "font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"
OUT = Path(__file__).resolve().parent.parent / "assets"


def card(name, w, h, label, css, body):
    root = ";".join(f"--{k}:{v}" for k, v in THEME.items())
    OUT.mkdir(exist_ok=True)
    (OUT / f"{name}.svg").write_text(f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" aria-label="{label}">
<style>
svg{{{root}}} text{{{SANS};fill:var(--text)}} .m{{{MONO}}} .mu{{fill:var(--muted)}} .ac{{fill:var(--accent)}} .wa{{fill:var(--warm)}} .ok{{fill:var(--ok)}}
.p{{fill:var(--panel);stroke:var(--line);stroke-width:1.5}}
{css}
@media (prefers-reduced-motion:reduce){{*{{animation:none!important}} .packet{{display:none}}}}
</style>
<rect width="{w}" height="{h}" rx="20" style="fill:var(--bg)"/>
{body}
</svg>
''', encoding="utf-8")


def hero():
    # A phone that "hot reloads" between the three kinds of app in the README.
    shop = "".join(f'<rect class="p" x="{x}" y="{y}" width="82" height="86" rx="10"/><rect x="{x+10}" y="{y+10}" width="62" height="40" rx="6" style="fill:var(--{c})"/><rect x="{x+10}" y="{y+62}" width="42" height="7" rx="3.5" class="mu"/>'
                   for x, y, c in [(674, 104, "accent"), (766, 104, "warm"), (674, 200, "ok"), (766, 200, "accent")])
    call = '<circle cx="761" cy="150" r="38" class="ac"/><text x="761" y="161" text-anchor="middle" font-size="30" font-weight="700" style="fill:var(--bg)">A</text><text x="761" y="222" text-anchor="middle" font-size="19" font-weight="600">On call</text><circle cx="761" cy="266" r="20" class="ok"/>'
    orders = "".join(f'<rect class="p" x="674" y="{104+i*48}" width="174" height="38" rx="9"/><circle cx="695" cy="{123+i*48}" r="8" style="fill:var(--{c})"/><rect x="714" y="{119+i*48}" width="{n}" height="8" rx="4" class="mu"/>'
                     for i, (c, n) in enumerate([("ok", 104), ("warm", 78), ("ok", 116), ("accent", 90)]))
    css = '''.s{opacity:0;animation:s 12s infinite} .s2{animation-delay:4s} .s3{animation-delay:8s}
@keyframes s{0%{opacity:0;transform:translateY(8px)}3%,31%{opacity:1;transform:none}34%,100%{opacity:0}}
.r{transform-origin:left;transform-box:fill-box;animation:r 4s linear infinite} @keyframes r{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@media (prefers-reduced-motion:reduce){.s1{opacity:1}}'''
    body = f'''<text x="52" y="126" font-size="56" font-weight="750" letter-spacing="-1.5">Mohammed Azhar</text>
<text x="54" y="172" font-size="27" class="ac" font-weight="600">Flutter developer</text>
<text x="54" y="222" font-size="22" class="mu">I build scalable apps, SaaS platforms</text>
<text x="54" y="252" font-size="22" class="mu">and calling systems people rely on.</text>
<text x="54" y="310" font-size="19" class="m"><tspan class="wa">$</tspan><tspan class="mu"> flutter run</tspan></text>
<rect class="p" x="652" y="30" width="218" height="300" rx="30"/>
<rect x="731" y="44" width="60" height="9" rx="4.5" style="fill:var(--line)"/>
<rect x="674" y="74" width="174" height="5" rx="2.5" style="fill:var(--line)"/><rect class="r ac" x="674" y="74" width="174" height="5" rx="2.5"/>
<g class="s s1">{shop}</g><g class="s s2">{call}</g><g class="s s3">{orders}</g>'''
    card("hero", 900, 360, "Mohammed Azhar, Flutter developer building scalable apps, SaaS platforms and calling systems", css, body)


def system():
    # Request packets travelling through the stack he lists.
    def node(x, y, w, t, sub):
        return f'<rect class="p" x="{x}" y="{y}" width="{w}" height="78" rx="14"/><text x="{x+w/2}" y="{y+34}" text-anchor="middle" font-size="21" font-weight="650">{t}</text><text x="{x+w/2}" y="{y+59}" text-anchor="middle" font-size="17" class="mu">{sub}</text>'
    paths = ["M240 129H350", "M240 249H350", "M550 189H610V89H660", "M550 189H660", "M550 189H610V289H660"]
    # The two inbound lines end on the tall API block, which spans both rows.
    lines = "".join(f'<path d="{p}" fill="none" style="stroke:var(--line)" stroke-width="2.5"/>' for p in paths)
    dots = "".join(f'<circle class="packet" r="6" style="fill:var(--{c})"><animateMotion dur="{d}s" begin="{b}s" repeatCount="indefinite" path="{p}"/></circle>'
                   for p, c, d, b in zip(paths, ["accent", "warm", "accent", "ok", "warm"], [1.8, 2.2, 2.4, 2, 2.6], [0, .5, .3, .9, 1.2]))
    body = f'''{lines}{dots}
{node(40, 90, 200, "Flutter app", "Dart, one codebase")}{node(40, 210, 200, "Dashboards", "admin and client")}
<rect class="p" x="350" y="80" width="200" height="218" rx="14" style="stroke:var(--accent)"/>
<text x="450" y="172" text-anchor="middle" font-size="24" font-weight="700">REST API</text><text x="450" y="203" text-anchor="middle" font-size="18" class="mu">Django, Firebase</text><text x="450" y="229" text-anchor="middle" font-size="18" class="mu">tenant-aware</text>
{node(660, 50, 200, "Store data", "Postgres, MongoDB")}{node(660, 150, 200, "Shopify", "orders, products")}{node(660, 250, 200, "VoIP calls", "logs, recordings")}'''
    card("system", 900, 378, "Diagram: Flutter app and dashboards talk to a tenant-aware REST API, which connects to store data, Shopify and VoIP calls", "", body)


def call():
    # The contact link, drawn as an incoming call.
    bars = "".join(f'<rect class="b ac" x="{400+i*13}" y="{85-h/2}" width="6" height="{h}" rx="3" style="animation-delay:-{(i*37%100)/80:.2f}s"/>'
                   for i, h in enumerate([18, 34, 52, 28, 60, 40, 22, 48, 64, 36, 20, 44, 56, 30, 16]))
    css = '''.b{transform-box:fill-box;transform-origin:center;animation:b 1.2s ease-in-out infinite alternate} @keyframes b{from{transform:scaleY(.25)}to{transform:scaleY(1)}}
.ring{fill:none;stroke:var(--ok);stroke-width:2;transform-box:fill-box;transform-origin:center;animation:g 2s ease-out infinite} @keyframes g{from{transform:scale(1);opacity:.8}to{transform:scale(1.18);opacity:0}}'''
    body = f'''<text x="48" y="78" font-size="28" font-weight="700">Got a system to build?</text><text x="48" y="112" font-size="20" class="mu">Pick up and email me</text>
{bars}<rect class="ring" x="668" y="53" width="184" height="64" rx="32"/><rect class="ok" x="668" y="53" width="184" height="64" rx="32"/>
<text x="760" y="93" text-anchor="middle" font-size="22" font-weight="700" style="fill:var(--bg)">Answer</text>'''
    card("call", 900, 170, "Got a system to build? Email me", css, body)


if __name__ == "__main__":
    hero(); system(); call()
