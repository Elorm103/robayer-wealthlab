import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_common_phone import *
# 2 Jan: after the holidays, check the MoMo balance, take out must-pays, find a daily number. Example figures.
KX, GY, R = 280, 1500, 770
scene = (FLOOR + phone('ph', 'MoMo balance', [], col=GR, big='GH₵640') +
  c('pd', R, 1530, 'Payday in 24 days 📅', NV, w=460, fill=GD, tc=NV, fs=38) +
  c('t', R, 900, 'Transport GH₵300', RD) + c('f', R, 1010, 'Food GH₵250', RD) + c('d', R, 1120, 'Data GH₵50', RD) +
  c('l', R, 1260, 'Left: GH₵40 😬', RD, fill='#FDECEA', fs=46) +
  c('dn', R, 1060, 'GH₵26 a day', GR, w=480, fill=GD, tc=NV, fs=58) +
  c('dn2', R, 1180, 'for EVERYTHING', GR, w=480, fs=38) +
  person('kofi', KX, GY, scale=1.3, hidden=False))
beats = [
 dict(say="The holidays are over. Open your MoMo, and check what's really left.", text="Holidays ^over.^ / Check what's / *really* *left.*",
      js=show('ph', 0, 0.3, True, 'translateY(60px)') + face('kofi', 'wow', first=True) + arm('kofi', 'R', 68, -60, True)),
 dict(say="Kofi has six hundred and forty cedis. Payday is twenty four days away.", text="Kofi: ^GH₵640^ / Payday in *24* *days.*", js=show('pd', 0.8)),
 dict(say="First, the must-pays. Transport, three hundred. Food, two hundred and fifty. Data, fifty.", text="Must-pays *first:* / transport, food, / ^data.^",
      js=hide('ph') + hide('pd') + show('t', 0.6) + show('f', 1.8) + show('d', 3.0) + arm('kofi', 'R', -60, 68)),
 dict(say="That's six hundred. Only forty cedis left for everything else.", text="That's *GH₵600.* / Only ~GH₵40~ / left over.", js=show('l', 0.5) + face('kofi', 'sad', 'wow')),
 dict(say="So Kofi finds his daily number. Six hundred and forty, divided by twenty four days, is about twenty six cedis a day, for everything.", text="GH₵640 ÷ 24 days / = about *GH₵26* / a ^day.^",
      js=''.join(hide(i) for i in ['t','f','d','l']) + show('dn', 1.2, 0.4, True, 'scale(.5)') + show('dn2', 1.8) + face('kofi', 'happy', 'sad')),
 dict(say="When you know your daily number, you stop guessing, and you stop panicking.", text="Know your ^daily^ ^number.^ / Stop *guessing.*", js=arm('kofi', 'L', 112, 250)),
 dict(say="What's your daily number until payday? Do the maths, and tell me below.", text="What's *your* / daily number? / Tell me below 👇", js=arm('kofi', 'L', 250, 112)),
]
json.dump(dict(scene=scene, beats=beats, css=CSS), open(os.path.join(os.path.dirname(__file__), 'story_count_whats_left.json'), 'w'), ensure_ascii=False); print('ok')
