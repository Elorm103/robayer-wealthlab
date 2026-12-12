import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
# Money Rule #1: the salary tightrope. Payday post (left) to month-end post (right).
RY = 1300  # rope height (Kofi's feet)
def post(x, label, col):
    return (f'<rect x="{x-28}" y="{RY-10}" width="56" height="240" rx="6" fill="#C89B62" stroke="#9C7443" stroke-width="4"/>'
            f'<rect x="{x-100}" y="{RY+50}" width="200" height="66" rx="12" fill="#fff" stroke="{col}" stroke-width="5"/>'
            f'<text x="{x}" y="{RY+94}" text-anchor="middle" font-family="Archivo Black" font-size="28" fill="{col}">{label}</text>')
rope = f'<path d="M200,{RY} Q540,{RY+46} 880,{RY}" fill="none" stroke="#1E2A3F" stroke-width="7"/>'
scene = (FLOOR + post(200, 'PAYDAY', GR) + post(880, 'MONTH-END', NV) + rope +
         chip('c1', 520, 860, 300, 'New phone 📱', RD, fs=36) +
         chip('c2', 600, 960, 330, 'Chop bar 🍗🍺', RD, fs=36) +
         chip('c3', 560, 1060, 360, '“Borrow me small”', RD, fs=36) +
         chip('save', 380, 860, 380, 'SAVE FIRST 💰', GR, fill='#E9F5EC', fs=40) +
         f'<g id="done" class="fb" style="opacity:0"><rect x="700" y="{RY-480}" width="240" height="70" rx="14" fill="{GR}"/>'
         f'<text x="820" y="{RY-433}" text-anchor="middle" font-family="Archivo Black" font-size="32" fill="#fff">MADE IT ✅</text></g>'
         f'<g id="follow" class="fb" style="opacity:0"><rect x="120" y="700" width="840" height="300" rx="36" fill="#fff" stroke="{NV}" stroke-width="6"/>'
         f'<text x="540" y="800" text-anchor="middle" font-family="Archivo Black" font-size="72" fill="{NV}">FOLLOW</text>'
         f'<rect x="250" y="835" width="580" height="64" rx="32" fill="{GR}"/>'
         f'<text x="540" y="878" text-anchor="middle" font-family="Oswald" font-size="36" fill="#fff">@robayerwealthlab</text>'
         f'<text x="540" y="960" text-anchor="middle" font-family="Oswald" font-size="38" letter-spacing="3" fill="{RD}">FOR MORE MONEY RULES</text></g>' +
         person('kofi', 260, RY, hidden=False))
fall = f"A('#kofi',[{{transform:'{T(520, RY+20, 1)}'}},{{transform:'{T(550, RY+150, 1, ' rotate(40deg)')}'}},{{transform:'{T(590, 1590, 1, ' rotate(85deg)')}'}}],t+0.3,0.9,false,'ease-in');"
wobble = f"A('#kofi',[{{transform:'{T(520, RY+20, 1)}'}},{{transform:'{T(520, RY+20, 1, ' rotate(-9deg)')}'}},{{transform:'{T(520, RY+20, 1, ' rotate(9deg)')}'}},{{transform:'{T(520, RY+20, 1)}'}}],t+0.4,1.2,false,'ease-in-out');"
reset = f"A('#kofi',[{{transform:'{T(260, RY, 0)}'}},{{transform:'{T(260, RY, 1)}'}}],t+0.2,0.4,false);"
beats = [
 dict(say="The fastest way to lose your salary in Ghana? Spend first, and save whatever is left.", text="The *fastest* way to / ~lose~ your / ^salary^", js=arm('kofi', 'L', 112, 170, True) + arm('kofi', 'R', 68, 10, True)),
 dict(say="Payday comes, and the long walk to month end begins.", text="Payday. / The walk to / *month-end* begins.", js=move('kofi', 260, RY, 520, RY + 20, 0.2, 2.2)),
 dict(say="A new phone. The chop bar every weekend. Friends saying, borrow me small.", text="New phone. Chop bar. / “Borrow me small.”", js=''.join(show(f'c{i}', 0.2 + i * 0.9, 0.35, True, 'translateX(80px)') for i in range(1, 4)) + wobble + face('kofi', 'wow', 'happy', True)),
 dict(say="By the twentieth, he falls. Nothing left.", text="By the *20th*… / ~nothing~ ~left.~", js=fall + face('kofi', 'sad', 'wow') + ''.join(hide(f'c{i}', 0.9) for i in range(1, 4)), pause=0.3),
 dict(say="Money rule number one. Pay yourself first. Move your savings the same day your salary lands.", text="MONEY RULE *#1* / Pay ^yourself^ / first", js=reset + face('kofi', 'happy', 'sad') + show('save', 0.8, 0.4, True, 'scale(.5)')),
 dict(say="Then spend what's left. That's how you make it to month end.", text="Then spend / what's *left.*", js=move('kofi', 260, RY, 820, RY, 0.2, 2.6) + hide('save', 1.0) + show('done', 2.8, 0.35, True, 'scale(.5)') + arm('kofi', 'R', 10, -70, False, 2.8)),
 dict(say="Follow for more money rules.", text="More *money* / ^rules^ coming 👇", js=hide('done') + show('follow', 0.2, 0.45, True, 'translateY(60px)')),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_money_rule_01.json'), 'w'), ensure_ascii=False); print('ok')
