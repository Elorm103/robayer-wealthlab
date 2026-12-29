import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_common_phone import *
# 7 Jan: what a T-bill is, in plain words. No rates quoted. Book 2 mention (sales slot).
KX, GY, R = 280, 1500, 770
scene = (FLOOR +
  c('gov', R, 900, 'You → lend → Govt of Ghana 🇬🇭', NV, w=560, fs=32) +
  c('d1', R, 1010, '91 days', GR, w=300) + c('d2', R, 1110, '182 days', GR, w=300) + c('d3', R, 1210, '364 days', GR, w=300) +
  c('back', R, 1000, 'Money back + interest ✅', GR, w=540, fill=GD, tc=NV, fs=36) +
  c('wk', R, 1120, 'Rate changes weekly 📅', RD, w=520, fs=36) +
  c('buy', R, 1240, 'Buy: bank or licensed broker', NV, w=560, fs=32) +
  book('bk', 620, 880, ['TREASURY', 'BILLS', 'MADE', 'SIMPLE'], GR) +
  person('kofi', KX, GY, scale=1.3, hidden=False))
beats = [
 dict(say="Everybody says T-bills. Here's what it actually means, in plain words.", text="Everyone says / ^T-bills.^ / What *is* it?", js=face('kofi', 'wow', first=True)),
 dict(say="A treasury bill is a short loan you give to the government of Ghana.", text="A short *loan* / you give the / ^government.^", js=show('gov', 0.4) + face('kofi', 'happy', 'wow') + arm('kofi', 'R', 68, -60)),
 dict(say="You choose how long. Ninety one days, one hundred and eighty two days, or three hundred and sixty four days.", text="You pick: / *91,* *182* or / *364* days", js=show('d1', 0.6) + show('d2', 1.8) + show('d3', 3.4) + arm('kofi', 'R', -60, 68)),
 dict(say="When the time is up, you get your money back, plus interest.", text="At the end: / money ^back^ / *+* *interest.*", js=hide('gov') + hide('d1') + hide('d2') + hide('d3') + show('back', 0.4)),
 dict(say="The rate changes every week, so check the current rate before you buy. You can buy through your bank, or a licensed broker.", text="Rates change *weekly.* / Buy through a ^bank^ / or ^broker.^", js=show('wk', 0.3) + show('buy', 3.6)),
 dict(say="Want every step, explained simply? Our book, Treasury Bills Made Simple, walks you through it.", text="Every step: / *Treasury* *Bills* / ^Made^ ^Simple^ 📘", js=hide('back') + hide('wk') + hide('buy') + show('bk', 0.4, 0.4, True, 'translateY(60px)')),
 dict(say="Would you try a T-bill this year? Yes or no, in the comments.", text="Would *you* try one? / ^Yes^ or ~no?~ 👇", js=arm('kofi', 'L', 112, 250)),
]
json.dump(dict(scene=scene, beats=beats, css=CSS), open(os.path.join(os.path.dirname(__file__), 'story_tbill_explained.json'), 'w'), ensure_ascii=False); print('ok')
