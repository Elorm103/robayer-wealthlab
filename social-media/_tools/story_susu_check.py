import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_common_phone import *
# 5 Jan: susu collector disappears; 3 checks before you hand over savings. Example amount.
AX, GY, R = 280, 1500, 770
scene = (FLOOR +
  c('g', R, 1000, 'GH₵2,000 gone 😩', RD, fill='#FDECEA', fs=46) +
  c('k1', R, 900, 'Real company + office?', NV, w=500, fs=38) + c('k2', R, 1010, 'Receipt EVERY time?', NV, w=500, fs=38) +
  c('k3', R, 1120, 'Check balance yourself?', NV, w=500, fs=38) +
  c('no', R, 1260, 'No? Save where YOU can check', GR, w=540, fill='#E9F5EC', fs=32) +
  person('ama', AX, GY, shirt=GD, sleeve='#F0C445', girl=True, scale=1.3, hidden=False))
beats = [
 dict(say="Ama saved with a susu collector for eight months. Then one day, he stopped coming.", text="8 months of susu… / then he ^stopped^ / ^coming.^", js=face('ama', 'wow', first=True)),
 dict(say="Two thousand cedis, gone. Sadly, this happens more often than people admit.", text="*GH₵2,000* / ~gone.~", js=show('g', 0.4) + face('ama', 'sad', 'wow') + arm('ama', 'L', 112, 160) + arm('ama', 'R', 68, 20)),
 dict(say="Susu is popular because it's easy. Small amounts, every day, right at your door. So before you hand over your money, check three things.", text="Susu is *easy.* / But first, check / ^3^ ^things.^",
      js=hide('g') + face('ama', 'happy', 'sad') + arm('ama', 'L', 160, 112) + arm('ama', 'R', 20, 68)),
 dict(say="One. Is there a real company behind the collector, with an office you can visit?", text="*1.* A real ^company^ / and ^office?^", js=show('k1', 0.3) + arm('ama', 'R', 68, -60)),
 dict(say="Two. Do you get a receipt, or a mark on your card, every single time you pay?", text="*2.* A ^receipt^ / *every* *time?*", js=show('k2', 0.3)),
 dict(say="Three. Can you check your own balance, without asking the collector?", text="*3.* Can you check / your ^balance^ / *yourself?*", js=show('k3', 0.3) + arm('ama', 'R', -60, 68)),
 dict(say="If the answer is no, save somewhere you can check yourself, like a bank, or a mobile savings account.", text="If ~no,~ save where / *you* can ^check^ ^it.^", js=show('no', 0.4) + arm('ama', 'L', 112, 250)),
 dict(say="Have you, or someone you know, ever lost susu money? Tell me below.", text="Ever lost / ^susu^ money? / Tell me below 👇", js=arm('ama', 'L', 250, 112) + face('ama', 'wow', 'happy')),
]
json.dump(dict(scene=scene, beats=beats, css=CSS), open(os.path.join(os.path.dirname(__file__), 'story_susu_check.json'), 'w'), ensure_ascii=False); print('ok')
