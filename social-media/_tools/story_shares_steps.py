import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
SX = [170, 403, 636, 869]
stones = ''.join(f'<g id="st{i+1}"><ellipse cx="{x}" cy="1512" rx="100" ry="26" fill="#D9CFBB"/><circle id="sd{i+1}" cx="{x}" cy="1600" r="34" fill="#fff" stroke="{NV}" stroke-width="5"/><text x="{x}" y="1615" text-anchor="middle" font-family="Archivo Black" font-size="40" fill="{NV}">{i+1}</text></g>' for i, x in enumerate(SX))
def card(id, n, title, sub, icon):
    ts = ''.join(f'<text x="540" y="{1040+i*54}" text-anchor="middle" font-family="Oswald" font-size="42" fill="{NV}">{l}</text>' for i, l in enumerate(sub))
    return (f'<g id="{id}" class="fb" style="opacity:0"><rect x="130" y="600" width="820" height="{530+54*(len(sub)-2)}" rx="36" fill="#fff" stroke="{NV}" stroke-width="6"/>'
            f'<circle cx="540" cy="600" r="56" fill="{GD}"/><text x="540" y="626" text-anchor="middle" font-family="Archivo Black" font-size="64" fill="{NV}">{n}</text>'
            f'<g transform="translate(540 790)">{icon}</g><text x="540" y="970" text-anchor="middle" font-family="Archivo Black" font-size="48" fill="{GR}">{title}</text>{ts}</g>')
ic_book = f'<rect x="-120" y="-90" width="110" height="150" rx="8" fill="{NV}"/><rect x="10" y="-90" width="110" height="150" rx="8" fill="{GR}"/><rect x="-12" y="-96" width="24" height="162" rx="6" fill="{GD}"/>'
ic_badge = f'<circle r="90" fill="{GR}"/><path d="M-40,0 l28,30 l56,-64" stroke="#fff" stroke-width="20" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
ic_card = f'<rect x="-140" y="-80" width="280" height="170" rx="18" fill="{NV}"/><circle cx="-70" cy="0" r="36" fill="{GD}"/><rect x="-14" y="-30" width="120" height="16" rx="8" fill="#fff"/><rect x="-14" y="6" width="90" height="16" rx="8" fill="#fff"/>'
ic_order = f'<rect x="-80" y="-100" width="160" height="200" rx="24" fill="{NV}"/><rect x="-62" y="-76" width="124" height="130" rx="8" fill="#fff"/><path d="M-40,30 L-10,0 L10,15 L45,-40" stroke="{GR}" stroke-width="12" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
scene = (FLOOR + stones +
         card('c1', 1, 'LEARN THE BASICS', ['Know what you are buying,', 'and the risks.'], ic_book) +
         card('c2', 2, 'PICK A LICENSED BROKER', ['Licensed by the SEC Ghana,', 'a member of the GSE.'], ic_badge) +
         card('c3', 3, 'OPEN YOUR ACCOUNT', ['Bring your Ghana Card.', 'Shares are held in your name.'], ic_card) +
         card('c4', 4, 'FUND IT, PLACE AN ORDER', ['Start with what you can afford.', 'Spread your money out.'], ic_order) +
         book('bk', 230, 700, GSEBOOK, NV, w=460, h=607, img=GSEIMG) + person('ama', SX[0], 1490, shirt=GD, sleeve='#F0C445', girl=True))
def go(i): return move('ama', SX[i-1], 1490, SX[i], 1490, 0, 1.0) + f"A('#sd{i+1}',[{{fill:'#fff'}},{{fill:'{GD}'}}],t+1.0,0.3,true);"
beats = [
 dict(say="Want to buy your first shares in Ghana? Here are four simple steps.", text="Buy your first / ^shares^ in Ghana: / *4* *steps*", js=pop('ama', SX[0], 1490) + f"A('#sd1',[{{fill:'#fff'}},{{fill:'{GD}'}}],t+0.6,0.3,true);"),
 dict(say="Step one. Learn the basics. Know what you're buying, and the risks.", text="Step ~1~", js=show('c1', 0.2, 0.4, True, 'translateY(80px)')),
 dict(say="Step two. Pick a stockbroker licensed by the S E C Ghana, who is a member of the Ghana Stock Exchange.", text="Step ~2~", js=hide('c1') + go(1) + show('c2', 0.5, 0.4, True, 'translateY(80px)')),
 dict(say="Step three. Open your account. Bring your Ghana Card. Your shares are held electronically, in your name.", text="Step ~3~", js=hide('c2') + go(2) + show('c3', 0.5, 0.4, True, 'translateY(80px)')),
 dict(say="Step four. Fund your account and place your order. Start with what you can afford, and spread your money out.", text="Step ~4~", js=hide('c3') + go(3) + show('c4', 0.5, 0.4, True, 'translateY(80px)') + face('ama', 'wow', 'happy', True)),
 dict(say="Want the full guide? Get our ebook, Understanding the Ghana Stock Exchange. Link in our bio.", text="Want the full guide? / Get our ^ebook^ 📘", js=hide('c4') + show('bk', 0.3, 0.5, True, 'translateY(60px) rotate(-6deg)') + face('ama', 'happy', 'wow') + arm('ama', 'L', 112, 200, True)),
 dict(say="Save this for later, and share it with a friend who wants to start.", text="*Save* this. / ^Share^ it with a friend / who wants to start.", js=arm('ama', 'R', 68, -60, True)),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_shares_steps.json'), 'w'), ensure_ascii=False); print('ok')
