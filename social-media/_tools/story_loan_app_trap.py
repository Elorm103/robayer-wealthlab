import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_common_phone import *
# 4 Jan: loan app trap, example numbers (not a real lender): borrow GH₵500, repay GH₵650 in 30 days.
AX, GY, R = 280, 1500, 770
scene = (FLOOR + phone('ph', 'Loan app 📱', ['Need cash fast?', 'GH₵500', 'APPROVED in', '5 minutes! ✅'], col=RD) +
  c('r', R, 900, 'Pay back GH₵650', RD, w=460) + c('x', R, 1010, '+GH₵150 in 1 month', RD, w=460, fill='#FDECEA', fs=40) +
  c('y', R, 1140, '≈ 360% a year 😱', RD, w=460, fill=GD, tc=NV, fs=48) +
  c('late', R, 1270, 'Late? More fees 📈', RD, w=460, fs=40) +
  c('q1', R, 920, 'Total I pay back?', NV, w=480, fs=40) + c('q2', R, 1030, 'By WHEN?', NV, w=480, fs=40) +
  c('e1', R, 1110, 'Save GH₵10 a day', GR, w=480, fill='#E9F5EC', fs=42) + c('e2', R, 1220, '= GH₵300 a month 🫙', GR, w=480, fill=GD, tc=NV, fs=42) +
  person('ama', AX, GY, shirt=GD, sleeve='#F0C445', girl=True, scale=1.3, hidden=False))
beats = [
 dict(say="Ama needs five hundred cedis before payday. The loan app says, approved in five minutes!", text="GH₵500 / ^approved^ in / *5* *minutes!*",
      js=show('ph', 0, 0.3, True, 'translateY(60px)') + face('ama', 'wow', first=True) + arm('ama', 'R', 68, -60, True)),
 dict(say="Thirty days later, she has to pay back six hundred and fifty.", text="30 days later: / pay back / ~GH₵650~", js=hide('ph') + show('r', 0.4) + arm('ama', 'R', -60, 68)),
 dict(say="That's one hundred and fifty cedis extra, for one month. Over a year, that's like paying three hundred and sixty percent.", text="*+GH₵150* in a month. / That's like / ^360%^ a year.",
      js=show('x', 0.3) + show('y', 3.2, 0.4, True, 'scale(.5)') + face('ama', 'sad', 'wow')),
 dict(say="And if she's late, more fees. Some apps even message the people in your contacts.", text="Late? *More* *fees.* / Some even message / your ^contacts.^", js=show('late', 0.3)),
 dict(say="Before you tap borrow, ask two questions. What's the total I'll pay back? And by when?", text="Before you tap ~borrow,~ / ask: / ^total?^ by *when?*",
      js=''.join(hide(i) for i in ['r','x','y','late']) + show('q1', 1.4) + show('q2', 2.6) + face('ama', 'wow', 'sad')),
 dict(say="The better plan is a small emergency fund. Even ten cedis a day becomes three hundred cedis in a month.", text="Better: an / ^emergency^ ^fund.^",
      js=hide('q1') + hide('q2') + show('e1', 1.0) + show('e2', 2.8) + face('ama', 'happy', 'wow') + arm('ama', 'L', 112, 250)),
 dict(say="Have you used a loan app before? Was it worth it? Tell me in the comments.", text="Used a loan app? / Was it *worth* *it?* / Tell me below 👇", js=arm('ama', 'L', 250, 112)),
]
json.dump(dict(scene=scene, beats=beats, css=CSS), open(os.path.join(os.path.dirname(__file__), 'story_loan_app_trap.json'), 'w'), ensure_ascii=False); print('ok')
