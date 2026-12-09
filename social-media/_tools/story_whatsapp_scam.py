import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
PX, PY, PW, PH = 150, 820, 780, 1000   # phone frame
def bubble(id, y, lines, out=False):
    w = max(len(l) for l in lines) * 18 + 60; h = len(lines) * 40 + 30
    x = PX + PW - 40 - w if out else PX + 40
    fill = '#DCF8C6' if out else '#FFFFFF'
    ts = ''.join(f'<tspan x="{x+30}" dy="{0 if i==0 else 40}">{l}</tspan>' for i, l in enumerate(lines))
    return f'<g id="{id}" class="fb" style="opacity:0"><rect x="{x}" y="{y}" width="{w}" height="{h}" rx="22" fill="{fill}" filter="url(#sh)"/><text x="{x+30}" y="{y+49}" font-family="Work Sans, sans-serif" font-size="32" fill="#111">{ts}</text></g>', y + h
def flag(id, x, y, label, rot=-4):
    w = len(label) * 18 + 76
    return f'<g id="{id}" class="fb" style="opacity:0"><g transform="rotate({rot} {x} {y})"><rect x="{x}" y="{y}" width="{w}" height="54" rx="12" fill="{RD}"/><text x="{x+16}" y="{y+39}" font-size="28">🚩</text><text x="{x+58}" y="{y+38}" font-family="Archivo Black" font-size="24" fill="#fff">{label}</text></g></g>'
y = PY + 138; parts = []; flags = []
msgs = [('m1', ["Charley! I found an investment", "that DOUBLES your money", "in 30 days 🔥🔥"], False),
        ('m2', ["It's 100% guaranteed.", "No risk at all 💯"], False),
        ('m3', ["Send GH₵1,000 by MoMo today.", "Only 3 slots left! ⏳"], False),
        ('m4', ["Bring 2 friends and", "you earn a bonus 💰"], False),
        ('m5', ["Is the company licensed", "by the SEC Ghana?"], True),
        ('m6', ["Ah, you don't trust me? 😒"], False)]
ys = {}
for id, lines, out in msgs:
    g, y2 = bubble(id, y, lines, out); parts.append(g); ys[id] = (y, y2); y = y2 + (38 if id in ('m1','m2','m3','m4') else 18)
labels = {'m1': 'TOO GOOD TO BE TRUE', 'm2': 'NO RISK? NOT REAL', 'm3': 'PRESSURE TO RUSH', 'm4': 'RECRUIT = PYRAMID'}
for i, (k, lab) in enumerate(labels.items()):
    flags.append(flag('f' + k[1], PX + PW - 30 - (len(lab) * 18 + 76), ys[k][1] - 22, lab, rot=(-3 if i % 2 == 0 else 2)))
phone = f'''<defs><filter id="sh"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-opacity=".18"/></filter></defs>
<g id="phone" class="fb" style="opacity:0"><rect x="{PX-18}" y="{PY-18}" width="{PW+36}" height="{PH+36}" rx="70" fill="#1B1B1B"/>
<rect x="{PX}" y="{PY}" width="{PW}" height="{PH}" rx="54" fill="#ECE5DD"/>
<path d="M{PX},{PY+54} a54,54 0 0 1 54,-54 h{PW-108} a54,54 0 0 1 54,54 v66 h-{PW} z" fill="{NV}"/>
<circle cx="{PX+80}" cy="{PY+64}" r="34" fill="#8C6A4F"/><text x="{PX+80}" y="{PY+78}" text-anchor="middle" font-family="Archivo Black" font-size="34" fill="#fff">Y</text>
<text x="{PX+132}" y="{PY+60}" font-family="Work Sans" font-weight="600" font-size="36" fill="#fff">Yaw (old school friend)</text>
<text x="{PX+132}" y="{PY+98}" font-family="Work Sans" font-size="26" fill="#C9D3E3">online</text></g>'''
scene = phone + ''.join(parts) + ''.join(flags)
def msg(id, dt=0): return show(id, dt, 0.3, True, 'translateY(30px)')
beats = [
 dict(say="Your old school friend sends you this message.", text="Your friend / sends you *this...*", js=show('phone', 0, 0.4, True, 'translateY(200px)') + msg('m1', 1.0)),
 dict(say="Red flag number one. Doubling your money in thirty days. Real investments don't work like that.", text="🚩 ~Red~ ~flag~ ~#1~ / *Too* *good* / to be true.", js=show('f1', 0.3)),
 dict(say="Guaranteed, with no risk at all? Every real investment carries some risk.", text="🚩 ~#2~ / *“Guaranteed,* *no* *risk”* / doesn't exist.", js=msg('m2') + show('f2', 1.2)),
 dict(say="Send money today, only three slots left. That's pressure, so you don't have time to think.", text="🚩 ~#3~ / ~Pressure~ to rush / so you *don't* *think.*", js=msg('m3') + show('f3', 1.2)),
 dict(say="Bring friends to earn a bonus. That's how pyramid schemes keep going.", text="🚩 ~#4~ / Recruit friends? / That's a *pyramid.*", js=msg('m4') + show('f4', 1.2)),
 dict(say="So before you send a single cedi, ask one question.", text="Before you send / a single ^cedi,^ / ask *one* *question:*", js=msg('m5', 0.8)),
 dict(say="Is the company licensed by the SEC Ghana? If they get angry when you ask, walk away.", text="Is it ^licensed^ by / *SEC* *Ghana?* / If they get angry, / ~walk~ ~away.~", js=msg('m6', 1.6)),
 dict(say="Tag a friend who needs to see this.", text="Tag a friend who / *needs* *this.* 👇"),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}.tb{top:290px}.w{font-size:70px}.it{font-size:104px}.red{font-size:108px}.gold{font-size:100px}"), open(os.path.join(os.path.dirname(__file__), 'story_whatsapp_scam.json'), 'w'), ensure_ascii=False); print('ok')
