import json, os
SK='#7B4A2C'; GR='#206F34'; NV='#1E2A3F'; RD='#B5332E'; GD='#E6AF19'
def post(x): return f'<rect x="{x}" y="1190" width="110" height="310" fill="#C9965E"/><rect x="{x+78}" y="1190" width="32" height="310" fill="#A9773F"/><rect x="{x}" y="1180" width="110" height="18" rx="4" fill="#D8AA70"/><ellipse cx="{x+55}" cy="1508" rx="75" ry="12" fill="rgba(0,0,0,.12)"/>'
def chip(id,x,y,w,label,col,fill='#fff',tc=None,cls='chip'):
    tc=tc or col
    return f'<g id="{id}" class="{cls} fb" style="opacity:0"><rect x="{x}" y="{y}" width="{w}" height="70" rx="14" fill="{fill}" stroke="{col}" stroke-width="5"/><text x="{x+w/2}" y="{y+48}" text-anchor="middle" font-size="38" fill="{tc}">{label}</text></g>'
xs=[180+i*130 for i in range(5)]
planks=''.join(f'<g id="p{i+1}" class="plank fb" style="opacity:0"><rect x="{x+2}" y="1176" width="126" height="44" rx="6" fill="#B98552" stroke="#7E5229" stroke-width="3"/><text x="{x+65}" y="1207" text-anchor="middle" font-size="25" fill="#fff">{l}</text></g>' for i,(x,l) in enumerate(zip(xs,['RENT','FOOD','TRANSPORT','BILLS','SAVINGS'])))
newp=''.join(f'<g id="q{i+1}" class="plank fb" style="opacity:0"><rect x="{x+2}" y="1176" width="126" height="44" rx="6" fill="{GR}" stroke="#14501F" stroke-width="3"/><text x="{x+65}" y="1207" text-anchor="middle" font-size="23" fill="#fff">{l}</text></g>' for i,(x,l) in enumerate(zip(xs,['SAVE FIRST','RENT','BILLS','FOOD','TRANSPORT'])))
spend=chip('c5',xs[4]-25,960,180,'OUTING',RD)+chip('c4',xs[3]-55,960,240,'ONLINE DEAL',RD)+chip('c3',xs[2]-45,960,220,'SMALL CHOP',RD)
char=f'''<g id="ch" style="transform:translate(125px,1190px) scale(0)">
<rect x="-30" y="-112" width="23" height="108" rx="8" fill="{NV}"/><rect x="7" y="-112" width="23" height="108" rx="8" fill="{NV}"/>
<ellipse cx="-22" cy="-4" rx="22" ry="10" fill="#fff" stroke="#999" stroke-width="2"/><ellipse cx="22" cy="-4" rx="22" ry="10" fill="#fff" stroke="#999" stroke-width="2"/>
<g id="armL" style="transform:translate(-36px,-212px) rotate(112deg)"><rect x="0" y="-12" width="96" height="24" rx="12" fill="{GR}"/><rect x="0" y="-12" width="96" height="10" rx="5" fill="#2B8443"/><circle cx="106" cy="0" r="14" fill="{SK}"/></g>
<g id="armR" style="transform:translate(36px,-212px) rotate(68deg)"><rect x="0" y="-12" width="96" height="24" rx="12" fill="{GR}"/><rect x="0" y="-12" width="96" height="10" rx="5" fill="#2B8443"/><circle cx="106" cy="0" r="14" fill="{SK}"/></g>
<rect x="-44" y="-232" width="88" height="130" rx="20" fill="{GR}"/><path d="M-16,-232 q16,18 32,0" fill="none" stroke="#14501F" stroke-width="5"/>
<rect x="-12" y="-248" width="24" height="20" fill="{SK}"/>
<circle cx="-50" cy="-290" r="10" fill="{SK}"/><circle cx="50" cy="-290" r="10" fill="{SK}"/>
<circle cx="0" cy="-292" r="52" fill="{SK}"/>
<path d="M-52,-300 q4,-48 52,-48 q48,0 52,48 q-10,-22 -52,-24 q-42,2 -52,24z" fill="#161412"/>
<g id="happy"><circle cx="-18" cy="-292" r="6.5" fill="#161412"/><circle cx="18" cy="-292" r="6.5" fill="#161412"/><path d="M-20,-266 q20,18 40,0" fill="none" stroke="#161412" stroke-width="5" stroke-linecap="round"/></g>
<g id="sad" style="opacity:0"><circle cx="-18" cy="-290" r="6.5" fill="#161412"/><circle cx="18" cy="-290" r="6.5" fill="#161412"/><path d="M-30,-310 l20,6 M30,-310 l-20,6" stroke="#161412" stroke-width="4" stroke-linecap="round"/><path d="M-16,-258 q16,-14 32,0" fill="none" stroke="#161412" stroke-width="5" stroke-linecap="round"/><path d="M44,-318 q8,14 0,20 q-8,-6 0,-20z" fill="#7EC8E3"/></g>
</g>'''
scene=f'''<rect x="0" y="1500" width="1080" height="420" fill="#ECE7DC"/><line x1="0" y1="1500" x2="1080" y2="1500" stroke="#D4CEC0" stroke-width="3"/>
{post(70)}{post(830)}<path id="rope" d="M180,1192 Q505,1215 830,1192" fill="none" stroke="#2B2B2B" stroke-width="5"/>
{planks}{newp}{spend}
{chip('pd',50,1290,170,'PAYDAY',GR)}{chip('me',735,1290,230,'MONTH END',NV)}{chip('me2',735,1290,230,'MONTH END ✓',GR,fill=GR,tc='#fff')}
{char}'''
CH='translate(125px,1190px)'
def wob(): return f"A('#ch',[{{transform:'{CH} rotate(0deg)'}},{{transform:'{CH} rotate(-9deg)'}},{{transform:'{CH} rotate(7deg)'}},{{transform:'{CH} rotate(-5deg)'}},{{transform:'{CH} rotate(0deg)'}}],t,d,false,'ease-in-out');"
def hit(c,p): return (f"A('#{c}',[{{opacity:0,transform:'translateY(-40px)'}},{{opacity:1,transform:'none'}}],t+0.1,0.3,true);"
                      f"A('#{c}',[{{transform:'none'}},{{transform:'translateY(185px)'}}],t+0.5,0.35,false,'ease-in');"
                      f"A('#{c},#{p}',[{{transform:'translateY(185px)'}},{{transform:'translateY(900px) rotate(40deg)',opacity:0}}],t+0.85,0.8,false,'ease-in');")
beats=[
 dict(say="This is Kofi. It's payday!", text="This is ^Kofi.^ / It's *payday!*",
      js=f"A('#ch',[{{transform:'{CH} scale(0)'}},{{transform:'{CH} scale(1.08)'}},{{transform:'{CH} scale(1)'}}],t,0.5,true);A('#pd,#me',[{{opacity:0,transform:'scale(.6)'}},{{opacity:1,transform:'none'}}],t+0.4,0.35,true);"),
 dict(say="His salary has to carry him all the way to month end.", text="His salary has to carry him / all the way to / ~month~ ~end.~",
      js=''.join(f"A('#p{i}',[{{opacity:0,transform:'scaleX(0)'}},{{opacity:1,transform:'none'}}],t+{0.25+i*0.42:.2f},0.3,true);" for i in range(1,6))),
 dict(say="Then, the small small spending starts.", text="Then the / *“small* *small”* / spending starts.",
      js=f"A('#armL',[{{transform:'translate(-36px,-212px) rotate(112deg)'}},{{transform:'translate(-36px,-212px) rotate(150deg)'}}],t,0.4,true);"),
 dict(say="An outing with friends.", text="An ~outing~ with friends.", js=hit('c5','p5')),
 dict(say="A deal online.", text="A ~deal~ online.", js=hit('c4','p4')),
 dict(say="Small chop, every single day.", text="~Small~ ~chop,~ / every single day.", js=hit('c3','p3')),
 dict(say="By the twentieth, the bridge is gone.", text="By the 20th, / the bridge is / *gone.*",
      js=wob()+"A('#happy',[{opacity:1},{opacity:0}],t,0.2,true);A('#sad',[{opacity:0},{opacity:1}],t,0.2,true);"
         "A('#p2',[{transform:'none'},{transform:'translateY(900px) rotate(-30deg)',opacity:0}],t+0.6,0.8,false,'ease-in');"
         "A('#armL',[{transform:'translate(-36px,-212px) rotate(150deg)'},{transform:'translate(-36px,-212px) rotate(178deg)'}],t,0.4,false);"
         "A('#armR',[{transform:'translate(36px,-212px) rotate(68deg)'},{transform:'translate(36px,-212px) rotate(2deg)'}],t,0.4,true);"),
 dict(say="Sound familiar?", text="Sound / *familiar?*", pause=0.3),
 dict(say="Here's the fix. Build the bridge before you spend.", text="Here's the ^fix:^ / build the bridge / *before* you spend.",
      js="A('#p1',[{opacity:1},{opacity:0}],t,0.3,false);"
         "A('#happy',[{opacity:0},{opacity:1}],t,0.2,false);A('#sad',[{opacity:1},{opacity:0}],t,0.2,false);"
         +''.join(f"A('#q{i}',[{{opacity:0,transform:'translateY(-120px)'}},{{opacity:1,transform:'none'}}],t+{0.2+i*0.38:.2f},0.35,true,'cubic-bezier(.3,1.5,.6,1)');" for i in range(1,6))
         +"A('#armL',[{transform:'translate(-36px,-212px) rotate(178deg)'},{transform:'translate(-36px,-212px) rotate(112deg)'}],t,0.4,false);"
          "A('#armR',[{transform:'translate(36px,-212px) rotate(2deg)'},{transform:'translate(36px,-212px) rotate(68deg)'}],t,0.4,false);"),
 dict(say="On payday, move your savings first. Then spend from what's left.", text="On payday, move your / ^savings^ ^first.^ / Then spend from / *what's* *left.*",
      js="var k=[];for(var i=0;i<=12;i++){k.push({transform:'translate('+(125+i*63.3)+'px,'+(1190-(i%2?14:0))+'px)'});}A('#ch',k,t+0.3,d-0.3,false,'linear');"),
 dict(say="That's how you reach month end, every month.", text="That's how you reach / ~month~ ~end,~ / *every month.*",
      js="A('#me2',[{opacity:0,transform:'scale(.7)'},{opacity:1,transform:'none'}],t,0.4,true,'cubic-bezier(.3,1.6,.6,1)');"
         "A('#armR',[{transform:'translate(36px,-212px) rotate(68deg)'},{transform:'translate(36px,-212px) rotate(-75deg)'}],t+0.2,0.4,false);"),
 dict(say="How many days does your salary last? Tell us in the comments.", text="How many days does / your salary *last?* / Tell us below."),
]
json.dump(dict(viewbox='30 145 939 1670',scene=scene,beats=beats,handle='@robayerwealthlab'),open(os.path.join(os.path.dirname(__file__),'story_payday_bridge.json'),'w'),ensure_ascii=False)
print('ok')
