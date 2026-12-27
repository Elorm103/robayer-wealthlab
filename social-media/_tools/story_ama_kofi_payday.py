import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
# Ama and Kofi, episode: payday, save first or last. Same salary, different order. No interest, plain cedis.
AX, KX, FY = 280, 800, 1490
def c(id, x, label, col, y, fill='#fff', tc=None, w=440, fs=44): return chip(id, x-w//2, y, w, label, col, fill=fill, tc=tc, fs=fs)
scene = (FLOOR +
  person('ama', AX, FY, shirt=GD, sleeve='#F0C445', girl=True, scale=1.3, hidden=False) + person('kofi', KX, FY, scale=1.3, hidden=False) +
  c('an', AX, 'AMA', '#B8860B', 1530, w=240) + c('kn', KX, 'KOFI', GR, 1530, w=240) +
  c('as', AX, 'Salary GH₵2,000', '#B8860B', 860) + c('ks', KX, 'Salary GH₵2,000', GR, 860) +
  c('asv', AX, 'SAVE GH₵200 first 🫙', GR, 860, fill='#E9F5EC', w=460, fs=40) +
  c('kl', KX, 'Save what’s left…', NV, 860, w=440, fs=40) +
  c('k0', KX, 'Day 20: GH₵0 😩', RD, 860, fill='#FDECEA', w=440) +
  c('a18', AX, 'Lives on GH₵1,800', '#B8860B', 860, w=460, fs=40) +
  c('ay', AX, '1 year: GH₵2,400 ✅', GR, 860, fill=GD, tc=NV, w=470, fs=42) +
  c('ky', KX, '1 year: GH₵0', RD, 860, w=440))
beats = [
 dict(say="Same salary. Same payday. Only one of them saves.", text="Same ^salary.^ / Only *one* of them / ^saves.^",
      js=show('an', 0, 0.3, True, 'none') + show('kn', 0, 0.3, True, 'none') + face('kofi', 'wow', first=True)),
 dict(say="Ama and Kofi both earn two thousand cedis a month.", text="Both earn / ~GH₵2,000~ / a month", js=show('as', 0.3) + show('ks', 0.6)),
 dict(say="Payday. Ama moves two hundred cedis to savings first, before she buys anything.", text="^Ama:^ saves / *GH₵200* *first* 🫙",
      js=hide('as') + hide('ks') + show('asv', 0.4) + arm('ama', 'R', 68, -70, True)),
 dict(say="Kofi says, I'll save whatever is left at month end.", text="^Kofi:^ *“I'll* *save* / what's ~left.”~",
      js=show('kl', 0.3) + face('kofi', 'happy', 'wow') + arm('kofi', 'L', 112, 160, True) + arm('kofi', 'R', 68, 20, True)),
 dict(say="Day twenty. Kofi has nothing left to save.", text="Day *20.* / Kofi: ~GH₵0~ 😩",
      js=hide('kl') + show('k0', 0.3) + face('kofi', 'sad') + arm('kofi', 'L', 160, 112) + arm('kofi', 'R', 20, 68)),
 dict(say="Ama planned her month around eighteen hundred. Tight, but she made it.", text="Ama lives on / *GH₵1,800.* / ^Tight,^ but she ^made^ ^it.^",
      js=hide('asv') + show('a18', 0.3) + arm('ama', 'R', -70, 68)),
 dict(say="After one year, Ama has two thousand four hundred cedis saved. Kofi has zero.", text="After *1* *year:* / Ama ^GH₵2,400^ / Kofi ~GH₵0~", pause=0.3,
      js=hide('a18') + hide('k0') + show('ay', 0.3) + show('ky', 1.6) + face('ama', 'wow', first=True) + arm('ama', 'L', 112, 250)),
 dict(say="The difference was never the salary. It was the order. Save first, then spend.", text="Not the *salary.* / The ^order.^ / Save *first,* then spend.",
      js=face('ama', 'happy', 'wow')),
 dict(say="So, are you Ama or Kofi? Be honest, tell me in the comments.", text="Are you / ^Ama^ or *Kofi?* / Tell me below 👇", js=face('kofi', 'happy', 'sad') + hide('ay') + hide('ky')),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"),
          open(os.path.join(os.path.dirname(__file__), 'story_ama_kofi_payday.json'), 'w'), ensure_ascii=False); print('ok')
