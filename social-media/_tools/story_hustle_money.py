import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_common_phone import *
# 6 Jan: Ama & Kofi, side hustle money: give every cedi a job. 400 per weekend; Ama 200/100/100; 12 weekends = 2,400.
AX, KX, FY = 280, 800, 1490
def cc(id, x, label, col, y, fill='#fff', tc=None, w=440, fs=42): return chip(id, x-w//2, y, w, label, col, fill=fill, tc=tc, fs=fs, h=76)
scene = (FLOOR + person('ama', AX, FY, shirt=GD, sleeve='#F0C445', girl=True, scale=1.3, hidden=False) + person('kofi', KX, FY, scale=1.3, hidden=False) +
  cc('an', AX, 'AMA', '#B8860B', 1530, w=240) + cc('kn', KX, 'KOFI', GR, 1530, w=240) +
  cc('k4', KX, '+GH₵400 hustle', GR, 860) + cc('kg', KX, 'Wednesday: GH₵0 😩', RD, 860, fill='#FDECEA', w=460, fs=38) +
  cc('a4', AX, '+GH₵400 hustle', '#B8860B', 860) +
  cc('j1', 540, 'GH₵200 → SAVE 🫙', GR, 760, fill='#E9F5EC', w=470, fs=38) + cc('j2', 540, 'GH₵100 → GROW 🛠️', NV, 860, w=470, fs=38) +
  cc('j3', 540, 'GH₵100 → ENJOY 🎉', '#B8860B', 960, w=470, fs=38) +
  cc('a12', AX, '12 weekends: GH₵2,400 ✅', GR, 860, fill=GD, tc=NV, w=500, fs=38))
beats = [
 dict(say="Kofi made four hundred extra cedis from his weekend hustle. By Wednesday, it was all gone.", text="+GH₵400 on the weekend. / By Wednesday: / ~gone.~",
      js=show('an', 0, 0.3, True, 'none') + show('kn', 0, 0.3, True, 'none') + show('k4', 0.3) + face('kofi', 'wow', first=True)),
 dict(say="No plan, so small spending ate it. Waakye, transport, credit, a little gift for a friend.", text="No plan. / *Small* *spending* / ate it all.",
      js=hide('k4') + show('kg', 0.3) + face('kofi', 'sad', 'wow') + arm('kofi', 'L', 112, 160) + arm('kofi', 'R', 68, 20)),
 dict(say="Ama also made four hundred from her weekend hustle. But she has one rule.", text="Ama: also *GH₵400.* / But she has / ^one^ ^rule.^", js=show('a4', 0.3) + face('ama', 'wow', first=True)),
 dict(say="Every hustle cedi gets a job, before she spends any of it.", text="Every cedi gets / a ^job^ / *first.*", js=face('ama', 'happy', 'wow') + arm('ama', 'R', 68, -60)),
 dict(say="Two hundred to her savings goal. One hundred to grow the hustle. One hundred to enjoy.", text="*200* save. / *100* grow. / *100* enjoy.",
      js=hide('a4') + hide('kg') + show('j1', 0.4) + show('j2', 1.8) + show('j3', 3.2) + arm('ama', 'R', -60, 68)),
 dict(say="After twelve weekends, Ama has two thousand four hundred cedis saved, and her hustle is bigger.", text="12 weekends: / ^GH₵2,400^ saved.",
      js=hide('j1') + hide('j2') + hide('j3') + show('a12', 0.4) + show('kg', 0.4, 0.35, False) + face('ama', 'wow', 'happy') + arm('ama', 'L', 112, 250)),
 dict(say="Same hustle. Different plan.", text="Same ~hustle.~ / Different ^plan.^", js=face('ama', 'happy', 'wow') + arm('ama', 'L', 250, 112)),
 dict(say="What's your side hustle? Tell me in the comments.", text="What's *your* / side hustle? / Tell me below 👇", js=face('kofi', 'happy', 'sad') + arm('kofi', 'L', 160, 112) + arm('kofi', 'R', 20, 68)),
]
json.dump(dict(scene=scene, beats=beats, css=CSS), open(os.path.join(os.path.dirname(__file__), 'story_hustle_money.json'), 'w'), ensure_ascii=False); print('ok')
