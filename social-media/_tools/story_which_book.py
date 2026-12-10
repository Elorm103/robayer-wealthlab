import json, os, sys; sys.path.insert(0, os.path.dirname(__file__))
from story_lib import *
POS = [(70, 720), (400, 720), (730, 720)]
IMG = ['small-cedis-big-wealth', 'treasury-bills-made-simple', GSEIMG]
scene = (FLOOR + ''.join(book(f'b{i+1}', x, y, ['B'], NV, w=280, h=373, img=IMG[i]) for i, (x, y) in enumerate(POS)) +
         book('bun', 380, 720, ['B'], NV, w=400, h=600, img='financial-literacy-bundle') +
         f'<g id="price" class="fb" style="opacity:0"><g transform="rotate(-8 850 1310)"><circle cx="850" cy="1310" r="125" fill="{RD}"/>'
         f'<text x="850" y="1280" text-anchor="middle" font-family="Oswald" font-size="34" fill="#fff" text-decoration="line-through">GH₵139.97</text>'
         f'<text x="850" y="1342" text-anchor="middle" font-family="Archivo Black" font-size="40" fill="#fff">GH₵99.99</text></g></g>' +
         person('ama', 170, 1490, shirt=GD, sleeve='#F0C445', girl=True))
state = [1, 1, 1]
def focus(k):
    global state
    new = [1 if (k == 0 or j + 1 == k) else 0.2 for j in range(3)]
    js = ''.join(f"A('#b{j+1}',[{{opacity:{state[j]}}},{{opacity:{new[j]}}}],t+0.2,0.4,false);" for j in range(3) if state[j] != new[j])
    state = new; return js
intro = ''.join(show(f'b{i+1}', 0.4 + i * 0.3, 0.4, True, 'translateY(60px)') for i in range(3))
beats = [
 dict(say="Three books. One goal: to help Ghanaians grow their money. Which one do you need?", text="*3* *books.* / Which one do / ^you^ need?", js=pop('ama', 170, 1490) + intro),
 dict(say="Think you need big money to start? Book one shows how ordinary Ghanaians can start building wealth with just one cedi, plus the ten biggest money mistakes Ghanaians make.", text="Think you need / ~big~ ~money~ / to start?", js=focus(1) + arm('ama', 'R', 68, -30, True)),
 dict(say="Ever wondered how treasury bills actually work, and what the different tenors mean? Book two breaks it down, step by step.", text="How do treasury bills / *actually* *work?*", js=focus(2) + arm('ama', 'R', -30, -10)),
 dict(say="Want to own a piece of Ghana's companies? Book three is your beginner's guide to the Ghana Stock Exchange.", text="Want to own / ^shares^ in Ghana?", js=focus(3) + arm('ama', 'R', -10, 5) + face('ama', 'wow', 'happy', True)),
 dict(say="Or get all three in the Financial Literacy Bundle. Not one hundred and thirty nine cedis, but ninety nine cedis, ninety nine.", text="Or get *all* *three* / in the ^bundle^", js=''.join(hide(f'b{j+1}') for j in range(3)) + show('bun', 0.4, 0.5, True, 'translateY(60px) scale(.9)') + show('price', 2.0, 0.35, True, 'scale(2)') + face('ama', 'happy', 'wow') + arm('ama', 'R', 5, -75)),
 dict(say="Which one are you starting with? Comment below, and grab yours from the link in our bio.", text="Which one are you / *starting* *with?* / Comment ^below!^", js=arm('ama', 'L', 112, 200, True)),
]
json.dump(dict(scene=scene, beats=beats, css=".handle{top:168px;left:auto;right:80px;font-size:34px;color:#1E2A3F;text-shadow:none}"), open(os.path.join(os.path.dirname(__file__), 'story_which_book.json'), 'w'), ensure_ascii=False); print('ok')
