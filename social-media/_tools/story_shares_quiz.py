import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
def card(id, n, lines):
    ts = ''.join(f'<tspan x="540" dy="{0 if i==0 else 78}">{l}</tspan>' for i, l in enumerate(lines))
    y0 = 960 - (len(lines) - 1) * 39
    return (f'<g id="{id}" class="fb" style="opacity:0"><rect x="110" y="740" width="860" height="420" rx="36" fill="#fff" stroke="{NV}" stroke-width="6" filter="url(#sh)"/>'
            f'<rect x="400" y="710" width="280" height="64" rx="32" fill="{NV}"/><text x="540" y="754" text-anchor="middle" font-family="Archivo Black" font-size="30" fill="{GD}">STATEMENT #{n}</text>'
            f'<text x="540" y="{y0}" text-anchor="middle" font-family="Newsreader" font-style="italic" font-weight="600" font-size="64" fill="{NV}">{ts}</text></g>')
def stamp(id, label, col):
    return (f'<g id="{id}" class="fb" style="opacity:0"><g transform="rotate(-12 760 1120)"><rect x="590" y="1060" width="340" height="120" rx="18" fill="rgba(255,255,255,.92)" stroke="{col}" stroke-width="10"/>'
            f'<text x="760" y="1148" text-anchor="middle" font-family="Archivo Black" font-size="78" fill="{col}">{label}</text></g></g>')
cd = ''.join(f'<g id="n{k}" class="fb" style="opacity:0"><circle cx="560" cy="1330" r="85" fill="{GD}"/><text x="560" y="1362" text-anchor="middle" font-family="Archivo Black" font-size="96" fill="{NV}">{k}</text></g>' for k in (3, 2, 1))
scene = ('<defs><filter id="sh"><feDropShadow dx="0" dy="6" stdDeviation="8" flood-opacity=".15"/></filter></defs>' + FLOOR +
         card('c1', 1, ["“Shares are only", "for rich people.”"]) + card('c2', 2, ["“Share prices can go", "down as well as up.”"]) +
         card('c3', 3, ["“Every listed company", "pays dividends.”"]) +
         stamp('s1', 'MYTH', RD) + stamp('s2', 'FACT', GR) + stamp('s3', 'MYTH', RD) + book('bk', 500, 880, GSEBOOK, NV, w=420, h=554, img=GSEIMG) + cd + person('ama', 230, 1490, shirt=GD, sleeve='#F0C445', girl=True))
def count(): return ''.join(f"A('#n{k}',[{{opacity:0,transform:'scale(.4)'}},{{opacity:1,transform:'scale(1)'}},{{opacity:1,transform:'scale(1)'}},{{opacity:0,transform:'scale(1.3)'}}],t+{i}*d/3,d/3,true);" for i, k in enumerate((3, 2, 1))) + face('ama', 'wow', 'happy')
def slam(id): return f"A('#{id}',[{{opacity:0,transform:'scale(2.2)'}},{{opacity:1,transform:'scale(.95)'}},{{opacity:1,transform:'scale(1)'}}],t,0.35,true,'ease-in');"
beats = [
 dict(say="Shares edition! Myth or fact? Let's test what you know about the Ghana Stock Exchange.", text="~Myth~ or ^fact?^ / *Shares* *edition*", js=pop('ama', 230, 1490)),
 dict(say="Number one. Shares are only for rich people.", text="~#1~", js=show('c1', 0.2, 0.4, True, 'translateY(80px)')),
 dict(say="Three. Two. One.", text="*Three...* *two...* *one...*", js=count()),
 dict(say="Myth! How much you need depends on the share price and your broker. Many people start small.", text="~MYTH!~ / Many people / start *small.*", js=slam('s1') + face('ama', 'happy', 'wow') + arm('ama', 'R', 68, -75)),
 dict(say="Number two. Share prices can go down as well as up.", text="^#2^", js=hide('c1') + hide('s1') + arm('ama', 'R', -75, 68) + show('c2', 0.3, 0.4, True, 'translateY(80px)')),
 dict(say="Three. Two. One.", text="*Three...* *two...* *one...*", js=count()),
 dict(say="Fact! You can lose money, so learn first and don't put all your eggs in one basket.", text="^FACT!^ / Learn first. / *Spread* *it* *out.*", js=slam('s2') + face('ama', 'sad', 'wow')),
 dict(say="Number three. Every listed company pays dividends.", text="~#3~", js=hide('c2') + hide('s2') + face('ama', 'happy', 'sad') + show('c3', 0.3, 0.4, True, 'translateY(80px)')),
 dict(say="Three. Two. One.", text="*Three...* *two...* *one...*", js=count()),
 dict(say="Myth! Some companies pay dividends, others reinvest their profits to grow.", text="~MYTH!~ / Some *reinvest* / profits instead.", js=slam('s3') + arm('ama', 'L', 112, 170) + arm('ama', 'R', 68, 10)),
 dict(say="Want to know more? Our ebook, Understanding the Ghana Stock Exchange, explains it all. Comment your score below!", text="Comment your ^score!^ / Learn more in / our *ebook* 📘", js=hide('c3') + hide('s3') + show('bk', 0.3, 0.5, True, 'translateY(60px) rotate(-6deg)') + face('ama', 'happy', 'wow') + arm('ama', 'R', 10, -60) + arm('ama', 'L', 170, 112)),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_shares_quiz.json'), 'w'), ensure_ascii=False); print('ok')
