"""Weekly "GSE this week" story Reel. Usage: gse_week.py <data.json> <spec_out.json>
data.json (from the user's market summary screenshot; never invent numbers):
{"week": "14-18 Dec 2026",
 "index": {"name": "GSE-CI", "close": "6,123.45", "chg": "+1.2%", "say": "up one point two percent"},
 "gainers": [["MTNGH", "+3.1%", "M T N Ghana, up three point one percent"], ...],   # up to 3
 "losers":  [["GCB", "-2.0%", "G C B, down two percent"], ...],                      # up to 3
 "source": "GSE market report"}"""
import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
D = json.load(open(sys.argv[1]))
def row(id, y, tick, chg, col):
    return (f'<g id="{id}" class="fb" style="opacity:0"><rect x="150" y="{y}" width="780" height="110" rx="18" fill="#fff" stroke="{col}" stroke-width="6"/>'
            f'<text x="200" y="{y+72}" font-family="Archivo Black" font-size="52" fill="{NV}">{tick}</text>'
            f'<text x="880" y="{y+72}" text-anchor="end" font-family="Archivo Black" font-size="52" fill="{col}">{"▲" if col == GR else "▼"} {chg}</text></g>')
up = D['index']['chg'].startswith('+')
board = (f'<g id="idx" class="fb" style="opacity:0"><rect x="150" y="700" width="780" height="330" rx="28" fill="{NV}"/>'
         f'<text x="540" y="790" text-anchor="middle" font-family="Oswald" font-size="44" letter-spacing="4" fill="{GD}">{D["index"]["name"]} · {D["week"]}</text>'
         f'<text x="540" y="900" text-anchor="middle" font-family="Archivo Black" font-size="96" fill="#fff">{D["index"]["close"]}</text>'
         f'<text x="540" y="990" text-anchor="middle" font-family="Archivo Black" font-size="60" fill="{"#4CC26A" if up else "#F06A5F"}">{"▲" if up else "▼"} {D["index"]["chg"]}</text></g>')
G_ = ''.join(row(f'g{i}', 700 + i * 140, t, c, GR) for i, (t, c, _) in enumerate(D['gainers']))
L_ = ''.join(row(f'l{i}', 700 + i * 140, t, c, RD) for i, (t, c, _) in enumerate(D['losers']))
note = f'<g id="note" class="fb" style="opacity:0"><text x="540" y="1150" text-anchor="middle" font-family="Oswald" font-size="30" fill="#6B6B6B">Source: {D["source"]} · Not a recommendation to buy or sell</text></g>'
scene = FLOOR + board + G_ + L_ + note + book('gse', 340, 680, ['B'], NV, w=400, h=560, img=GSEIMG)
gs = ', '.join(s for _, _, s in D['gainers']); ls = ', '.join(s for _, _, s in D['losers'])
beats = [
 dict(say="Here's what happened on the Ghana Stock Exchange this week.", text="The *GSE* / this ^week^ 📈", js=show('idx', 0.2, 0.45, True, 'translateY(60px)') + show('note', 0.6)),
 dict(say=f"The composite index closed the week {D['index']['say']}.", text=f"Index {'^up^' if up else '~down~'} / {D['index']['chg']}", js=''),
 dict(say=f"Top gainers: {gs}.", text="Top *gainers* ▲", js=hide('idx') + ''.join(show(f'g{i}', 0.4 + i * 0.5) for i in range(len(D['gainers'])))),
 dict(say=f"And the biggest fallers: {ls}.", text="Biggest *fallers* ▼", js=''.join(hide(f'g{i}') for i in range(len(D['gainers']))) + ''.join(show(f'l{i}', 0.4 + i * 0.5) for i in range(len(D['losers'])))),
 dict(say="Prices go up and down every week. Before you buy any share, understand what you're buying.", text="Prices *move.* / ^Understand^ / before you buy", js=''.join(hide(f'l{i}') for i in range(len(D['losers'])))),
 dict(say="Learn how the market really works with our beginner's guide, Understanding the Ghana Stock Exchange. Link in bio.", text="Get the / *beginner's* ^guide^ 📘", js=hide('note') + show('gse', 0.3, 0.5, True, 'translateY(60px) scale(.9)')),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(sys.argv[2], 'w'), ensure_ascii=False); print('ok')
