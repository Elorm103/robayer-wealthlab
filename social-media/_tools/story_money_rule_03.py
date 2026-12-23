import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
# Money Rule #3: wait 24 hours before you buy (wants, not needs). Phone sale ad on the right, Kofi on the left.
GY = 1500
phone = (f'<g id="phone" class="fb" style="opacity:0"><rect x="560" y="700" width="380" height="640" rx="44" fill="{NV}"/>'
         f'<rect x="585" y="745" width="330" height="550" rx="22" fill="#fff"/>'
         f'<rect x="585" y="745" width="330" height="90" rx="22" fill="{RD}"/>'
         f'<text x="750" y="805" text-anchor="middle" font-family="Archivo Black" font-size="40" fill="#fff">SALE 🔥</text>'
         f'<text x="750" y="960" text-anchor="middle" font-size="120">👟</text>'
         f'<text x="750" y="1060" text-anchor="middle" font-family="Archivo Black" font-size="44" fill="{NV}">GH₵450</text>'
         f'<text x="750" y="1110" text-anchor="middle" font-family="Oswald" font-size="32" fill="{RD}">Ends TONIGHT ⏰</text>'
         f'<g id="buy"><rect x="625" y="1160" width="250" height="80" rx="40" fill="{GR}"/>'
         f'<text x="750" y="1213" text-anchor="middle" font-family="Archivo Black" font-size="34" fill="#fff">BUY NOW</text></g></g>')
scene = (FLOOR + phone +
         chip('wait', 520, 1080, 440, 'WAIT 24 HOURS ⏳', GD, fill='#FFF7DF', tc=NV, fs=38) +
         chip('q1', 500, 1000, 470, 'Do I NEED it? 🤔', NV, fs=40) +
         chip('q2', 500, 1100, 470, 'Can I pay cash? 💵', NV, fs=40) +
         chip('q3', 500, 1200, 470, 'Still want it? ❤️', NV, fs=40) +
         chip('saved', 520, 1100, 440, 'GH₵450 SAVED 🫙', GR, fill='#E9F5EC', fs=40) +
         f'<g id="follow" class="fb" style="opacity:0"><rect x="120" y="700" width="840" height="300" rx="36" fill="#fff" stroke="{NV}" stroke-width="6"/>'
         f'<text x="540" y="800" text-anchor="middle" font-family="Archivo Black" font-size="72" fill="{NV}">FOLLOW</text>'
         f'<rect x="250" y="835" width="580" height="64" rx="32" fill="{GR}"/>'
         f'<text x="540" y="878" text-anchor="middle" font-family="Oswald" font-size="36" fill="#fff">@robayerwealthlab</text>'
         f'<text x="540" y="960" text-anchor="middle" font-family="Oswald" font-size="38" letter-spacing="3" fill="{RD}">FOR MORE MONEY RULES</text></g>' +
         person('kofi', 300, GY, hidden=False))
beats = [
 dict(say="Ever bought something, then regretted it the next day?", text="Bought it… / ^regretted^ it / the *next* *day*?", js=face('kofi', 'sad', 'happy', True) + arm('kofi', 'L', 112, 170, True) + arm('kofi', 'R', 68, 10, True)),
 dict(say="Kofi sees a sale on his phone. Sneakers, four hundred and fifty cedis. Ends tonight!", text="SALE 🔥 / GH₵450 / ends *tonight*!", js=show('phone', 0.2, 0.45, True, 'translateY(80px)') + face('kofi', 'wow', 'sad')),
 dict(say="His thumb is right on buy now.", text="Thumb on / *BUY* *NOW*… 👆", js=f"A('#buy',[{{transform:'scale(1)'}},{{transform:'scale(1.08)'}},{{transform:'scale(1)'}}],t+0.3,0.6,false);" + arm('kofi', 'R', 10, -70, False, 0.3)),
 dict(say="Money rule number three. Wait twenty four hours before you buy.", text="MONEY RULE *#3* / ^Wait^ ^24^ ^hours^ / before you buy", js=hide('phone') + show('wait', 0.3, 0.4, True, 'scale(.5)') + face('kofi', 'happy', 'wow') + arm('kofi', 'R', -70, 10, False, 0.2)),
 dict(say="Next day, ask three questions. Do I need it? Can I pay cash, without borrowing? Do I still want it?", text="Do I *need* it? / Pay ^cash^? / Still *want* it?", js=hide('wait') + ''.join(show(f'q{i}', 0.6 + i * 1.1, 0.35, True, 'translateX(80px)') for i in range(1, 4))),
 dict(say="Often, the urge is gone. Kofi keeps his four hundred and fifty cedis, and saves it.", text="Often the urge / is *gone*. / Cash ^saved^ 🫙", js=''.join(hide(f'q{i}') for i in range(1, 4)) + show('saved', 1.2, 0.4, True, 'scale(.5)') + face('kofi', 'wow', 'happy') + arm('kofi', 'L', 170, 112, False, 1.2)),
 dict(say="Follow for a new money rule every Sunday.", text="New *money* *rule* / every ^Sunday^ 👇", js=hide('saved') + show('follow', 0.2, 0.45, True, 'translateY(60px)')),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_money_rule_03.json'), 'w'), ensure_ascii=False); print('ok')
