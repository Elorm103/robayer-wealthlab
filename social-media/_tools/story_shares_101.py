import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
# Company "Sunrise Foods Ltd" (fictional) as a 10x6 grid of shares
GX, GY, C = 300, 780, 64
cells = ''.join(f'<rect id="g{r*10+c}" x="{GX+c*C}" y="{GY+r*C}" width="{C-6}" height="{C-6}" rx="8" fill="#F3D77A"/>' for r in range(6) for c in range(10))
grid = (f'<g id="co" class="fb" style="opacity:0"><rect x="{GX-24}" y="{GY-96}" width="{10*C+42}" height="{6*C+120}" rx="26" fill="#fff" stroke="{NV}" stroke-width="6"/>'
        f'<text x="{GX+5*C-3}" y="{GY-36}" text-anchor="middle" font-family="Archivo Black" font-size="40" fill="{NV}">LISTED ON THE GSE</text>{cells}</g>')
mine = [0, 1, 10, 11]
coin = f'<g id="coin" style="opacity:0"><circle cx="0" cy="0" r="44" fill="{GD}" stroke="#B8860B" stroke-width="6"/><text x="0" y="16" text-anchor="middle" font-family="Archivo Black" font-size="44" fill="{NV}">₵</text></g>'
def arrow(id, d, col, a, b):
    return (f'<g id="{id}" class="fb" style="opacity:0"><path d="{d}" stroke="{col}" stroke-width="26" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
            f'<rect x="340" y="760" width="680" height="160" rx="28" fill="#fff" stroke="{col}" stroke-width="6"/>'
            f'<text x="680" y="815" text-anchor="middle" font-family="Oswald" font-size="34" fill="{NV}">1 share (illustration)</text>'
            f'<text x="680" y="880" text-anchor="middle" font-family="Archivo Black" font-size="56" fill="{col}">{a} → {b}</text></g>')
up = arrow('up', 'M480,1420 L840,1000 M840,1000 l-110,10 M840,1000 l-10,110', GR, 'GH₵1.00', 'GH₵1.40')
dn = arrow('dn', 'M480,1000 L840,1420 M840,1420 l-110,-10 M840,1420 l-10,-110', RD, 'GH₵1.00', 'GH₵0.70')
scene = (FLOOR + grid + up + dn + (f'<g id="gse" class="fb" style="opacity:0"><rect x="370" y="820" width="640" height="560" rx="30" fill="{NV}"/>'
   f'<path d="M430,1000 L690,880 L950,1000 Z" fill="{GD}"/>' + ''.join(f'<rect x="{460+i*100}" y="1020" width="40" height="190" fill="#fff"/>' for i in range(5)) +
   f'<rect x="420" y="1215" width="540" height="20" fill="{GD}"/><text x="690" y="1300" text-anchor="middle" font-family="Archivo Black" font-size="36" fill="#fff">GHANA STOCK EXCHANGE</text>'
   f'<text x="690" y="1350" text-anchor="middle" font-family="Oswald" font-size="34" fill="{GD}">via a licensed broker</text></g>') + coin +
         book('bk', 500, 880, GSEBOOK, NV, w=420, h=554, img=GSEIMG) + person('kofi', 190, 1490))
hl = ''.join(f"A('#g{i}',[{{fill:'#F3D77A'}},{{fill:'{GR}'}}],t+{0.3+k*0.15},0.3,true);" for k, i in enumerate(mine))
beats = [
 dict(say="Did you know you can own a piece of Ghanaian companies, like M T N Ghana? Here is how shares work.", text="Own a piece of / companies like / ^MTN^ ^Ghana^", js=pop('kofi', 190, 1490)),
 dict(say="Picture a company listed on the Ghana Stock Exchange. Its ownership is cut into many small pieces. Each piece is a share.", text="A company is cut into / small pieces called / ~shares.~", js=show('co', 0.2, 0.5, True, 'scale(.6)') + arm('kofi', 'R', 68, -40, True, 0.6)),
 dict(say="When you buy shares, you own a piece of that company.", text="Buy shares, / own a *piece* *of* *it.*", js=hl + arm('kofi', 'R', -40, 68) + face('kofi', 'wow', 'happy', True)),
 dict(say="If the company makes a profit, it may share some with its owners. That is called a dividend.", text="Profit shared with / owners = ^dividend^", js=f"A('#coin',[{{opacity:0,transform:'translate(620px,900px)'}},{{opacity:1,transform:'translate(620px,900px)'}},{{opacity:1,transform:'translate(250px,1240px)'}},{{opacity:0,transform:'translate(220px,1290px)'}}],t+0.4,2.2,true);" + face('kofi', 'happy', 'wow') + arm('kofi', 'L', 112, 200, True, 1.8)),
 dict(say="And if the company grows, your shares can become worth more.", text="Company grows, / shares can be / worth *more.*", js=hide('co') + show('up', 0.3) + arm('kofi', 'L', 200, 112)),
 dict(say="But prices can also fall, and not every company pays dividends. That's why you learn before you invest.", text="Prices can ~fall~ too. / *Learn* before / you invest.", js=hide('up') + show('dn', 0.3) + face('kofi', 'sad', 'happy')),
 dict(say="In Ghana, you buy shares on the Ghana Stock Exchange, through a licensed broker.", text="Buy on the ^GSE^ / through a *licensed* / *broker.*", js=hide('dn') + show('gse', 0.3) + face('kofi', 'happy', 'sad')),
 dict(say="There is a lot more to know before you buy your first share. Get the full beginner's guide, Understanding the Ghana Stock Exchange. Link in our bio.", text="Know *more* before / you buy. Get the / ^beginner's^ ^guide^ 📘", js=hide('gse') + show('bk', 0.3, 0.5, True, 'translateY(60px) rotate(-6deg)') + arm('kofi', 'R', 68, -50)),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_shares_101.json'), 'w'), ensure_ascii=False); print('ok')
