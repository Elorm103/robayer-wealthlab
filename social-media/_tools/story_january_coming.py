import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_common_phone import *
# 31 Dec: January bills arrive right after December spending. 3-step plan for the weekend. No amounts.
KX, GY, R = 280, 1500, 770
scene = (FLOOR +
  c('b1', R, 900, 'RENT 🏠', RD, fill='#FDECEA') + c('b2', R, 1010, 'SCHOOL FEES 🎒', RD, fill='#FDECEA') +
  c('b3', R, 1120, 'TRANSPORT 🚌', RD, fill='#FDECEA') + c('b4', R, 1230, 'FOOD 🍲', RD, fill='#FDECEA') +
  c('pd', R, 1360, 'Payday: weeks away 📅', NV, w=480, fill=GD, tc=NV, fs=38) +
  c('s1', R, 920, '1. List every bill ✍🏾', GR, w=500, fill='#E9F5EC', fs=40) +
  c('s2', R, 1040, '2. Must-pays FIRST', GR, w=500, fill='#E9F5EC', fs=40) +
  c('s3', R, 1160, '3. Pause the extras ⏸️', GR, w=500, fill='#E9F5EC', fs=40) +
  person('kofi', KX, GY, scale=1.3, hidden=False))
drop = lambda id, dt: show(id, dt, 0.35, True, 'translateY(-160px)')
beats = [
 dict(say="December is over. And January's bills are already on their way.", text="December is ^over.^ / January bills / are *coming.*",
      js=face('kofi', 'wow', first=True) + drop('b1', 0.6) + drop('b2', 1.4)),
 dict(say="Rent. School fees. Transport. Food. And payday is still weeks away.", text="Rent. Fees. Transport. / And payday is / *weeks* ^away.^",
      js=drop('b3', 0.8) + drop('b4', 1.6) + show('pd', 2.6) + face('kofi', 'sad', 'wow') + arm('kofi', 'L', 112, 160) + arm('kofi', 'R', 68, 20)),
 dict(say="Don't panic. Do three things this weekend. One. Write down every bill that's due in January, with the date.", text="*1.* Write down / ^every^ ^bill^ / and its *date.*",
      js=''.join(hide(i) for i in ['b1','b2','b3','b4','pd']) + show('s1', 0.6) + face('kofi', 'happy', 'sad') + arm('kofi', 'L', 160, 112) + arm('kofi', 'R', 20, -60)),
 dict(say="Two. Pay the must-pays first. Rent, fees, food, transport. Before anything else.", text="*2.* Pay the / ^must-pays^ / *first.*", js=show('s2', 0.4)),
 dict(say="Three. Pause the extras until payday. No new shoes, no outings, no new loans.", text="*3.* Pause the / ~extras~ / until *payday.*", js=show('s3', 0.4) + arm('kofi', 'R', -60, 68)),
 dict(say="January feels long when you don't plan. A plan makes it shorter.", text="No plan = a *long* January. / A ^plan^ makes it / ^shorter.^", js=face('kofi', 'wow', 'happy') + arm('kofi', 'L', 112, 250)),
 dict(say="Which January bill worries you the most? Tell me in the comments.", text="Which bill worries / *you* most? / Tell me below 👇", js=face('kofi', 'happy', 'wow') + arm('kofi', 'L', 250, 112)),
]
json.dump(dict(scene=scene, beats=beats, css=CSS), open(os.path.join(os.path.dirname(__file__), 'story_january_coming.json'), 'w'), ensure_ascii=False); print('ok')
