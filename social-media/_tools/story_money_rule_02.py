import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
# Money Rule #2: never borrow to celebrate. December sign (left) to January sign (right).
GY = 1500  # floor (Kofi's feet)
def sign(x, label, col):
    return (f'<rect x="{x-22}" y="{GY-260}" width="44" height="260" rx="6" fill="#C89B62" stroke="#9C7443" stroke-width="4"/>'
            f'<rect x="{x-110}" y="{GY-300}" width="220" height="90" rx="14" fill="#fff" stroke="{col}" stroke-width="6"/>'
            f'<text x="{x}" y="{GY-241}" text-anchor="middle" font-family="Archivo Black" font-size="34" fill="{col}">{label}</text>')
scene = (FLOOR + sign(150, 'DEC 🎄', GR) + sign(935, 'JANUARY', RD) +
         chip('loan', 380, 860, 420, 'Quick loan app 📲', NV, fs=38) +
         chip('c1', 520, 860, 330, 'New clothes 👕', NV, fs=36) +
         chip('c2', 470, 960, 380, 'Rice & chicken 🍗', NV, fs=36) +
         chip('c3', 560, 1060, 260, 'Gifts 🎁', NV, fs=36) +
         f'<g id="bill" class="fb" style="opacity:0"><rect x="300" y="820" width="560" height="270" rx="22" fill="#fff" stroke="{RD}" stroke-width="7"/>'
         f'<text x="580" y="900" text-anchor="middle" font-family="Archivo Black" font-size="44" fill="{RD}">LOAN DUE ⚠️</text>'
         f'<text x="580" y="965" text-anchor="middle" font-family="Oswald" font-size="38" fill="{NV}">+ interest</text>'
         f'<text x="580" y="1030" text-anchor="middle" font-family="Oswald" font-size="38" fill="{NV}">+ rent + school fees</text></g>' +
         chip('pot', 330, 880, 460, 'CHRISTMAS POT 🫙', GR, fill='#E9F5EC', fs=40) +
         f'<g id="done" class="fb" style="opacity:0"><rect x="700" y="{GY-560}" width="250" height="70" rx="14" fill="{GR}"/>'
         f'<text x="825" y="{GY-513}" text-anchor="middle" font-family="Archivo Black" font-size="32" fill="#fff">NO DEBT ✅</text></g>'
         f'<g id="follow" class="fb" style="opacity:0"><rect x="120" y="700" width="840" height="300" rx="36" fill="#fff" stroke="{NV}" stroke-width="6"/>'
         f'<text x="540" y="800" text-anchor="middle" font-family="Archivo Black" font-size="72" fill="{NV}">FOLLOW</text>'
         f'<rect x="250" y="835" width="580" height="64" rx="32" fill="{GR}"/>'
         f'<text x="540" y="878" text-anchor="middle" font-family="Oswald" font-size="36" fill="#fff">@robayerwealthlab</text>'
         f'<text x="540" y="960" text-anchor="middle" font-family="Oswald" font-size="38" letter-spacing="3" fill="{RD}">FOR MORE MONEY RULES</text></g>' +
         person('kofi', 330, GY, hidden=False))
slump = f"A('#kofi',[{{transform:'{T(700, GY, 1)}'}},{{transform:'{T(700, GY+40, 1, ' rotate(-6deg)')}'}}],t+0.4,0.8,false,'ease-in');"
reset = f"A('#kofi',[{{transform:'{T(330, GY, 0)}'}},{{transform:'{T(330, GY, 1)}'}}],t+0.2,0.4,false);"
beats = [
 dict(say="Borrowing for Christmas feels sweet in December. But January is where it bites.", text="Borrow in *December*… / ~pay~ in ^January^", js=arm('kofi', 'L', 112, 170, True) + arm('kofi', 'R', 68, 10, True)),
 dict(say="Kofi takes a quick loan on his phone, just for the season.", text="A quick loan… / *just* for the / season", js=show('loan', 0.3, 0.4, True, 'translateY(40px)') + face('kofi', 'wow', 'happy', True)),
 dict(say="New clothes. Rice and chicken for everyone. Gifts.", text="New clothes. / Rice & chicken. / Gifts. 🎄", js=hide('loan') + ''.join(show(f'c{i}', 0.2 + i * 0.8, 0.35, True, 'translateX(80px)') for i in range(1, 4)) + face('kofi', 'happy', 'wow')),
 dict(say="Then January comes. The loan is due, plus interest. And rent. And school fees.", text="Then *January*… / the loan is / ~due~ ⚠️", js=''.join(hide(f'c{i}') for i in range(1, 4)) + move('kofi', 330, GY, 700, GY, 0.2, 1.8) + show('bill', 1.6, 0.4, True, 'scale(.5)') + face('kofi', 'sad', 'happy') + slump.replace('t+0.4', 't+2.0'), pause=0.3),
 dict(say="Money rule number two. Never borrow to celebrate.", text="MONEY RULE *#2* / Never ^borrow^ / to celebrate", js=hide('bill') + reset + face('kofi', 'happy', 'sad')),
 dict(say="Save small every month into a Christmas pot. Then enjoy what you saved, with no debt waiting in January.", text="Save *small* / every month. / Enjoy it ^debt-free^", js=show('pot', 0.3, 0.4, True, 'scale(.5)') + move('kofi', 330, GY, 700, GY, 1.4, 2.2) + hide('pot', 3.4) + show('done', 3.6, 0.35, True, 'scale(.5)') + arm('kofi', 'R', 10, -70, False, 3.6)),
 dict(say="Follow for more money rules.", text="More *money* / ^rules^ coming 👇", js=hide('done') + show('follow', 0.2, 0.45, True, 'translateY(60px)')),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_money_rule_02.json'), 'w'), ensure_ascii=False); print('ok')
