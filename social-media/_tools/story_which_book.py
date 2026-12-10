import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
POS = [(370, 610), (710, 610), (370, 1050), (710, 1050)]
B = [(['STARTING', 'TO INVEST', 'WITH GH₵100'], GR, GD), (['TREASURY', 'BILLS MADE', 'SIMPLE'], '#8C2F2B', GD),
     (GSEBOOK, NV, GD), (['SMALL CEDIS,', 'BIG WEALTH'], '#B8860B', NV)]
scene = FLOOR + ''.join(book(f'b{i+1}', x, y, l, c, a, w=300, h=400, img={2: GSEIMG, 3: 'small-cedis-big-wealth'}.get(i)) for i, ((x, y), (l, c, a)) in enumerate(zip(POS, B))) + person('ama', 170, 1490, shirt=GD, sleeve='#F0C445', girl=True)
state = [1, 1, 1, 1]
def focus(k):
    global state
    new = [1 if (k == 0 or j + 1 == k) else 0.25 for j in range(4)]
    js = ''.join(f"A('#b{j+1}',[{{opacity:{state[j]}}},{{opacity:{new[j]}}}],t+0.2,0.4,false);" for j in range(4) if state[j] != new[j])
    state = new; return js
intro = ''.join(show(f'b{i+1}', 0.3 + i * 0.25, 0.4, True, 'translateY(60px)') for i in range(4))
beats = [
 dict(say="Which Robayer WealthLab ebook is right for you? Let's find out.", text="Which ^ebook^ is / *right* *for* *you?*", js=pop('ama', 170, 1490) + intro),
 dict(say="Starting with little money? Starting to Invest with G H cedis one hundred shows you how to begin.", text="Starting with / *little* *money?*", js=focus(1) + arm('ama', 'R', 68, -30, True)),
 dict(say="Want to understand treasury bills? Treasury Bills Made Simple breaks them down.", text="Curious about / ~treasury~ ~bills?~", js=focus(2)),
 dict(say="Want to own a piece of Ghana's companies? Understanding the Ghana Stock Exchange is for you.", text="Want to own / ^shares^ in Ghana?", js=focus(3) + arm('ama', 'R', -30, 0)),
 dict(say="Want to build wealth from small savings? Small Cedis, Big Wealth.", text="Building wealth from / *small* *savings?*", js=focus(4) + face('ama', 'wow', 'happy', True)),
 dict(say="Which one are you starting with? Comment below, and find them all at the link in our bio.", text="Which one are you / *starting* *with?* / Comment ^below!^", js=focus(0) + face('ama', 'happy', 'wow') + arm('ama', 'R', 0, -75) + arm('ama', 'L', 112, 200, True)),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_which_book.json'), 'w'), ensure_ascii=False); print('ok')
