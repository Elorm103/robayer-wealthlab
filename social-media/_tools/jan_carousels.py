"""6 January carousels -> ROBAYER_JANUARY_2027/CAROUSELS/<CID>/slide-N.jpg (1080x1350) + story.jpg (1080x1920)"""
import subprocess, json, os
from jan_engine import ROOT, LOGO, GR, GD, NV, RD, CR
P={ # theme: (bg, title colour, text colour, accent, card)
 'bread':('linear-gradient(160deg,#ffe3a6,#f7b95a)',NV,'#3a2a12',RD,'#fffaf0'),
 'night':('linear-gradient(170deg,#0a1236,#27357f)','#fff','#dfe6ff',GD,'#18235a'),
 'mint':('#dff3e6',GR,NV,RD,'#fff'),
 'kenkey':('linear-gradient(160deg,#1b5b30,#0f3d20)','#fff','#e9f5ec',GD,'#24703d'),
 'split':('linear-gradient(100deg,#1d3a6e 50%,#8f2a26 50%)','#fff','#fff',GD,'rgba(0,0,0,.28)'),
 'red':(RD,'#fff','#ffe9e6','#ffd45e','#97261f')}
C={
'02':('customer-or-owner','bread',[
 ('🍞','You buy their bread.<br>Could you own part of the bakery?','A customer pays. A shareholder owns. See the difference 👉',[]),
 ('🛍️','As a customer','',['You pay the price','You take the bread home','If the bakery grows, you get… bread']),
 ('📜','As a shareholder','',['You own a small part of the company','You may receive dividends, if it declares them','Ordinary shares usually let you vote at meetings']),
 ('⚠️','What it does NOT give you','',['A promised return','Free goods from the shop','Protection from loss. The price can fall below what you paid']),
 ('💭','Which company’s products do you buy every week?','Tell me in the comments. Then ask: is it listed on the Ghana Stock Exchange?',[])]),
'05':('who-does-what','night',[
 ('🧩','5 names every new investor in Ghana mixes up','Save this. It will make every other lesson easier 👉',[]),
 ('🏢','1. The listed company','It sells pieces of itself, called shares, to raise money or let owners sell. It must publish its results.',[]),
 ('🏛️','2. The GSE','Ghana Stock Exchange. The marketplace where listed shares are traded. It does not tell you what to buy.',[]),
 ('🧑🏾‍💼','3. The stockbroker','A licensed company that places your buy and sell orders, for a fee.',[]),
 ('🗄️','4. The CSD','Central Securities Depository. It keeps the electronic record of the shares you own.',[]),
 ('🛡️','5. The SEC','Securities and Exchange Commission. It licenses and supervises the market. Check a broker on its licensee list before you pay anybody.',[]),
 ('🔖','Which one was new to you?','Comment 1, 2, 3, 4 or 5 👇',[])]),
'13':('gain-or-loss','mint',[
 ('📈📉','You bought at GH₵3. What happens next?','Two endings. Same share. Example numbers only 👉',[]),
 ('🛒','You buy','',['100 shares × GH₵3.00','You put in GH₵300','Broker fees are extra']),
 ('📈','Ending 1: the price is GH₵3.60','',['100 × GH₵3.60 = GH₵360','360 – 300 = GH₵60','That GH₵60 is a capital gain, before fees']),
 ('📉','Ending 2: the price is GH₵2.40','',['100 × GH₵2.40 = GH₵240','240 – 300 = –GH₵60','That is a capital loss, before fees']),
 ('🤔','Did you really gain or lose?','Until you sell, it is only on paper. The price can still move, up or down. Fees also take a part.',[]),
 ('🔖','Two ways shares can pay you','Dividends, and capital gains. Neither one is promised. Save this for later.',[])]),
'19':('revenue-is-not-profit','kenkey',[
 ('🌽','Auntie sold GH₵1,000 of kenkey today. Is she rich?','Let’s check her costs first 👉',[]),
 ('💵','Sales: GH₵1,000','This is called revenue. All the money customers paid.',[]),
 ('🧾','Now the costs','',['Corn: GH₵450','Fish and pepper: GH₵180','Charcoal: GH₵120','Transport: GH₵80','Helper: GH₵50']),
 ('🧮','1,000 – 880 = GH₵120','That is her profit. For every GH₵1 she sold, she kept 12 pesewas.',[]),
 ('🏢','Companies are the same','“Billions in revenue” sounds big. Always ask what was left after the costs.',[]),
 ('🗣️','Do you sell something?','Do you know your profit, or only your sales? Be honest 👇',[])]),
'22':('same-profit-which-is-stronger','split',[
 ('⚖️','Two companies. Same profit. Which one is stronger?','Look at the numbers before you answer 👉',[]),
 ('🅰️','Company A','',['Profit: GH₵10 million','Debt: GH₵5 million','Cash from business: GH₵9 million']),
 ('🅱️','Company B','',['Profit: GH₵10 million','Debt: GH₵80 million','Cash from business: GH₵1 million']),
 ('🔎','On these numbers, A looks stronger','',['It owes far less','Most of its profit came in as real cash','B may struggle if business slows down']),
 ('✋🏾','But we still can’t say “buy A”','We don’t know the price, the industry, or what comes next. Good questions first. Decisions later.',[]),
 ('💬','Did you pick A or B?','Both companies are made up, for learning. Tell me your answer 👇',[])]),
'26':('5-beginner-mistakes','red',[
 ('🛑','5 mistakes that cost new investors money','Number 2 is the most painful 👉',[]),
 ('📲','1. Buying because of a WhatsApp tip','Ask: who sent it, are they licensed, and what do the company’s results say?',[]),
 ('💸','2. Investing borrowed money','If the price falls, you still owe the loan, plus interest.',[]),
 ('🥚','3. Putting everything in one company','If that one company has trouble, all your money has trouble.',[]),
 ('😰','4. Selling in fear, buying in excitement','Write down why you bought. Read it before you act.',[]),
 ('🔍','5. Ignoring fees and volume','Fees reduce small investments. Low volume can make it hard to sell.',[]),
 ('📘','Learn before you buy','Our ebook “Understanding the Ghana Stock Exchange” starts from zero. robayerwealthlab.com',[])]),
}
def slide(th,i,n,e,t,s,items,H=1350,story=False):
    bg,tc,xc,ac,cd=P[th]; first=i==0; ts=(104 if len(t)<42 else 88) if first else (84 if len(t)<30 else 70); top=150 if story else 0
    li=''.join(f'<div style="background:{cd};border-radius:24px;padding:26px 34px;margin-top:24px;font:600 50px/1.2 Oswald;color:{xc}"><span style="color:{ac}">●</span>&nbsp; {x}</div>' for x in items)
    return f'''<div style="position:relative;width:1080px;height:{H}px;background:{bg};overflow:hidden"><div style="position:absolute;left:60px;top:{50+top}px;background:#fff;border-radius:18px;padding:12px 18px;box-shadow:0 6px 16px rgba(0,0,0,.2)"><img src="{LOGO}" style="height:88px;display:block"></div>
<div style="position:absolute;right:60px;top:{84+top}px;font:700 34px 'Space Grotesk';color:{tc}">{"" if story else f"{i+1}/{n}"}</div>
<div style="position:absolute;left:70px;right:70px;top:{200+top}px;bottom:{120+top}px;display:flex;flex-direction:column;justify-content:center"><div style="font-size:{170 if first else 130}px;line-height:1.2">{e}</div><div style="font:400 {ts}px/1.1 'Archivo Black','Oswald';color:{tc};margin-top:20px">{t}</div>{f'<div style="font:500 54px/1.3 Oswald;color:{xc};margin-top:34px">{s}</div>' if s else ''}{li}</div>
<div style="position:absolute;left:70px;right:70px;bottom:{44+top}px;display:flex;justify-content:space-between;font:500 28px 'Space Grotesk';color:{xc};opacity:.9"><span>Education only. Not investment advice.</span><span>@robayerwealthlab</span></div></div>'''
jobs=[]
for k,(nm,th,sl) in C.items():
    d=f'{ROOT}/CAROUSELS/JAN27-{k}-{nm}'; os.makedirs(d,exist_ok=True)
    for i,q in enumerate(sl): jobs.append((slide(th,i,len(sl),*q),f'{d}/slide-{i+1}.jpg',1350))
    e,t,s,it=sl[0]; jobs.append((slide(th,0,1,e,t,'New post on our page. Swipe through it there 👆',[],1920,True),f'{d}/story.jpg',1920))
if __name__=='__main__':
    css="<style>@import url('https://fonts.googleapis.com/css2?family=Archivo+Black&family=Oswald:wght@500;600;700&family=Space+Grotesk:wght@500;700&display=block');*{margin:0;padding:0;box-sizing:border-box}</style>"
    json.dump([[css+h,p,H] for h,p,H in jobs],open('/tmp/car.json','w'))
    open('/tmp/car.js','w').write("const{chromium}=require('playwright');(async()=>{const b=await chromium.launch(),p=await b.newPage();for(const[h,f,H]of require('/tmp/car.json')){await p.setViewportSize({width:1080,height:H});await p.setContent(h,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);await p.screenshot({path:f,type:'jpeg',quality:93})}await b.close()})()")
    subprocess.run(['node','/tmp/car.js'],check=True); print(len(jobs))
