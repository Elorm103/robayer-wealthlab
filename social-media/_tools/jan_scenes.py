from jan_engine import *
Y='#E6AF19'; W='#fff'; HV="Patrick Hand"
def row(i, text, col=NV, size=60, x=180, **k):  # handwriting on ruled line i
    return tx(x, 530+92*i-74, 840, text, size, col, HV, 'left', a='write', lh=1.2, h=76, len=k.pop('len', .9), cls='wt', **k)
def card(x, y, w, h, inner='', bg=W, **k): return el(x, y, w, h, inner, style=f'background:{bg};border-radius:28px;box-shadow:0 14px 34px rgba(0,0,0,.28);', **k)
R = {}
# 01 city: chop bar split into shares
R['01'] = ('city', '', [
 (0, shop(190,660,700,"AUNTIE ESI'S",goods='🍲🍛') + who(70,900,400,shirt=GD,girl=True,a='fade') + emo(500,560,90,'🤔',b=0,d=.55) + pill(330,1330,420,'CHOP BAR',b=0,d=.2)),
 (1, shop(40,560,440,"AUNTIE ESI'S",goods='🍲',a='fade') + tx(500,600,520,'GH₵10,000',84,Y,b=0,d=.12) + tx(500,720,520,'the whole business',44,W,'Oswald',b=0,d=.2)
   + grid(140,890,800,40,25,0,off='#f2c94c',a='spin',b=0,d=.5) + pill(240,1410,600,'1,000 equal pieces',b=0,d=.75)
   + pill(560,790,420,'1 share = GH₵10',bg=GR,col=W,b=1,d=.45)),
 (3, grid(140,540,560,10,10,5,b=0,d=0,a='fade') + tx(690,640,360,'5%',170,Y,a='stamp',b=0,d=.45) + tx(690,850,360,'is yours',56,W,'Oswald',b=0,d=.55) + who(760,930,420,shirt=GR,a='up',b=0,d=.1) + pill(140,1150,560,'50 of 1,000 shares',b=0,d=.2)
   + pill(140,1290,560,'Illustration: 5 of 100 blocks',bg='rgba(255,255,255,.15)',col=W,size=34,h=64,b=0,d=.5)),
 (4, shop(60,640,560,"AUNTIE ESI'S",goods='🍲🍛',a='fade') + who(740,880,460,shirt=GR,a='fade') + ''.join(note(420+i*20,900+i*30,170,b=0,d=.3+i*.12,mv=[(0,.4+i*.12,280,60,.6)]) for i in range(3)) + pill(560,1400,420,'DIVIDEND 💰',b=0,d=.7)),
 (5, line(120,620,840,560,[(0,.35),(.15,.45),(.3,.6),(.45,.9)],GD if 0 else '#5fe08a',14,b=0,d=.05) + line(120,620,840,560,[(.45,.9),(.6,.6),(.75,.4),(1,.08)],'#ff6b5e',14,b=0,d=.5) + pill(180,560,330,'Price up ▲',bg='#5fe08a',b=0,d=.25) + pill(650,850,330,'Price down ▼',bg='#ff6b5e',col=W,b=0,d=.65) + pill(240,1260,600,'You can lose money',bg=W,b=0,d=.85)),
 (6, tx(80,640,920,'A SHARE =',90,W) + grid(410,800,260,10,10,1,b=0,d=.2) + tx(80,1100,920,'a small piece of a<br>real business',84,Y,b=0,d=.4)),
 (7, tx(80,600,920,'SHARES',150,Y) + tx(80,790,920,'from zero',90,W,'Oswald',b=0,d=.2) + who(120,930,430,shirt=GD,girl=True,a='up',b=0,d=.25) + who(620,930,430,shirt=GR,a='up',b=0,d=.35,wave=True) + pill(240,1400,600,'Follow for the next lesson 👇',b=0,d=.5))])
# 04 city: Makola vs GSE
def stall(x,y,e,n,**k): return svg(x,y,300,360,f'<path d="M10,60 h280 l20,70 h-320z" fill="{RD}"/><path d="M80,60 h60 l5,70 h-75z M200,60 h50 l20,70 h-65z" fill="#fff"/><rect x="20" y="130" width="12" height="220" fill="#7a4a22"/><rect x="268" y="130" width="12" height="220" fill="#7a4a22"/><rect x="8" y="240" width="284" height="110" rx="8" fill="#a5672f"/><text x="150" y="232" text-anchor="middle" font-size="80">{e}</text><text x="150" y="312" text-anchor="middle" font-family="Archivo Black" font-size="36" fill="#fff">{n}</text>',vb='0 0 300 360',**k)
R['04'] = ('city','',[
 (0, emo(190,620,240,'🎰',a='pop') + tx(150,560,360,'✕',420,RD,a='stamp',b=0,d=.35) + stall(600,700,'🍅🌶️','MAKOLA',a='pop',b=0,d=.65) + pill(120,1160,420,'Not a casino',bg=RD,col=W,b=0,d=.35) + pill(570,1160,380,'A market ✓',b=0,d=.75)),
 (1, stall(390,760,'🍅🧅','MAKOLA',a='fade') + who(90,830,430,shirt=GD,girl=True,b=0,d=.1,a='left') + who(690,830,430,shirt='#3b6fb5',b=0,d=.35,a='right') + pill(70,1290,360,'Seller: goods',b=0,d=.15) + pill(650,1290,360,'Buyer: money',b=0,d=.38) + pill(320,600,440,'🤝 Price agreed',bg='#5fe08a',b=0,d=.8)),
 (2, svg(190,600,700,520,f'<path d="M20,150 L350,10 L680,150z" fill="#e9e4d6"/><rect x="40" y="150" width="620" height="50" fill="#fff"/><text x="350" y="188" text-anchor="middle" font-family="Archivo Black" font-size="33" fill="{NV}">STOCK EXCHANGE</text>'+''.join(f'<rect x="{70+i*120}" y="200" width="60" height="250" fill="#f4f0e4"/>' for i in range(5))+'<rect x="20" y="450" width="660" height="50" fill="#d8d2c0"/>',a='up') + ''.join(pill(100+i*300,1190,280,f'Company {c}',size=40,b=0,d=.5+i*.12) for i,c in enumerate('ABC')) + pill(290,1330,500,'Pieces for sale = shares',bg=W,b=0,d=.85)),
 (3, who(60,800,440,shirt='#3b6fb5',a='fade') + who(400,780,460,shirt=NV,b=0,d=.45) + svg(780,760,260,420,'<path d="M10,90 L130,10 L250,90z" fill="#e9e4d6"/>'+''.join(f'<rect x="{26+i*74}" y="96" width="42" height="280" fill="#f4f0e4"/>' for i in range(3))+'<rect y="376" width="260" height="36" fill="#d8d2c0"/>',a='fade') + pill(50,1250,300,'You',b=0,d=0) + pill(375,1250,360,'Licensed broker',bg=GR,col=W,b=0,d=.5) + pill(770,1250,280,'Exchange') + tx(300,620,480,'✋ No direct entry',62,'#ff8a80','Oswald',b=0,d=.12,out=(0,.45)) + tx(250,620,580,'Your order ➜',70,Y,'Oswald',b=0,d=.7,a='left')),
 (4, card(110,640,400,260,tx(0,40,400,'BUY',90,GR)+tx(0,150,400,'100 at GH₵2.00',46,NV,'Oswald'),a='left',b=0,d=.05,mv=[(0,.6,30,120,.6)]) + card(570,640,400,260,tx(0,40,400,'SELL',90,RD)+tx(0,150,400,'100 at GH₵2.00',46,NV,'Oswald'),a='right',b=0,d=.3,mv=[(0,.6,-30,120,.6)]) + tx(140,1090,800,'TRADE ✓',130,'#5fe08a',a='stamp',b=0,d=.82)),
 (5, card(200,600,680,560,tx(0,50,680,'YOUR SHARE ACCOUNT',46,NV)+tx(60,170,560,'Name: Ama Mensah',50,'#444','Oswald','left',b=0,d=.2)+tx(60,260,560,'Company A',50,'#444','Oswald','left',b=0,d=.35)+tx(60,350,560,'100 shares',70,GR,al='left',b=0,d=.5),a='up') + pill(250,1210,580,'Electronic. In your name.',b=0,d=.7)),
 (6, who(60,800,440,shirt='#3b6fb5',a='fade') + who(690,800,440,shirt=GD,girl=True,b=0,d=.35) + note(300,930,200,b=0,d=.2,mv=[(0,.35,250,0,.9)]) + pill(60,1250,330,'You buy',a='fade') + pill(640,1250,400,'Another investor',bg=GR,col=W,b=0,d=.5) + pill(290,640,500,'NOT the company ✕',bg=RD,col=W,b=0,d=.78)),
 (7, tx(80,660,920,'Did you know<br>that part?',110,Y) + emo(400,960,190,'💬',b=0,d=.4) + pill(240,1290,600,'Yes or no? Comment 👇',b=0,d=.55))])
# 06 story: bakery
R['06'] = ('story','',[
 (0, shop(420,640,600,"KOFI'S BAKERY",goods='🍞🥐',awn=GD,wall='#fbe3bd',fs=48) + who(70,840,480,shirt=W) + tx(80,390,920,'needs GH₵100,000',92,RD,a='stamp',b=0,d=.55) + pill(520,1140,440,'Second shop? 🏪',b=0,d=.8)),
 (1, tx(80,350,920,'OPTION 1',90,NV) + tx(80,470,920,'Borrow',120,RD,b=0,d=.3) + who(130,850,480,shirt=W,a='fade') + emo(620,820,240,'🏦',b=0,d=.45) + note(520,1150,240,b=0,d=.7,mv=[(1,.05,-190,-20,.8)])
   + pill(80,620,430,'✓ Keeps it all',bg=GR,col=W,b=1,d=.05) + pill(550,620,440,'✕ Must repay + interest',bg=RD,col=W,size=40,b=1,d=.45) + pill(250,730,580,'even in a bad month 😓',bg=W,b=1,d=.8)),
 (3, tx(80,350,920,'OPTION 2',90,NV) + tx(80,470,920,'Sell shares',120,GR,b=0,d=.35) + who(90,850,480,shirt=W,a='fade') + grid(560,850,380,5,5,8,col=GD,off='#9c6b34',b=0,d=.5)
   + pill(80,620,430,'✓ No repayment',bg=GR,col=W,b=1,d=.02) + pill(550,620,440,'👥 Now has co-owners',bg=NV,col=W,size=40,b=1,d=.35) + pill(300,730,480,'💰 share  +  🗳️ vote',bg=W,b=1,d=.7) + pill(560,1230,400,'Part sold',size=40,b=1,d=.4)),
 (5, tx(80,360,920,'IPO',260,GR,a='stamp',b=0,d=.72) + tx(80,680,920,'Initial Public Offering',62,NV,'Oswald',b=0,d=.82) + ''.join(emo(110+i*300,890,200,e,b=0,d=.1+i*.12) for i,e in enumerate('🏢🏭🏬')) + pill(180,1180,720,'First sale of shares to the public',bg=NV,col=W,b=0,d=.5)),
 (6, tx(80,370,920,'Before any IPO, ask:',66,NV,'Oswald') + card(90,500,900,330,tx(40,50,820,'What will they use<br>the money for?',74,GR,b=0,d=.45),b=0,d=.35) + who(370,850,480,shirt=GD,girl=True,wave=True,b=0,d=.2,a='up')),
 (7, tx(80,370,920,'You are Kofi.',90,NV) + pill(100,540,410,'1. Take the loan',bg=RD,col=W,h=130,size=52,b=0,d=.3) + pill(570,540,410,'2. Sell shares',bg=GR,col=W,h=130,size=52,b=0,d=.5) + who(370,850,480,shirt=W,mood='wow') + pill(330,730,420,'Comment 1 or 2 👇',b=0,d=.75))])
# 07 panel
def head(t,c,e): return emo(90,540,110,e) + tx(250,560,740,t,76,c,al='left')
R['07'] = ('panel','3 places for<br>your money',[
 (0, ''.join(card(70+i*320,620,300,460,emo(65,50,130,e)+tx(0,260,300,n,48,c),bg='#f2f5fa',b=0,d=[0,.2,.4][i]) for i,(e,n,c) in enumerate([('🏦','Savings<br>account',NV),('📜','Treasury<br>bill',GR),('📈','Shares',RD)])) + pill(290,1160,500,'What is the difference?',b=0,d=.7)),
 (1, head('Savings account',NV,'🏦') + pill(100,760,880,'✓ Easy to take your money out',bg='#e4f3ed',col=GR,h=120,size=52,b=0,d=.4,a='left') + pill(100,920,880,'↓ Interest is usually low',bg='#fbe9e7',col=RD,h=120,size=52,b=0,d=.7,a='left')),
 (2, head('Treasury bill',GR,'📜') + tx(90,680,900,'You lend money to government',50,'#444','Oswald',b=0,d=.12) + ''.join(bar(210+i*400,1170,230,h,c,l,NV,60,b=i,d=.55 if i==0 else .1) for i,(h,c,l) in enumerate([(150,'#8fb8e8','4.8%'),(310,GR,'9.9%')])) + tx(170,1185,310,'91 days',46,NV,'Oswald') + tx(570,1185,310,'364 days',46,NV,'Oswald') + tx(90,1250,900,'Yearly rates, 21 Dec 2026 auction. Source: Bank of Ghana.',27,'#555','Space Grotesk',a='fade') + pill(90,790,360,'Known up front ✓',size=40,b=1,d=.6)),
 (4, head('Shares',RD,'📈') + pill(100,720,430,'No fixed rate',bg=NV,col=W,b=0,d=.45) + pill(550,720,430,'No promise',bg=NV,col=W,b=0,d=.7) + line(120,860,840,330,[(0,.4),(.2,.6),(.35,.95),(.5,.7),(.65,.75),(.8,.3),(1,.1)],RD,11,b=1,d=0,len=2.4) + el(120,1058,840,6,'',a='wide',b=1,d=.4,style='background:#999') + tx(90,1075,330,'what you paid',36,'#555','Oswald',b=1,d=.5) + tx(90,1250,900,'Illustration, not a real share.',25,'#555','Space Grotesk',a='fade')),
 (6, tx(90,560,900,'Match money to the job',68,NV) + ''.join(pill(90,700+i*150,900,t,bg=c,col=W,h=124,size=48,a='left',b=0,d=.1+i*.2) for i,(t,c) in enumerate([('🚨 Emergency  →  savings',NV),('📅 A set date  →  T-bill',GR),('🌳 Many years  →  can include shares',RD)]))),
 (7, tx(90,590,900,'Which one do<br>you use now?',92,NV) + ''.join(emo(170+i*270,860,160,e,b=0,d=.25+i*.12) for i,e in enumerate('🏦📜📈')) + pill(290,1130,500,'Tell me below 👇',b=0,d=.65))])
# 09 chat Q&A
def bub(y,t,me=False,h=150,w=720,**k):
    return el(1000-w if me else 80,y,w,h,t,style=f"background:{'#c9f2b9' if me else W};border-radius:34px;{'border-bottom-right-radius' if me else 'border-top-left-radius'}:6px;padding:26px 34px;font:500 50px/1.18 'Oswald';color:{NV};box-shadow:0 6px 14px rgba(0,0,0,.14)",a='right' if me else 'left',**k)
top = el(0,270,1080,130,f'<div style="position:absolute;left:80px;top:18px;width:94px;height:94px;border-radius:50%;background:#fff;font:400 40px/94px Archivo Black;text-align:center;color:{GR}">?</div><div style="position:absolute;left:200px;top:32px;font:600 52px Oswald;color:#fff">Beginner questions</div>',a='fade',style=f'background:{GR}')
def doc(x,y,w,h,title,rows,**k): return card(x,y,w,h,f'<div style="height:78px;background:{NV};border-radius:28px 28px 0 0;color:#fff;font:400 38px/78px Archivo Black;text-align:center">{title}</div>'+''.join(f'<div style="display:flex;justify-content:space-between;padding:13px 40px 0;font:500 44px/1.2 Oswald;color:{NV}"><span style="color:#667">{a}</span><b>{b}</b></div>' for a,b in rows),**k)
R['09'] = ('chat','',[
 (0, top + bub(470,'I bought shares. 🎉',me=True,h=112,w=480) + bub(610,'So where is my<br><b>certificate?!</b> 😰',me=True,h=175,w=520,b=0,d=.4) + who(110,880,480,shirt='#3b6fb5',mood='wow') + emo(560,900,240,'📄',b=0,d=.55) + tx(540,860,330,'?',300,RD,a='stamp',b=0,d=.75)),
 (1, top + bub(450,'Good question! 👏',h=112,w=480) + bub(590,'Your shares are <b>electronic</b> now.',h=112,w=700,b=0,d=.2) + card(290,760,500,560,f'<div style="position:absolute;inset:18px;border-radius:18px;background:#f1f6ef"></div>'+tx(0,60,500,'DEPOSITORY<br>ACCOUNT',44,GR)+emo(180,190,110,'🔐')+tx(0,360,500,'Your name',44,NV,'Oswald')+tx(0,430,500,'Your shares',44,NV,'Oswald'),a='up',b=0,d=.45,bg=NV)),
 (2, top + bub(450,'Ask your broker for this 👇',h=112,w=620) + doc(150,620,780,440,'CONTRACT NOTE',[('Date','11 Jan 2027'),('Shares','100'),('Price','GH₵2.00'),('Fees','as charged')],a='up',b=0,d=.2) + pill(250,1110,580,'Example only',bg=W,size=36,h=64,b=0,d=.4)),
 (3, top + bub(450,'Then comes <b>settlement</b> ⏳',h=112,w=680) + ''.join(card(90+i*232,680,200,240,tx(0,30,200,a,40,W if i==3 else NV,'Oswald')+tx(0,95,200,c,76,W if i==3 else GR),bg=GR if i==3 else W,b=0,d=.25+i*.15) for i,(a,c) in enumerate([('Trade','0'),('Day','1'),('Day','2'),('Day','3')])) + pill(190,990,700,'3 working days after the trade',b=0,d=.85) + tx(90,1110,900,'Source: CSD operational procedures, 2025',28,'#445','Space Grotesk',a='fade')),
 (4, top + bub(450,'Keep these two safe:',h=112,w=520) + doc(90,640,430,380,'NOTE',[('✓','Contract'),('','note')],b=0,d=.35,a='left') + doc(560,640,430,380,'STATEMENT',[('✓','Depository'),('','statement')],b=0,d=.65,a='right') + who(400,960,380,shirt=GR,a='up',b=0,d=.2)),
 (5, top + bub(450,'No note? No statement?',h=112,w=560) + tx(80,620,920,'🚩 RED FLAG',104,RD,a='stamp',b=0,d=.75) + who(110,850,480,shirt=NV,mood='wow') + note(420,950,220,b=0,d=.15,mv=[(0,.25,330,-60,.9)]) + pill(560,1180,430,'Stop. Ask questions.',bg=RD,col=W,b=0,d=.9)),
 (6, top + bub(450,'Save this for your first share 🔖',h=112,w=740,me=True) + who(120,760,520,shirt=GR,wave=True) + who(590,760,520,shirt=GD,girl=True,b=0,d=.2,a='up') + pill(290,650,500,'Follow for daily lessons',b=0,d=.55))])
# 11 city: tomatoes
def crowd(n,x0,dx,y,h,**k): return ''.join(who(x0+i*dx,y,h,shirt=['#3b6fb5',GD,RD,GR,'#7a4a9c'][i%5],girl=i%2==1,b=k.get('b',0),d=k.get('d',0)+i*.07,a='up') for i in range(n))
R['11'] = ('city','',[
 (0, emo(330,560,300,'🍅') + tx(620,560,360,'?',330,RD) + pill(220,1010,640,'Share price fell. Why?',b=0,d=.1) + stall(390,1070,'🍅','',b=0,d=.6)),
 (1, stall(390,820,'🍅','1 LEFT',a='fade') + crowd(2,30,170,900,330) + crowd(2,650,180,900,330,d=.15) + tx(190,560,700,'▲ PRICE UP',84,'#5fe08a',a='up',b=0,d=.65) + pill(270,1270,540,'Few goods, many buyers',b=0,d=.35)),
 (2, stall(40,820,'🍅🍅','FRESH',a='fade') + stall(390,820,'🍅🍅','CHEAP',b=0,d=.08) + stall(740,820,'🍅🍅','SALE',b=0,d=.16) + tx(140,560,800,'▼ PRICE DOWN',84,'#ff6b5e',a='down',b=0,d=.45) + pill(250,1270,580,'Many goods, few buyers',b=0,d=.3) + pill(300,720,480,'Same with shares',bg=W,b=0,d=.8)),
 (3, ''.join(pill(130+(i%2)*420,600+(i//2)*170,400,t,bg=c,col=NV if c!=RD else W,h=130,size=44,b=0,d=.2+i*.15) for i,(t,c) in enumerate([('📊 Results',W),('💰 Dividend news',W),('🏦 Interest rates',W),('🌍 The economy',W),('👂 Rumours!',RD)])) + who(620,960,400,shirt=GR,mood='wow',a='up',b=0,d=.1)),
 (4, line(100,600,880,420,[(0,.1),(.3,.3),(.5,.5),(.75,.75),(1,1)],'#5fe08a',14,b=0,d=.1,out=(1,.05)) + pill(120,600,360,'Price ▲',bg='#5fe08a',b=0,d=.3,out=(1,.05)) + line(100,600,880,420,[(0,1),(.3,.8),(.5,.5),(.75,.35),(1,.1)],'#ff6b5e',14,b=1,d=.05) + pill(620,600,360,'Price ▼',bg='#ff6b5e',col=W,b=1,d=.2) + shop(330,1010,420,'THE BUSINESS',goods='🏭',a='fade',fs=50) + pill(280,1340,520,'Business: no change',bg=W,b=0,d=.65,out=(1,.05)) + pill(280,1340,520,'Business: still fine',bg=W,b=1,d=.6)),
 (6, card(90,580,900,230,tx(0,40,900,'What is the price?',72,'#99a')+el(120,80,660,10,'',a='wide',b=0,d=.3,style=f'background:{RD}'),a='left') + card(90,870,900,330,tx(30,50,840,'What changed in<br>the business?',88,GR,b=0,d=.55),b=0,d=.5)),
 (7, who(120,760,560,shirt='#3b6fb5',mood='wow') + svg(600,720,320,560,f'<rect width="320" height="560" rx="40" fill="#0c1330"/><rect x="18" y="26" width="284" height="508" rx="24" fill="#fff"/><path d="M40,330 l50,-60 40,40 50,-90 40,50 60,-80" fill="none" stroke="{RD}" stroke-width="10"/><text x="160" y="110" text-anchor="middle" font-size="60">⏰</text>',b=0,d=.2,a='right') + pill(200,1330,680,'Send to that friend 👇',b=0,d=.55))])
# 12 notebook maths
R['12'] = ('note','What does a dividend<br>really pay?',[
 (0, row(2,'Let us calculate it.',GR,70,b=0,d=.55) + emo(690,640,170,'💰') + tx(180,900,800,'Example numbers only',48,'#888',HV,'left',a='fade')),
 (1, row(1,'My shares  =  500',b=0,d=.2) + row(2,'Dividend  =  GH₵0.10 per share',b=1,d=.2) + row(3,'500 × 0.10  =  GH₵50',b=2,d=.15,size=70) + row(4,'Tax (8%)  =  – GH₵4',RD,b=3,d=.45) + row(6,'I receive  =  GH₵46',GR,86,b=4,d=.1) + el(180,1000,640,8,'',a='wide',b=3,d=.9,style=f'background:{NV}') + el(545,985,240,125,'',a='pop',b=4,d=.55,style=f'border:7px solid {RD};border-radius:50%')),
 (6, row(1,'I paid: 500 × GH₵2  =  GH₵1,000',b=0,d=.1) + row(2,'I received: GH₵46',b=0,d=.45) + row(4,'46 ÷ 1,000  =  4.6%',GR,92,b=0,d=.65,x=180) + row(6,'after tax, from this dividend',NV,54,b=0,d=.85)),
 (7, row(1,'Remember:',RD,72) + row(2,'✗  No company must pay',b=0,d=.1) + row(3,'↓  Profit drops → it can be cut',b=0,d=.45) + row(4,'✗  Or cancelled',b=0,d=.8)),
 (8, row(2,'Try it with your numbers:',GR,68,b=0,d=.1) + row(4,'shares × dividend – 8% tax',NV,72,b=0,d=.4) + emo(700,1020,160,'🔖',b=0,d=.7))])
# 14 quick lesson
def full(c,h,**k): return el(0,0,1080,1920,h,a='fade',len=.05,style=f'background:{c}',**k)
def big(y,t,s,c=W,**k): return tx(60,y,960,t,s,c,**k)
R['14'] = ('quick','',[
 (0, full(RD, big(480,'“DOUBLE<br>BY TOMORROW!”',118) + emo(400,860,210,'🤥') ) + pill(290,1200,500,'Remember this rule',bg=W,b=0,d=.65)),
 (1, full(NV, big(560,'ONE DAY.',150,Y)+big(780,'ONE LIMIT.',150,W,b=0,d=.55))),
 (2, full(GR, big(520,'+10%',250,W,a='up',b=0,d=.5)+el(140,860,800,10,'',a='wide',b=0,d=.2,style='background:#fff')+big(900,'–10%',250,'#ffd3cf',a='down',b=0,d=.7)) + tx(60,1250,960,'Shares priced GH₵0.10 or more. Normal trading.',36,W,'Space Grotesk',a='fade')),
 (3, full('#3b2a7a', big(440,'Today',60,W,font='Oswald')+big(520,'GH₵5.00',150,Y)+big(720,'↓',110,W,b=0,d=.35)+big(860,'GH₵5.50 max',125,W,b=0,d=.45)) + big(1090,'GH₵10',150,'#bbb',b=0,d=.75) + el(290,1180,500,18,'',a='wide',b=0,d=.88,style=f'background:{RD}')),
 (4, full(RD, big(440,'It works both ways',64,W,font='Oswald')+line(140,600,800,520,[(0,1),(.32,1),(.34,.68),(.65,.68),(.67,.38),(1,.38)],W,20,b=0,d=.2,len=2.6)+pill(560,640,400,'GH₵4.50 today',bg=W,b=0,d=.5)+pill(180,1000,400,'and again ▼',bg=W,b=0,d=.85))),
 (5, full(Y, emo(370,480,260,'🐢')+big(870,'Time to<br>THINK',170,NV,b=0,d=.5))),
 (6, full(NV, big(500,'“I will double<br>your money”',92,W,font='Oswald')+big(780,'NO.',330,RD,a='stamp',b=0,d=.7))),
 (7, full(GR, big(540,'Send this to<br>the family<br>group',130,W)+emo(420,1030,190,'📲',b=0,d=.4)))])
# 15 panel: price line
def tbl(hi=None):
    c=[('TICKER','SMPL'),('PREV CLOSE','2.00'),('CLOSE','2.10'),('CHANGE','+0.10'),('VOLUME','300')]
    s=''
    for i,(a,v) in enumerate(c):
        on = i==hi; s += el(50+i*197,560,190,230,f'<div style="font:600 32px/70px Oswald;color:{W if not on else NV};background:{NV if not on else Y};border-radius:14px 14px 0 0;text-align:center">{a}</div><div style="font:400 52px/150px Archivo Black,Oswald;color:{GR if i==3 else NV};text-align:center">{v}</div>',a='fade' if hi is not None else 'up',b=0,d=0,len=.3,style=f'background:{"#fff6d8" if on else "#f0f4fa"};border-radius:14px;{"box-shadow:0 0 0 8px "+Y if on else ""}')
    return s + tx(60,1255,960,'“SMPL” is a made up company, for learning only.',28,'#667','Space Grotesk',a='fade')
def exp(t,sub,c=NV,s=84): return tx(70,870,940,t,s,c,b=0,d=.08) + tx(70,1010,940,sub,54,'#445','Oswald',b=0,d=.3)
R['15'] = ('panel','How to read a<br>share price',[
 (0, tbl() + tx(70,900,940,'Confusing? 😵‍💫',90,RD,b=0,d=.2)),
 (1, tbl(0)+exp('Ticker','The company’s short name')),
 (2, tbl(1)+exp('Previous close: GH₵2.00','Price at the end of the last trading day',s=66)),
 (3, tbl(2)+exp('Close: GH₵2.10','Where the price ended today')),
 (4, tbl(3)+exp('+GH₵0.10 = +5%','0.10 ÷ 2.00 = 5%',GR)),
 (5, tbl(4)+exp('Volume: 300','Shares that changed hands today')),
 (6, tbl(4)+who(100,850,390,shirt=GD,girl=True,mood='wow')+tx(400,880,620,'Few people trading?',56,NV,'Oswald',b=0,d=.35)+tx(400,970,620,'You may wait<br>to sell ⏳',80,RD,b=0,d=.7)),
 (7, tx(70,580,940,'Price',110,'#99a')+tx(70,740,940,'+',110,NV,b=0,d=.35)+tx(70,890,940,'VOLUME',160,GR,a='stamp',b=0,d=.65)),
 (8, tbl()+tx(70,880,940,'Now read a real one',80,GR,b=0,d=.4)+pill(290,1060,500,'Save this 🔖',b=0,d=.6))])
# 16 myth vs fact
def claim(n,t): return tx(80,300,920,f'MYTH OR FACT?  {n}/3',56,Y,'Oswald') + card(80,420,920,270,tx(30,45,860,t,74,NV))
def timer(b=0): return ''.join(tx(390,820,300,str(3-i),260,W,b=b,d=.62+i*.13,out=(b,.73+i*.13)) for i in range(3))
def verdict(v,c,pts): return tx(80,270,920,v,190,c,a='stamp',b=0,d=0) + ''.join(pill(80,560+i*170,920,t,bg=W,h=140,size=50,a='left',b=0,d=.12+i*.27) for i,t in enumerate(pts))
R['16'] = ('myth','',[
 (0, claim(1,'“On the Ghana Stock<br>Exchange = safe”')+tx(80,860,440,'MYTH',110,'#ff8a80')+tx(560,860,440,'FACT',110,'#8df0b0')+emo(420,1020,180,'🤔')),
 (1, verdict('MYTH ✕','#ff8a80',['It met the rules to be traded','It must publish its results','It does NOT promise you profit'])+who(420,1050,300,shirt=GR,a='up',b=0,d=.5)),
 (2, claim(2,'“A low price is<br>a good deal”')+emo(420,900,230,'🏷️',b=0,d=.4)),
 (3, verdict('MYTH ✕','#ff8a80',['GH₵0.20 can still be too much','Price alone tells you little','Look at what the business earns'])),
 (4, claim(3,'“You can start with<br>just 1 share”')+tx(390,860,300,'1',330,Y,b=0,d=.5)),
 (5, verdict('FACT ✓','#8df0b0',['Shares can be bought in single units','Broker fees apply','Ask about fees before you buy'])+tx(80,1100,920,'Source: Ghana Stock Exchange FAQ',30,W,'Space Grotesk',a='fade')),
 (6, tx(80,440,920,'Your score?',120,Y)+''.join(pill(110+i*225,680,185,f'{i}/3',bg=W,h=170,size=80,b=0,d=.15+i*.1) for i in range(4))+who(400,900,420,shirt=GD,girl=True,wave=True)+emo(740,900,130,'💬',b=0,d=.6))])
# 18 notebook checklist
Q=[('Revenue','selling more than last year?'),('Profit','anything left after bills?'),('Debt','can it pay comfortably?'),('Cash flow','is real cash coming in?'),('Dividends','paid before? can it afford to?')]
def qrow(i,b): return tx(180,560+i*140-14,800,f'{i+1}. {Q[i][0]}',68,RD,HV,'left',a='write',lh=1.1,h=72,b=b,d=.03,len=.6,cls='wt') + tx(240,560+i*140+54,760,Q[i][1],50,NV,HV,'left',a='write',lh=1.1,h=60,b=b,d=.42,len=.8,cls='wt')
R['18'] = ('note','5 questions before<br>you buy any share',[
 (0, emo(420,640,240,'📖',b=0,d=0)+tx(180,960,800,'Open the annual report first',62,GR,HV,'center',a='write',b=0,d=.4,cls='wt')),
 (1, ''.join(qrow(i,i) for i in range(5)) + ''.join(tx(860,560+i*140-6,130,'✓',100,GR,HV,b=5,d=.1+i*.12) for i in range(5)) + pill(300,1262,480,'Check 3 years or more',b=5,d=.72)),
 (7, tx(180,640,800,'Save this checklist 🔖',76,GR,HV,'center',a='write',b=0,d=0,cls='wt')+tx(180,800,800,'Which one is new to you?',68,NV,HV,'center',a='write',b=0,d=.4,cls='wt')+''.join(tx(180+i*160,960,150,str(i+1),110,RD,HV,b=0,d=.55+i*.07) for i in range(5)))])
# 20 company report
def blk(y,w,c,l,v,b,d,tc=W): return el((1080-w)//2,y,w,150,f'<div style="display:flex;justify-content:space-between;align-items:center;height:150px;padding:0 44px"><span style="font:600 50px Oswald">{l}</span><b style="font:400 {60 if w>640 else 48}px Archivo Black,Oswald;white-space:nowrap">{v}</b></div>',a='up',b=b,d=d,style=f'background:{c};color:{tc};border-radius:20px;box-shadow:0 10px 26px rgba(0,0,0,.35)')
src=tx(60,1262,960,'Source: Scancom PLC (MTN Ghana), 2025 annual report',28,'#d6e6d9','Space Grotesk',a='fade')
R['20'] = ('firm','',[
 (0, card(280,420,520,680,f'<div style="position:absolute;left:0;top:0;bottom:0;width:26px;background:{Y};border-radius:28px 0 0 28px"></div>'+tx(40,90,460,'ANNUAL<br>REPORT',84,NV)+tx(40,330,460,'2025',130,GR)+emo(195,500,100,'📊'))+pill(290,1140,500,'1 share. What did it earn?',size=42,b=0,d=.45)+src),
 (1, tx(60,300,960,'Year 2025',64,Y,'Oswald')+blk(400,960,'#2F8F6E','Revenue','GH₵24.4bn',0,.2)+tx(60,560,960,'money from sales and services',40,W,'Oswald',b=0,d=.6)+blk(660,700,Y,'Profit','GH₵7.8bn',1,.3,NV)+tx(60,820,960,'left after costs and tax',40,W,'Oswald',b=1,d=.05)+grid(420,900,240,12,12,144,col=Y,b=2,d=.1)+tx(60,1145,960,'÷ all the shares',46,W,'Oswald',b=2,d=.25)+src),
 (3, tx(60,330,960,'Earnings per share',70,W)+coin(340,460,400,'₵',a='spin',b=0,d=.35)+tx(60,900,960,'59 pesewas',110,Y,b=0,d=.55)+tx(60,1050,960,'“EPS”: profit for each share',50,W,'Oswald',b=0,d=.8)+src),
 (4, tx(60,310,960,'Where did the 59p go?',64,W)+bar(250,1080,260,480,Y,'48p',Y,76,b=0,d=.3)+tx(200,1100,360,'dividends',50,W,'Oswald',b=0,d=.4)+bar(590,1080,260,110,'#7fc99a','11p','#7fc99a',76,b=1,d=.15)+tx(540,1100,360,'stayed in business',50,W,'Oswald',b=1,d=.3)+tx(60,1190,960,'Dividends shown before 8% tax. Figures rounded.',30,W,'Space Grotesk',a='fade')+src),
 (6, tx(60,360,960,'Last year’s story',100,W)+emo(400,520,220,'🕰️')+pill(140,860,800,'✕ Cannot predict next year',bg=RD,col=W,h=120,size=54,a='left',b=0,d=.35)+pill(140,1010,800,'✕ Not a reason to buy or sell',bg=RD,col=W,h=120,size=54,a='left',b=0,d=.65)+src),
 (7, ''.join(pill(140,380+i*190,800,t,bg=c,col=NV if c==Y else W,h=150,size=62,a='left',b=0,d=.05+i*.12) for i,(t,c) in enumerate([('Revenue','#2F8F6E'),('Profit',Y),('Earnings per share','#3b6fb5'),('Dividends','#7a4a9c')]))+pill(240,1160,600,'Which word was new? 👇',bg=W,b=0,d=.7))])
# 21 presenter (animated)
def host(mood='happy',wave=False,b=0): return who(330,850,560,shirt=GR,mood=mood,wave=wave,a='fade') + el(120,1290,840,120,'',a='fade',style='background:linear-gradient(#8a5a2e,#6a4220);border-radius:16px 16px 0 0') + svg(730,1130,110,190,f'<rect x="46" y="70" width="14" height="110" fill="#222"/><rect x="26" y="0" width="54" height="86" rx="27" fill="#444"/><rect x="10" y="176" width="86" height="12" fill="#222"/>',a='fade')
def comp(x,n,p,e,pe,b,c): return card(x,290,440,520,f'<div style="height:96px;background:{c};border-radius:28px 28px 0 0;color:#fff;font:400 48px/96px Archivo Black,Oswald;text-align:center">Company {n}</div>'+tx(0,125,440,f'Price: {p}',52,NV,'Oswald')+tx(0,205,440,f'Earns: {e}',52,NV,'Oswald',b=b,d=.35)+tx(0,300,440,f'P/E {pe}',96,c,a='stamp',b=b,d=.72),b=b,d=0)
R['21'] = ('talk','',[
 (0, host()+card(190,300,700,460,tx(0,50,700,'1 SHARE',56,'#667','Oswald')+tx(0,130,700,'GH₵6',190,NV)+tx(0,360,700,'Cheap or expensive?',54,RD,'Oswald',b=0,d=.3))),
 (1, host()+card(110,300,860,460,tx(0,40,860,'P/E RATIO',90,GR)+tx(0,190,860,'Price',80,NV,b=0,d=.45)+el(180,300,500,8,'',a='wide',b=0,d=.6,style=f'background:{NV}')+tx(0,325,860,'Earnings per share',70,NV,b=0,d=.65))),
 (2, host()+comp(80,'A','GH₵6','GH₵1','6',0,GR)+comp(560,'B','GH₵2','GH₵0.10','20',1,RD)),
 (4, host(mood='wow')+card(110,300,860,440,tx(0,40,860,'Looks cheaper: B',66,'#667','Oswald')+tx(0,150,860,'Costs more for<br>what it earns: B',88,RD,b=0,d=.5))),
 (5, host()+card(110,300,860,440,tx(0,40,860,'Low P/E: not always good',56,NV)+emo(350,130,130,'⚠️',b=0,d=.35)+tx(0,350,860,'People may expect trouble',52,RD,'Oswald',b=0,d=.65))),
 (6, host(wave=True)+pill(110,330,860,'✓ Compare similar businesses',bg=W,h=140,size=56,a='left',b=0,d=.1)+pill(110,510,860,'✓ Always ask WHY',bg=Y,h=140,size=56,a='left',b=0,d=.65)),
 (7, host(wave=True)+card(190,320,700,380,tx(0,50,700,'P/E = price ÷ EPS',68,GR)+emo(265,170,130,'🔖',b=0,d=.2))+tx(60,760,960,'Company A and B are made up examples.',30,W,'Space Grotesk',a='fade'))])
# 23 story: profit no cash
R['23'] = ('sketch','',[
 (0, shop(420,640,600,"AMA'S SHOP",goods='🥫🧴') + who(70,840,480,shirt=GD,girl=True,mood='sad') + tx(60,330,960,'Profit: GH₵3,000',96,GR) + tx(60,460,960,'Rent: can’t pay',96,RD,a='stamp',b=0,d=.6)),
 (1, shop(420,640,600,"AMA'S SHOP",goods='🥫🧴',a='fade') + who(70,840,480,shirt=GD,girl=True) + ''.join(emo(420+i*150,1050,120,e,b=0,d=.05+i*.12,mv=[(0,.3+i*.12,700,40,.9)]) for i,e in enumerate('🍚🧼🥫')) + pill(290,440,500,'On paper: good 📈',bg=GR,col=W,size=52,h=110,b=0,d=.6)),
 (2, card(170,340,740,760,tx(0,40,740,'CREDIT BOOK',66,RD)+''.join(tx(60,170+i*130,640,t,56,NV,HV,'left',a='write',b=0,d=.25+i*.2,cls='wt') for i,t in enumerate(['Mr Mensah: pay Friday','Auntie: month end','Everybody: “I’m coming”']))+tx(0,600,740,'OWING',110,RD,a='stamp',b=0,d=.85),bg='#fffdf3',a='down') + who(40,960,360,shirt=GD,girl=True,mood='sad',a='fade')),
 (3, tx(60,350,470,'On paper',56,NV,'Oswald')+tx(550,350,470,'In the drawer',56,NV,'Oswald',b=0,d=.45)+bar(170,1150,250,600,GR,'GH₵3,000',GR,56,b=0,d=.05)+bar(660,1150,250,80,RD,'GH₵400',RD,56,b=0,d=.5)),
 (4, emo(130,560,330,'🏢')+pill(80,1000,430,'Profit reported ✓',bg=GR,col=W,b=0,d=.4)+emo(640,600,260,'💸',b=0,d=.65)+pill(570,1000,430,'Cash: not yet',bg=RD,col=W,b=0,d=.72)+tx(60,370,960,'Big companies too',86,NV)),
 (5, tx(60,340,960,'CASH FLOW STATEMENT',70,NV)+card(110,480,860,560,tx(60,60,740,'💵 Cash in',72,GR,al='left',a='left',b=0,d=.5)+tx(60,220,740,'💸 Cash out',72,RD,al='left',a='left',b=0,d=.75)+el(60,350,740,8,'',a='wide',b=0,d=.85,style=f'background:{NV}')+tx(60,390,740,'= what really stayed',64,NV,al='left',b=0,d=.9))),
 (6, tx(60,420,960,'Profit = earned',100,GR)+tx(60,620,960,'Cash = pays the bills',74,RD,b=0,d=.5)+who(380,820,500,shirt=GD,girl=True)),
 (7, tx(60,370,960,'Customers buying<br>on credit?',96,NV)+who(100,840,480,shirt=GD,girl=True,wave=True)+who(620,840,480,shirt='#3b6fb5',b=0,d=.3)+pill(260,680,560,'How do you handle it? 👇',b=0,d=.55))])
# 25 sim: panic or plan
def side(x,n,shirt,girl,mood,val,col,b=0,d=.2,status='',sc=NV): return el(x,330,450,980,'',a='fade',style='background:#fff;border-radius:34px;box-shadow:0 10px 26px rgba(20,32,58,.15)')+tx(x,355,450,n,64,NV,a='fade')+who(x+85,440,390,shirt=shirt,girl=girl,mood=mood,a='fade')+tx(x,870,450,val,72,col,b=b,d=d)+(pill(x+35,1010,380,status,bg=sc,col=W,size=42,b=b,d=min(.95,d+.2)) if status else '')
def duo(a,b_): return side(70,'KOJO','#3b6fb5',False,*a)+side(560,'ABENA',GD,True,*b_)
R['25'] = ('sim','',[
 (0, duo(('happy','GH₵1,000',NV,0,0),('happy','GH₵1,000',NV,0,0))+pill(105,1010,380,'Panicked',bg=RD,col=W,b=0,d=.5)+pill(595,1010,380,'Had a plan',bg=GR,col=W,b=0,d=.75)),
 (1, duo(('happy','GH₵1,000',NV,0,.2,'500 shares'),('happy','GH₵1,000',NV,0,.2,'500 shares'))+tx(70,1175,940,'at GH₵2.00 each',56,NV,'Oswald',b=0,d=.5)),
 (2, line(90,360,900,560,[(0,.95),(.2,.88),(.4,.65),(.6,.55),(.8,.25),(1,.12)],RD,16,b=0,d=.1,len=2.2)+pill(80,460,280,'GH₵2.00',bg=NV,col=W)+pill(680,640,300,'GH₵1.40',bg=RD,col=W,b=0,d=.4)+tx(70,1000,940,'Both: –GH₵300',110,RD,a='stamp',b=0,d=.75)+tx(70,1160,940,'Month 3',50,NV,'Oswald')),
 (3, duo(('sad','GH₵700',RD,0,.45,'SOLD. Loss is real',RD),('happy','GH₵700',NV,0,0,'Holding',NV))),
 (4, duo(('sad','GH₵700',RD,0,0),('happy','GH₵700',NV,0,0))+pill(595,1010,380,'📖 Business healthy?',bg=GR,col=W,size=40,b=0,d=.1)+pill(595,1110,380,'✓ Money not needed',bg=GR,col=W,size=40,b=0,d=.55)+pill(105,1010,380,'Out',bg=RD,col=W,a='fade')),
 (5, duo(('sad','GH₵700',RD,0,0),('happy','GH₵1,100',GR,0,.6,'500 × GH₵2.20',GR))+pill(105,1010,380,'Out',bg=RD,col=W,a='fade')+tx(70,1160,940,'One year later',50,NV,'Oswald',b=0,d=0)),
 (6, line(90,360,900,640,[(0,.95),(.2,.7),(.4,.6),(.6,.35),(.8,.2),(1,.02)],RD,16,b=0,d=.15,len=2)+tx(70,400,940,'Or down here…',84,RD,b=0,d=.1,extra='padding-left:330px;')+pill(170,1080,740,'Some shares never recover',bg=RD,col=W,h=120,size=56,b=0,d=.65)),
 (7, tx(70,420,940,'“Never sell”',100,'#99a')+el(200,475,680,14,'',a='wide',b=0,d=.35,style=f'background:{RD}')+tx(70,680,940,'FACTS',190,GR,a='stamp',b=0,d=.65)+tx(70,920,940,'not FEAR',150,RD,b=0,d=.85)),
 (8, duo(('sad','Sell?',RD,0,0),('happy','Wait?',GR,0,.2))+tx(70,1140,940,'What would you do? 👇',66,NV,b=0,d=.4))])
# 27 story: school fees
R['27'] = ('story','',[
 (0, svg(440,660,580,560,f'<rect x="20" y="180" width="540" height="370" fill="#f7e6c4"/><path d="M0,190 L290,40 L580,190z" fill="{RD}"/><rect x="200" y="205" width="180" height="60" fill="{NV}"/><text x="290" y="248" text-anchor="middle" font-family="Archivo Black" font-size="38" fill="#fff">SCHOOL</text>'+''.join(f'<rect x="{70+i*330}" y="290" width="110" height="110" fill="#9fd0ea" stroke="#fff" stroke-width="8"/>' for i in range(2))+'<rect x="240" y="350" width="100" height="200" fill="#7a4a22"/>')+who(60,840,480,shirt='#3b6fb5')+tx(60,320,960,'SCHOOL FEES ➜ SHARES',62,RD)+pill(260,460,560,'School reopens in 6 weeks ⏰',b=0,d=.55)),
 (1, who(330,800,520,shirt='#3b6fb5')+''.join(pill(70+i*325,430,295,t,bg=c,col=W,h=120,size=48,b=0,d=.3+i*.2) for i,(t,c) in enumerate([('1. Buy',NV),('2. Sell',NV),('3. Profit 🎉',GR)]))+tx(60,300,960,'“Simple plan”',80,NV)),
 (2, tx(60,310,960,'WEEK 5',90,NV)+line(110,470,860,420,[(0,.9),(.2,.95),(.45,.7),(.7,.5),(1,.1)],RD,15,b=0,d=.1)+tx(60,560,500,'–15%',150,RD,a='stamp',b=0,d=.35)+pill(80,960,430,'GH₵2,000',bg=NV,col=W,size=60,h=120,b=0,d=.5)+pill(570,960,430,'GH₵1,700',bg=RD,col=W,size=60,h=120,b=0,d=.8)+tx(60,1110,960,'Example numbers',34,NV,'Space Grotesk',a='fade')),
 (3, who(80,840,480,shirt='#3b6fb5',mood='sad')+card(440,480,560,330,tx(0,40,560,'SELL ORDER',64,RD)+tx(0,150,560,'Waiting for a buyer…',50,NV,'Oswald',b=0,d=.45)+tx(0,220,560,'⏳',70,NV,b=0,d=.55),a='right')+emo(620,950,220,'🦗',b=0,d=.65)+tx(60,320,960,'Few buyers this week',76,NV,b=0,d=.35)),
 (4, tx(60,320,960,'Sale + 3 working days',70,NV)+''.join(card(80+i*235,460,210,220,tx(0,30,210,a,46,NV,'Oswald')+tx(0,100,210,c,66,RD if i==3 else GR),b=0,d=.1+i*.12) for i,(a,c) in enumerate([('Fri','sale'),('Mon','1'),('Tue','2'),('Wed','3')]))+pill(300,730,480,'Fees due: MONDAY',bg=RD,col=W,size=52,h=100,b=0,d=.75)+who(340,850,470,shirt='#3b6fb5',mood='sad')),
 (5, tx(60,430,960,'The share?  Not the problem.',64,NV,'Oswald')+tx(60,560,960,'TIMING.',170,RD,a='stamp',b=0,d=.6)+emo(410,830,250,'⏰',b=0,d=.65)),
 (6, tx(60,320,960,'Keep these close',86,NV)+''.join(card(70+i*320,470,300,380,emo(65,40,130,e)+tx(0,250,300,t,50,NV),b=0,d=.02+i*.17) for i,(e,t) in enumerate([('🏠','Rent'),('🎒','School<br>fees'),('🏥','Hospital')]))+who(380,870,450,shirt='#3b6fb5')),
 (7, tx(60,340,960,'Shares =',90,NV)+tx(60,470,960,'money you can leave<br>for YEARS',72,GR,b=0,d=.35)+emo(400,780,300,'🌳',b=0,d=.55)),
 (8, who(110,800,520,shirt='#3b6fb5')+who(600,800,520,shirt=GD,girl=True,b=0,d=.2)+tx(60,370,960,'Parents, listen',100,GR)+pill(290,570,500,'Send this 👇',b=0,d=.5))])
# 31 sim: mattress
def yr(n,v,h,b): return bar(130+n*290,1120,220,h,[GR,'#d08a2a',RD][n],v,[GR,'#a8690f',RD][n],62,b=b,d=.35)+tx(90+n*290,1140,300,['Year 1','Year 3','Year 5'][n],52,NV,'Oswald',b=b,d=.1)
R['31'] = ('sim','',[
 (0, svg(190,620,700,420,f'<rect x="0" y="180" width="700" height="150" rx="40" fill="#7fa7d6"/><rect x="0" y="230" width="700" height="100" rx="30" fill="#5d88bd"/><rect x="30" y="120" width="180" height="90" rx="36" fill="#fff"/><rect x="0" y="320" width="700" height="50" fill="#7a4a22"/><rect x="20" y="370" width="36" height="50" fill="#5b3517"/><rect x="644" y="370" width="36" height="50" fill="#5b3517"/>')+note(480,930,260,'1,000')+tx(70,360,940,'GH₵1,000<br>under the mattress',88,NV)+pill(280,1160,520,'5 years later… 👀',b=0,d=.45)),
 (1, tx(70,350,940,'Prices rose',70,NV,'Oswald')+tx(70,450,940,'5.4%',270,RD,a='up',b=0,d=.2)+tx(70,790,940,'in the year to November 2026',54,NV,'Oswald',b=0,d=.45)+pill(190,940,700,'Pretend it stays the same',bg=NV,col=W,h=110,size=52,b=0,d=.75)+tx(70,1180,940,'Source: Ghana Statistical Service',30,'#445','Space Grotesk',a='fade')),
 (2, tx(70,330,940,'What GH₵1,000 will buy',70,NV)+yr(0,'GH₵949',522,0)+yr(1,'GH₵854',470,1)+yr(2,'GH₵769',423,2)+pill(560,470,420,'No thief came 🥷✕',size=42,b=2,d=.6)+tx(70,1230,940,'At today’s prices. Calculation assumes 5.4% every year.',26,'#445','Space Grotesk',a='fade')),
 (5, tx(70,340,940,'Give each cedi a job',80,NV)+pill(80,520,920,'🚨 Savings: emergencies',bg=NV,col=W,h=160,size=60,a='left',b=0,d=.3)+pill(80,720,920,'📅 T-bills: a set date',bg=GR,col=W,h=160,size=60,a='left',b=0,d=.6)+pill(80,920,920,'🌳 Shares: years (you can lose)',bg=RD,col=W,h=160,size=60,a='left',b=1,d=.05)),
 (7, tx(70,340,940,'JANUARY ✓',130,GR)+tx(70,500,940,'Shares, from zero',66,NV,'Oswald')+who(90,700,520,shirt=GR,wave=True)+who(610,700,520,shirt=GD,girl=True,b=0,d=.15)+pill(180,1230,720,'Which lesson stayed with you? 👇',b=0,d=.5))])

# 10 sim: SSNIT months
def months(own,b=0,d=0,col=GR,miss=(),**k): return svg(140,560,800,640,''.join(f'<rect x="{(i%20)*40+3}" y="{(i//20)*68+3}" width="34" height="60" rx="7" fill="{RD if i in miss else (col if i<own else "#cfd9e3")}"/>' for i in range(180)),b=b,d=d,**k)
R['10'] = ('sim','',[
 (0, tx(70,340,940,'Your SSNIT record',88,NV)+card(200,500,680,520,tx(0,40,680,'LAST CHECKED',56,'#667','Oswald')+tx(0,150,680,'Never?',150,RD,a='stamp',b=0,d=.5),a='pop')+who(390,960,390,shirt='#3b6fb5',mood='wow',a='up',b=0,d=.2)),
 (1, tx(70,320,940,'180 months = 15 years',72,NV)+months(180,b=0,d=.3,a='wide',len=2.2)+pill(240,1200,600,'Monthly pension at 60 ✓',bg=GR,col=W,b=0,d=.75)+tx(70,440,940,'1 box = 1 month of contributions',40,NV,'Oswald',b=0,d=.2)),
 (2, tx(70,320,940,'Fewer than 180?',88,NV)+months(120,a='fade')+pill(130,1200,820,'Lump sum. Not a monthly pension.',bg=RD,col=W,b=0,d=.4)),
 (3, card(110,400,410,520,tx(0,40,410,'PAYSLIP',56,NV)+tx(0,160,410,'SSNIT',60,'#667','Oswald')+tx(0,250,410,'deducted ✓',60,GR,'Oswald',b=0,d=.2))+tx(520,560,60,'?',120,RD,b=0,d=.45)+card(590,400,410,520,tx(0,40,410,'SSNIT',56,GR)+tx(0,160,410,'received',60,'#667','Oswald')+tx(0,230,410,'?',170,RD,a='stamp',b=0,d=.55),b=0,d=.35,a='right')+tx(70,1030,940,'Don’t assume. CHECK.',84,RD,b=0,d=.8)),
 (4, tx(70,330,940,'Compare them',90,NV)+''.join(card(110+i*480,480,410,640,tx(0,30,410,h,46,c)+''.join(tx(50,120+j*95,310,f'{m}   ✓',52,NV,'Oswald','left',b=0,d=.35+j*.07,a='left') for j,m in enumerate(['Jan','Feb','Mar','Apr','May']) if not(i==1 and m=='Apr')),b=0,d=.05+i*.25) for i,(h,c) in enumerate([('PAYSLIPS',NV),('SSNIT',GR)]))+pill(610,885,370,'Apr missing!',bg=RD,col=W,b=0,d=.88)),
 (5, who(100,620,560,shirt='#3b6fb5',a='fade')+who(600,620,560,shirt=NV,b=0,d=.3,a='right')+tx(70,350,940,'Ask NOW',150,RD,a='stamp',b=0,d=.35)+pill(560,1200,440,'Employer / HR',bg=NV,col=W,b=0,d=.4)),
 (6, tx(70,350,940,'Check yours<br>this week',110,GR)+who(120,680,520,shirt='#3b6fb5',wave=True)+who(600,680,520,shirt=GD,girl=True,b=0,d=.2)+pill(180,1220,720,'Send to a new worker 👇',b=0,d=.55))])
# 17 story: land
plot=svg(120,760,840,420,f'<path d="M80,400 L200,60 L780,60 L840,400z" fill="#c98e4d" stroke="#fff" stroke-width="8" stroke-dasharray="26 16"/><text x="490" y="260" text-anchor="middle" font-size="110">🏗️</text>',a='fade')
# 24 presenter: elder
def elder(mood='happy',wave=False): return who(330,850,560,shirt='#7a4a9c',mood=mood,wave=wave,old=True,a='fade')+el(120,1290,840,120,'',a='fade',style='background:linear-gradient(#8a5a2e,#6a4220);border-radius:16px 16px 0 0')
def wish(n,big,sub,e): return elder()+card(100,290,880,520,tx(40,30,200,str(n),170,RD,al='left')+emo(620,40,150,e,b=0,d=.15)+tx(30,240,820,big,72,GR,b=0,d=.3)+tx(30,410,820,sub,46,'#445','Oswald',b=0,d=.65))
R['24'] = ('talk','',[
 (0, elder()+card(100,290,880,480,tx(0,50,880,'At 60, they say:',62,'#667','Oswald')+tx(0,150,880,'“I wish I knew<br>this at 22”',100,RD))),
 (1, wish(1,'Start small','don’t wait for big money','🌱')),(2, wish(2,'Emergency money','before helping everybody','🚨')),
 (3, wish(3,'Check my pension','while still working','📋')),(4, wish(4,'Track my money','where it comes from, where it goes','📒')),
 (5, wish(5,'Learn investing','before the “quick money” people come','📚')),
 (6, elder(wave=True)+card(100,290,880,480,tx(0,60,880,'Pick ONE',130,GR)+tx(0,250,880,'Start this month',80,NV,b=0,d=.6))),
 (7, elder(wave=True)+card(100,290,880,480,tx(0,50,880,'Ask an elder<br>at home',100,NV)+tx(0,330,880,'What would they add? 👇',64,RD,'Oswald',b=0,d=.45)))])
# 29 quick: next of kin
# 18 mind map (replaces the notebook version, 12 keeps the notebook)
MC=['#2fbf71','#f2b705','#ff6b5e','#38b6ff','#ff8fd0']
MN=[(50,310),(590,310),(50,900),(590,900),(320,1150)]
def branch(i,b,d=0,len=.5):
    x,y=MN[i]; ex,ey=x+220,(y+190 if y<700 else y+4); return svg(0,0,1080,1400,f'<path class="draw" pathLength="1" d="M540,720 C{540+(ex-540)*.2:.0f},{ey} {ex},{720+(ey-720)*.3:.0f} {ex},{ey}" fill="none" stroke="{MC[i]}" stroke-width="13" stroke-linecap="round" data-t="{b}:{d}" data-l="{len}"/>',a='fade',b=b,d=d,len=.05)
def mnode(i,b): x,y=MN[i]; return el(x,y,440,190,f'<div style="background:{MC[i]};color:#1c1140;border-radius:50px;font:400 {58 if len(Q[i][0])<9 else 52}px/100px Archivo Black,Oswald;text-align:center">{Q[i][0]}</div><div style="font:600 42px/1.15 Oswald;color:#fff;text-align:center;padding-top:14px">{["selling more this year?","anything left after bills?","can it pay comfortably?","is real cash coming in?","can it afford to pay?"][i]}</div>',b=b,d=.12)
def core(t='1 SHARE',e='📈',**k): return el(400,580,280,280,f'<div style="font-size:96px;line-height:1.25;margin-top:34px">{e}</div><div style="font:400 48px Archivo Black,Oswald">{t}</div>',style='background:#fff;color:#1c1140;border-radius:50%;text-align:center;box-shadow:0 0 0 16px rgba(255,255,255,.18)',**k)
R['18'] = ('mind','',[
 (0, tx(60,290,960,'Before you buy',90,W)+''.join(branch(i,0,.35+i*.08) for i in range(4))+core(a='fade')+''.join(tx(MN[i][0]+145,MN[i][1]+20 if i>1 else 420,150,'?',100,MC[i],b=0,d=.45+i*.08) for i in range(4))+pill(240,1190,600,'📖 Open the annual report',b=0,d=.3)),
 (1, ''.join(branch(i,i)+mnode(i,i) for i in range(5))+core(a='fade',out=(5,.5))+core('3 YEARS+','🗓️',b=5,d=.55)),
 (7, tx(60,340,960,'Save this map 🔖',96,W)+core('Which is new?','🤔')+''.join(el(110+i*180,1000,140,140,str(i+1),style=f'background:{MC[i]};color:#1c1140;border-radius:50%;font:400 76px/140px Archivo Black,Oswald;text-align:center',b=0,d=.35+i*.08) for i in range(5)))])
# 21 chalkboard
CY,CP,CG='#ffe27a','#ffb3ab','#a9f0c0'
def ck(y,t,s=90,c=W,**k): return tx(80,y,920,t,s,c,a=k.pop('a','write'),cls='wt',**k)
def crule(x,y,w,c=W,**k): return svg(x,y,w,14,f'<path d="M4,7 q{w/4},-7 {w/2},0 t{w/2-8},0" stroke="{c}" stroke-width="8" fill="none" stroke-linecap="round"/>',a='wide',**k)
def sumbox(x,n,p,e,r,b,c): return svg(x,320,440,860,f'<path d="M12,16 L428,8 L434,850 L8,844z" fill="none" stroke="{c}" stroke-width="7" stroke-linejoin="round"/>',a='fade',b=b,d=0)+tx(x,350,440,f'Company {n}',72,c,b=b,d=0)+tx(x,480,440,p,120,W,b=b,d=.12)+crule(x+70,640,300,b=b,d=.4)+tx(x,665,440,e,120,W,b=b,d=.4)+tx(x,860,440,'P/E =',76,c,b=b,d=.7)+tx(x,940,440,r,210,c,a='stamp',b=b,d=.78)
R['21'] = ('chalk','',[
 (0, tx(80,330,920,'1 share',100,CY,a='fade')+tx(80,450,920,'GH₵6',330,W,a='fade')+ck(930,'Expensive?',150,CP,b=0,d=.3)+svg(190,860,700,20,'<path d="M4,12 q170,-16 350,-2 t340,-2" stroke="#ffe27a" stroke-width="9" fill="none" stroke-linecap="round"/>',a='wide',b=0,d=.15)),
 (1, ck(330,'P/E ratio  =',130,CY,b=0,d=.1)+ck(580,'price',170,W,b=0,d=.45)+crule(200,810,680,b=0,d=.58)+ck(840,'earnings per share',130,W,b=0,d=.65)),
 (2, sumbox(80,'A','GH₵6','GH₵1','6',0,CG)+sumbox(560,'B','GH₵2','GH₵0.10','20',1,CP)),
 (4, ck(360,'Company B',150,CP,b=0,d=0)+ck(570,'looks cheaper…',120,W,b=0,d=.15)+ck(780,'but costs more for',110,CY,b=0,d=.5)+ck(920,'what it earns',110,CY,b=0,d=.72)+emo(450,1090,150,'😮',b=0,d=.6)),
 (5, ck(360,'Low P/E',170,W,b=0,d=0)+ck(600,'≠ always good',140,CP,b=0,d=.22)+emo(430,800,180,'⚠️',b=0,d=.5)+ck(1080,'People may expect trouble',96,CY,b=0,d=.65)),
 (6, ck(420,'✓ Compare similar',120,CG,b=0,d=.05)+ck(560,'businesses',120,CG,b=0,d=.3)+ck(820,'✓ Always ask',120,W,b=0,d=.6)+ck(960,'WHY',230,CY,b=0,d=.78)),
 (7, tx(80,360,920,'P/E = price ÷ earnings<br>per share',104,CY,a='fade')+ck(740,'Save this 🔖',160,W,b=0,d=.05)+ck(1010,'for your first annual report',86,CG,b=0,d=.45)+tx(80,1230,920,'A and B are made up examples',44,W,a='fade'))])

# 17 sketch: mutual fund pot
def pot(x,y,w,lvl=.5,**k): return svg(x,y,w,int(w*.8),f'<path d="M30,70 q-14,250 80,250 h180 q94,0 80,-250z" fill="#3a4a5e"/><ellipse cx="200" cy="70" rx="172" ry="42" fill="#222e3d"/><ellipse cx="200" cy="{74}" rx="150" ry="30" fill="{GD}" opacity="{lvl}"/><rect x="0" y="120" width="34" height="60" rx="14" fill="#222e3d"/><rect x="366" y="120" width="34" height="60" rx="14" fill="#222e3d"/>',vb='0 0 400 320',**k)
def ppl(b=0): return who(20,900,390,shirt='#3b6fb5',a='fade')+who(270,900,390,shirt=GD,girl=True,b=b,d=.35)+who(540,900,390,shirt=GR,b=b,d=.55)+who(790,900,390,shirt='#7a4a9c',old=True,b=b,d=.65)
def itm(x,y,e,t,**k): return emo(x+35,y,150,e,**k)+tx(x,y+190,260,t,56,NV,'Oswald',**k)
R['17'] = ('sketch','',[
 (0, tx(60,330,960,'You: GH₵200',130,GR)+who(60,820,470,shirt='#3b6fb5',mood='wow')+''.join(emo(430+(i%3)*190,560+(i//3)*200,130,e,b=0,d=.1+i*.06) for i,e in enumerate('🏢🏭🏬🏦🏨🏪'))+tx(430,1010,580,'All of them?',100,RD,b=0,d=.65)),
 (1, tx(60,320,960,'1 big pot',150,NV)+pot(320,560,440,a='fade')+ppl(0)+''.join(coin(180+i*230,820,90,b=0,d=.35+i*.12,mv=[(0,.42+i*.12,(1.5-i)*140,-210,.6)],out=(0,min(.98,.55+i*.12))) for i in range(4))),
 (2, tx(60,320,960,'MUTUAL FUND',150,GR,a='stamp',b=0,d=0)+pot(100,760,420,a='fade')+who(620,780,500,shirt=NV,b=0,d=.2)+pill(590,1220,430,'Licensed manager',bg=NV,col=W,b=0,d=.25)+emo(90,540,130,'📈',b=0,d=.6)+tx(75,712,200,'shares',56,NV,b=0,d=.6)+emo(350,540,130,'📜',b=0,d=.75)+tx(335,712,200,'bonds',56,NV,b=0,d=.75)),
 (3, tx(60,320,960,'You own UNITS',140,NV)+pot(290,820,500,lvl=1,a='fade')+itm(60,520,'🏢','Company A',b=0,d=.25)+itm(300,520,'🏦','Company B',b=0,d=.35)+itm(540,520,'🏭','Company C',b=0,d=.45)+itm(780,520,'📜','Bonds',b=0,d=.55)+pill(330,1210,420,'Your part of it all',b=0,d=.7)),
 (4, tx(60,320,960,'One falls…',130,RD)+''.join(bar(120+i*220,1120,150,h,c,l,c,60,b=0,d=.05+i*.08) for i,(h,c,l) in enumerate([(330,GR,'▲'),(110,RD,'▼'),(300,GR,'▲'),(260,GR,'▲')]))+tx(60,480,960,'others can balance it',90,GR,b=0,d=.6)+tx(60,1170,960,'Illustration only',44,NV,a='fade')),
 (5, tx(60,320,960,'But know this',130,NV)+card(100,520,880,250,tx(30,60,820,'📉 You can lose money',84,RD,b=0,d=.3),a='left',b=0,d=.2)+card(100,830,880,250,tx(30,60,820,'💸 Fees are charged',84,'#8a6400',b=0,d=.75),a='left',b=0,d=.7)),
 (6, tx(60,320,960,'Before you join',130,NV)+card(100,520,880,250,tx(30,60,820,'🛡️ Licensed by SEC?',84,GR,b=0,d=.3),a='left',b=0,d=.2)+card(100,830,880,250,tx(30,60,820,'📄 Read the fact sheet',84,GR,b=0,d=.7),a='left',b=0,d=.6)),
 (7, tx(60,340,960,'Which one are you?',120,NV)+pill(80,540,440,'🙋🏾 I pick myself',bg='#3b6fb5',col=W,h=140,size=62,b=0,d=.05)+pill(560,540,440,'👔 A manager',bg=GR,col=W,h=140,size=62,b=0,d=.4)+who(120,820,480,shirt='#3b6fb5',wave=True)+who(620,820,480,shirt=GD,girl=True,b=0,d=.2)+pill(330,730,420,'Tell me below 👇',b=0,d=.75))])
# 29 quick: emergency fund
R['29'] = ('quick','',[
 (0, full(RD, big(330,'1 MONTH.',150,W)+''.join(emo(e[0],560,230,e[1],b=0,d=e[2]) for e in [(80,'📱',0),(390,'🤒',.18),(700,'🏠',.36)])+big(940,'Where’s the<br>money?',140,'#ffe1a0',b=0,d=.65))),
 (1, full(NV, big(400,'“I’ll borrow”',110,W,b=0,d=.1)+big(580,'“I’ll sell my shares”',84,W,b=0,d=.35)+big(820,'STOP.',260,'#ff8a80',a='stamp',b=0,d=.7))),
 (2, full(GR, emo(410,360,200,'🚨')+big(660,'EMERGENCY<br>FUND',122,Y,b=0,d=.1)+big(1070,'only when something goes wrong',66,W,font='Oswald',b=0,d=.5))),
 (3, full('#0f5a73', big(340,'What you MUST pay',84,W)+''.join(pill(140,510+i*165,800,t,bg=W,h=135,size=66,a='left',b=0,d=.4+i*.14) for i,t in enumerate(['🍲 Food','🏠 Rent','🚌 Transport','💡 Light bill'])))),
 (4, full('#3b2a7a', big(350,'Example: 1 month',80,W,font='Oswald')+big(480,'GH₵1,500',180,Y,b=0,d=.1)+el(140,850,800,110,'',a='fade',style='background:rgba(255,255,255,.22);border-radius:55px')+el(140,850,270,110,'',a='wide',b=0,d=.45,style='background:#E6AF19;border-radius:55px')+tx(140,985,270,'1st target',52,W,'Oswald',b=0,d=.55)+tx(480,985,460,'keep building →',52,W,'Oswald',b=0,d=.8))),
 (5, full(GR, big(360,'Keep it close',110,W)+pill(120,580,840,'✓ Savings account',bg=W,h=170,size=80,a='left',b=0,d=.35)+pill(120,820,840,'✕ Not in shares',bg=RD,col=W,h=170,size=80,a='left',b=0,d=.75))),
 (6, full(Y, big(380,'GH₵10 a day',140,NV)+big(600,'× 30 days',110,NV,font='Oswald',b=0,d=.35)+big(790,'= GH₵300',150,RD,a='stamp',b=0,d=.6))),
 (7, full(NV, big(370,'Free Goal Planner',88,Y)+pill(130,540,820,'robayerwealthlab.com',bg=W,h=130,size=68,b=0,d=.15)+big(850,'Your last<br>surprise bill?',118,W,b=0,d=.6)+emo(430,1130,150,'👇',b=0,d=.8)))])

# ye panel: year-end steps to the first share (31 Dec 2026)
import base64 as _b, os as _o
BOOK='data:image/jpeg;base64,'+_b.b64encode(open(_o.path.join(_o.path.dirname(_o.path.abspath(__file__)),'covers/understanding-the-ghana-stock-exchange.jpg'),'rb').read()).decode()
SC7=[RD,'#3b6fb5',GR,'#7a4a9c','#8a6400','#0f5a73',GR]
def trk(n): return ''.join(el(96+i*129,528,84,84,'✓' if i<n-1 else str(i+1),a='pop' if i==n-1 else 'fade',b=0,d=0,style=f"border-radius:50%;background:{GR if i<n-1 else (GD if i==n-1 else '#e3e8f0')};color:{W if i<n-1 else NV};font:400 44px/84px 'Archivo Black','Oswald';text-align:center") for i in range(7))
def stp(n,t,size=76): return trk(n)+tx(60,650,960,t,size,SC7[n-1],a='left',b=0,d=.05)
def rowp(y,t,bg,col=W,d=.3,b=0,size=56,h=130): return pill(100,y,880,t,bg=bg,col=col,h=h,size=size,a='left',b=b,d=d)
def ban(t): return tx(60,560,960,t,72,RD)
def bad(e,t,n): return ban('Leave this in 2026')+tx(90,690,200,str(n),190,GD,b=0,d=.1)+emo(400,690,210,e,b=0,d=.25)+pill(100,1050,880,'✕ '+t,bg=RD,col=W,h=140,size=58,a='left',b=0,d=.4)
def book(x,y,w,inner='',**k): return el(x,y,w,int(w*1.333),f'<img src="{BOOK}" style="width:100%;display:block;border-radius:10px;box-shadow:0 14px 34px rgba(0,0,0,.4)">{inner}',**k)
R['ye'] = ('panel','Your first share<br>in 2027: 7 steps',[
 (0, tx(60,560,960,'“This year, I’ll start.”',66,NV)+tx(60,700,960,'2026',250,RD,b=0,d=0,out=(0,.62))+tx(60,700,960,'2027',250,GR,a='stamp',b=0,d=.66)+who(150,980,320,shirt='#3b6fb5',a='fade')+who(690,980,320,shirt=GD,girl=True,wave=True,a='fade')+tx(410,1090,260,'7 steps',60,NV,b=0,d=.75)),
 (1, stp(1,'Emergency money first',68)+emo(170,790,200,'📱',b=0,d=.25)+emo(630,790,200,'🤒',b=0,d=.42)+rowp(1100,'Don’t sell shares to pay for this',NV,d=.68,size=54)),
 (2, stp(2,'Know what you’re buying',64)+svg(130,800,400,400,'<circle cx="200" cy="200" r="190" fill="#dfe6f0"/><path d="M200,200 L200,10 A190,190 0 0 1 334,66z" fill="#E6AF19"/>',b=0,d=.35)+tx(560,870,420,'1 share =',66,NV,b=0,d=.5)+tx(560,970,420,'a small part of a company',58,NV,'Oswald',b=0,d=.65)),
 (3, trk(2)+tx(60,650,960,'It can go both ways',72,NV)+rowp(790,'▲ Can gain value',GR,d=.05)+rowp(945,'💵 May pay a dividend','#e4f3ed',GR,d=.3)+rowp(1100,'▼ Can fall: you can lose money',RD,d=.6)),
 (4, stp(3,'A licensed stockbroker',66)+who(130,800,460,shirt=NV,b=0,d=.15)+emo(620,800,180,'🔎',b=0,d=.4)+tx(500,1040,480,'Check with SEC Ghana',62,GR,b=0,d=.5)+pill(500,1200,480,'before you pay',bg=RD,col=W,h=88,size=46,b=0,d=.75)),
 (5, stp(4,'Open your account',76)+card(220,790,640,470,tx(0,40,640,'CENTRAL SECURITIES<br>DEPOSITORY',46,W)+emo(255,165,110,'🔐')+tx(0,320,640,'Your name • Your shares',50,GD,'Oswald'),bg='#7a4a9c',a='up',b=0,d=.35)),
 (6, stp(5,'Your amount, your fees',66)+tx(80,800,420,'Your money',50,NV,'Oswald',a='fade')+bar(140,1250,300,360,GR,b=0,d=.1)+tx(560,800,440,'What buys shares',50,NV,'Oswald',b=0,d=.5)+bar(630,1250,300,310,GR,b=0,d=.55)+pill(630,880,300,'Fees',bg=RD,col=W,h=58,size=38,b=0,d=.7)),
 (7, stp(6,'Read before you buy',72)+emo(120,850,260,'📘',b=0,d=.15)+pill(430,800,550,'Making profit?',bg='#0f5a73',col=W,h=120,size=54,a='right',b=0,d=.35)+pill(430,950,550,'How much does it owe?',bg='#0f5a73',col=W,h=120,size=50,a='right',b=0,d=.55)+pill(430,1100,550,'→ Annual report',bg=GD,h=120,size=54,a='right',b=0,d=.8)),
 (8, stp(7,'Place your order',76)+rowp(790,'🛒 Order through your broker',NV,d=.12)+rowp(945,'🧾 Ask for the contract note',GD,NV,d=.4)+rowp(1100,'⏳ 3 working days to settle',GR,d=.7)),
 (9, tx(60,560,960,'GH₵100 every month',74,NV)+''.join(bar(100+i*74,1130,60,30+i*32,GD if i<11 else GR,b=0,d=.08+i*.035) for i in range(12))+tx(60,1140,960,'= GH₵1,200 in a year',70,GR,b=0,d=.55)+tx(60,1240,960,'before any gain or loss',42,'#555','Oswald',b=0,d=.8)),
 (10, bad('🏠','Rent or school fees',1)),
 (11, bad('💬','“They said so on WhatsApp”',2)),
 (12, bad('🎣','“High, fixed return”',3)),
 (13, tx(60,545,960,'We wrote the book',72,NV)+book(315,660,450,a='up',b=0,d=.3)),
 (14, tx(60,575,960,'2ND EDITION',92,GR,a='stamp',b=0,d=.1)+book(130,730,400,f'<div style="position:absolute;inset:0;background:{NV};opacity:.62;border-radius:10px"></div><div style="position:absolute;left:0;right:0;top:120px;text-align:center;font:400 220px/1 Archivo Black;color:{GD}">2</div>',a='fade')+tx(560,800,440,'Coming',90,RD,b=0,d=.3)+pill(570,960,420,'+ Follow',bg='#1b74e4',col=W,h=120,size=62,b=0,d=.5)+tx(560,1110,440,'and hear it first',50,NV,'Oswald',b=0,d=.7)),
 (15, tx(60,560,960,'Which step are you on?',68,NV)+''.join(el(110+(i%4)*225+(112 if i>3 else 0),700+(i//4)*230,185,185,str(i+1),b=0,d=.15+i*.07,style=f"border-radius:50%;background:{SC7[i]};color:#fff;font:400 100px/185px 'Archivo Black','Oswald';text-align:center") for i in range(7))+pill(290,1185,500,'Write it below 👇',b=0,d=.75)),
 (16, tx(60,570,960,'Happy New Year',96,RD,b=0,d=0)+tx(60,700,960,'in advance! 🎉',84,NV,b=0,d=.2)+who(160,850,440,shirt=GR,wave=True)+who(620,850,440,shirt=GD,girl=True,wave=True))])
