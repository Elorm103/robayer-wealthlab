import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
AX, KX, FY = 190, 600, 1480
def bar(id, x, col): return f'<rect id="{id}" class="bar" x="{x-90}" y="400" width="180" height="1080" rx="16" fill="{col}" style="transform-box:fill-box;transform-origin:50% 100%;transform:scaleY(0)"/>'
def grow(id, a, b, dur=1.2): return f"A('#{id}',[{{transform:'scaleY({a})'}},{{transform:'scaleY({b})'}}],t+0.2,{dur},{'true' if a==0 else 'false'},'cubic-bezier(.2,.8,.3,1)');"
scene = FLOOR + bar('ab', AX+170, '#F3D77A') + bar('kb', KX+170, '#CBD5E1') + \
  person('ama', AX, FY, shirt=GD, sleeve='#F0C445', girl=True) + person('kofi', KX, FY) + \
  chip('an', AX-110, 1520, 220, 'AMA', '#B8860B') + chip('kn', KX-110, 1520, 220, 'KOFI', GR) + \
  chip('ap', AX-150, 1040, 330, 'Put in GH₵12,000', '#B8860B', fs=30) + chip('kp', KX-150, 1040, 330, 'Put in GH₵30,000', GR, fs=30) + \
  chip('av', AX+55, 860, 230, 'GH₵247k', '#B8860B', fill=GD, tc=NV, fs=44) + chip('kv', KX+125, 1120, 230, 'GH₵133k', NV, fill='#fff', fs=44)
beats = [
 dict(say="Meet Ama and Kofi. Both are twenty five.", text="Meet ^Ama^ and ^Kofi.^ / Both are *25.*", js=pop('ama', AX, FY) + "t+=0.3;" + pop('kofi', KX, FY) + show('an') + show('kn')),
 dict(say="Ama starts saving one hundred cedis a month, right away.", text="^Ama^ saves / ~GH₵100~ a month, / *right* *away.*", js=grow('ab', 0, 0.06) + arm('ama', 'R', 68, -70, True)),
 dict(say="Kofi says, I'll start later. I'm still young.", text="^Kofi:^ *“I'll* *start* *later.* / I'm still ~young.”~", js=arm('kofi', 'L', 112, 160, True) + arm('kofi', 'R', 68, 20, True)),
 dict(say="After ten years, Ama stops. She has put in twelve thousand cedis.", text="After 10 years, / Ama ~stops.~ / She put in *GH₵12,000.*", js=arm('ama', 'R', -70, 68) + grow('ab', 0.06, 0.1) + show('ap', 0.6)),
 dict(say="Now Kofi starts, at thirty five. He saves the same amount, for twenty five years.", text="Now Kofi starts, at *35.* / Same amount, for / ~25~ ~years.~", js=arm('kofi', 'L', 160, 112) + arm('kofi', 'R', 20, 68) + grow('kb', 0, 0.12) + show('kp', 0.8)),
 dict(say="At sixty, who has more?", text="At *60,* / who has ~more?~", pause=0.4, js=face('ama', 'wow', first=True) + face('kofi', 'wow', first=True)),
 dict(say="Ama. About two hundred and forty seven thousand cedis.", text="^Ama:^ / ^GH₵247,000^", js=grow('ab', 0.1, 0.62, 1.6) + face('ama', 'happy', 'wow') + arm('ama', 'R', 68, -75) + arm('ama', 'L', 112, 250) + show('av', 1.4)),
 dict(say="Kofi. About one hundred and thirty three thousand.", text="^Kofi:^ / *GH₵133,000*", js=grow('kb', 0.12, 0.33, 1.4) + face('kofi', 'sad', 'wow') + show('kv', 1.2)),
 dict(say="Ama put in less money, but she started earlier. That's compound interest.", text="Ama put in ~less,~ / but started *earlier.* / That's ^compound^ ^interest.^"),
 dict(say="This is only an illustration, at ten percent a year. Real returns vary.", text="Illustration only, at 10% a year. / Real returns vary and are / not guaranteed."),
 dict(say="So, when will you start? Tell us in the comments.", text="So, when will / *you* *start?* / Tell us below.", js=face('kofi', 'happy', 'sad')),
]
json.dump(dict(viewbox='30 145 939 1670', scene=scene, beats=beats, css=".bar{opacity:.95}.handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}.chip text{font-family:'Archivo Black';font-weight:400;letter-spacing:0}"), open(os.path.join(os.path.dirname(__file__), 'story_ama_vs_kofi.json'), 'w'), ensure_ascii=False); print('ok')
