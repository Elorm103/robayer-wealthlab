"""Long widescreen YouTube video on how the GSE works. SP=<scratch> python yt_gse.py preview | full"""
import sys,os,json,subprocess,glob,time
import jan_engine as E; from jan_engine import tx,pill,NV,GD,RD,GR; from concurrent.futures import ThreadPoolExecutor
from yt_gse_script import NAME,BEATS
SP=os.environ['SP']; fake='preview' in sys.argv; W='#fff'; E.S['yt1']=(NAME,BEATS)
E.ROOT=SP+'/ytlong'; [os.makedirs(f'{E.ROOT}/REELS/{d}',exist_ok=True) for d in ('RENDERED','SUBTITLES')]
E.CSS=(E.CSS.replace('body{width:1080px;height:1920px','body{width:1920px;height:1080px').replace('inset:0;width:1080px;height:1920px}','inset:0;width:1920px;height:1080px}').replace('height:10px;width:1080px','height:10px;width:1920px')
 .replace('.lg{position:absolute;left:60px;top:120px','.lg{position:absolute;left:70px;top:46px').replace('.cap{position:absolute;left:80px;right:120px','.cap{position:absolute;left:160px;right:160px').replace('.ft{position:absolute;left:80px;right:120px;top:1590px','.ft{position:absolute;left:160px;right:160px;top:1022px').replace('500 30px','500 24px'))
E.CSS+='.pg{opacity:.99}'; E.JS=E.JS.replace('scale(1.035)','scale(1)')   # opaque bar makes Chromium skip the mirrored strip of the canvas
E.THEME['yt']=dict(cap='top:905px',cs="font:600 62px/1.2 'Oswald';color:#fff;text-shadow:0 0 6px rgba(8,12,34,.9),0 4px 16px rgba(8,12,34,.9)",hi=f'background:{GD};color:{NV};text-shadow:none',foot='#fff',music=(2,92))
subprocess.run([SP+'/three/node_modules/.bin/esbuild',os.path.join(E.HERE,'yt_gse3d.js'),'--bundle','--minify','--outfile='+SP+'/three/yt.js','--log-level=error'],check=True,env={**os.environ,'NODE_PATH':SP+'/three/node_modules'})
cover='data:image/jpeg;base64,'+E.b64(os.path.join(E.HERE,'covers/understanding-the-ghana-stock-exchange.jpg'))
E.bg=lambda th,ti:'<canvas id="cv" class="bg"></canvas><div class="bg" style="background:linear-gradient(90deg,rgba(8,12,34,.80),rgba(8,12,34,.66) 34%,rgba(8,12,34,.22) 48%,transparent 56%),linear-gradient(transparent 72%,rgba(8,12,34,.72) 86%,rgba(8,12,34,.85))"></div>'
SH='text-shadow:0 3px 0 rgba(8,12,34,.6),0 8px 24px rgba(8,12,34,.7)'
def T(t,s=84,y=325,col=W,**k): return tx(72,y,860,t,s,col,al='left',extra=SH,**k)
def L(y,t,b=0,d=.1,s=46,col=W,**k): return tx(72,y,850,t,s,col,'Space Grotesk',al='left',a='left',lh=1.25,b=b,d=d,extra='font-weight:700;'+SH,**k)
def C(n): return pill(72,222,430,n,bg=GD,h=66,size=38,b=0,d=0)
def SRC(y,t,**k): return tx(72,y,850,t,30,'#dfe6f5','Space Grotesk',al='left',a='fade',lh=1.3,**k)
NF=SRC(790,'Some of the companies that paid. Not a full list.')
c1,c2,c3,c4,c5=[C(x) for x in ('1. THE SHARE','2. THE TRADE','3. THE MONEY','4. THE DATE','5. WHO PAID')]
sc=[(0,T('You buy<br>their products.',90,300,b=0,d=0,out=(0,.5))+T('Can you own<br>a piece?',98,300,GD,b=0,d=.52)),
(1,T('GH₵9.95 billion',94,320,GD)+T('estimated dividends<br>paid in 2026',60,440,b=0,d=.2)+SRC(610,'Source: Black Star Analytics,<br>reported by Graphic Online, 22 Dec 2026')),
(2,T('Only for the rich?',78,320,b=0,d=.3)+T('A kind of gambling?',74,440,GD,b=0,d=.7)),(3,T('Let’s make<br>it simple',96)),(4,T('How the Ghana<br>Stock Exchange<br>works',88,300,b=0,d=.02)),
(6,c1+T('One bakery,<br>45 equal pieces',84)+L(560,'Bakery: GH₵4,500',d=.12)+L(630,'÷ 45 pieces',d=.42)+L(700,'= GH₵100 for one share',d=.78,col=GD)),(7,c1+T('1 share =<br>a small part<br>of the company',84)),
(8,c1+T('The market<br>for shares',92)+L(560,'Trading began: November 1990',d=.45)+L(630,'Listed companies then: 11',d=.8)),(9,c1+T('Opening hours',88)+L(470,'Monday to Friday',d=.3,s=54)+L(550,'10 am to 3 pm',d=.5,s=54,col=GD)+L(630,'Closed on public holidays',d=.82)),
(10,c1+T('Your money goes<br>to the seller',80,b=0,d=.3)+L(560,'Usually another investor,<br>not the company.',d=.7)),(11,c1+T('New shares<br>raise money',88)+L(560,'First public sale of shares<br>= IPO (initial public offering)',d=.62)),
(12,c2+T('Every order goes<br>through a<br>licensed broker',80)),(13,c2+T('Is the name<br>on the list?',88)+L(560,'SEC Ghana licenses brokers<br>and publishes the list.',d=.2)),(14,c2+T('Recorded in<br>your name',90)+L(560,'Central Securities Depository:<br>a secure electronic register',d=.25)),
(15,c2+T('Two prices<br>must match',90)+L(560,'Example: GH₵2.00 meets GH₵2.00',d=.7)),(16,c2+T('No buyer?<br>You wait.',92)),(17,c2+T('Every trade<br>has fees',92)+L(560,'Fees differ from<br>broker to broker.',d=.55)),
(18,c2+T('The contract note<br>confirms the trade',74)+L(540,'Price',d=.38)+L(610,'Number of shares',d=.58)+L(680,'Fees',d=.84)),(19,c2+T('Settlement:<br>3 working days',88)+L(560,'After the trade, not on the same day.',d=.4,s=42)),
(20,c3+T('Two ways to gain.<br>One big risk.',78)),(21,c3+T('When the<br>price rises',92)+L(560,'100 shares × GH₵2.00 = GH₵200',d=.2,s=44)+L(630,'100 shares × GH₵2.50 = GH₵250',d=.72,s=44,col='#7fe39a')+SRC(790,'Example prices only.')),
(22,c3+T('When the<br>price falls',92)+L(560,'100 shares × GH₵1.50 = GH₵150',d=.2,s=44)+L(630,'Loss if sold: GH₵50',d=.56,s=54,col='#ff9a8f')+SRC(790,'Example prices only.')),
(23,c3+T('A dividend:<br>a share of profit',80)+L(560,'100 shares × GH₵0.10 = GH₵10',d=.62,s=44,col=GD)+L(630,'before tax',d=.86,s=44)+SRC(790,'Example amount only.')),(24,c3+T('What moves<br>the price?',92)),(25,c3+T('Results<br>are public',94)+L(560,'Listed companies must publish them.<br>Anyone can read them.',d=.2,s=42)),
(26,c4+T('You can own<br>the shares and<br>still miss it',84,b=0,d=.35)),(27,c4+T('The ex-dividend<br>date decides',84)+L(560,'Bought before it: you get it',d=.28,col='#7fe39a')+L(630,'Bought on it or after: you miss it',d=.62,col='#ff9a8f')),(28,c4+T('A real example:<br>GCB Bank, 2026',82)+L(560,'Bought in May?<br>No part of that payment.',d=.74,s=48,col='#ff9a8f')),
(29,c5+T('A record of 2026',84)+L(480,'Not a full list',d=.55,s=54)+L(560,'Not a recommendation',d=.8,s=54)),
(30,c5+T('April, June,<br>September,<br>December',90)+L(650,'MTN Ghana',d=.05,s=54,col=GD)+NF),(31,c5+T('June and<br>July',100)+NF),(32,c5+T('August',110)+NF),(33,c5+T('September to<br>December',90)+NF),
(34,c5+T('About 77%',120,320,GD,b=0,d=.4)+L(490,'of the estimated total<br>came from MTN Ghana alone',d=.5,s=50)+SRC(790,'Source: Black Star Analytics, via Graphic Online')),(35,c5+T('Never<br>guaranteed',100)+L(580,'GCB Bank paid in 2026 for the<br>first time since 2022.',d=.3)),
(36,T('Let’s bring it<br>together',96,300)),(38,T('It’s all in<br>our book',104,300)+L(560,'Understanding the<br>Ghana Stock Exchange',d=.5,s=50)),(39,T('2nd Edition<br>is coming',108,300,GD,a='stamp',b=0,d=.1)+pill(72,620,470,'Subscribe',bg='#e02020',col=W,h=112,size=62,b=0,d=.45)),
(40,T('As familiar as<br>mobile money',92,300)+L(560,'Starting small is the first step.',d=.62,s=48)),(41,T('Which part<br>was new to you?',92,300)+L(560,'robayerwealthlab.com',d=.4,s=50,col=GD))]
b=E.build('yt1','yt','',sc,fake=fake); cid,out,TT,clips,BT,mus=b
h=open(out+'.html').read().replace('window.SFX=sfx;',"window.SFX=sfx;window.COVER='"+cover+"';window.RW=%s;"%(960 if fake else 1920)).replace('</body>','<script>'+open(SP+'/three/yt.js').read().replace('</script','<\\/script')+'</script></body>')
page=SP+'/ytlong/page.html'; open(page,'w').write(h)
JS=SP+'/rwide.js'; open(JS,'w').write(r'''const{chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');(async()=>{const[,,src,out,a,z,...ts]=process.argv,b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1920,height:1080}});p.on('pageerror',e=>console.error('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.error(m.text()));
await p.setContent(fs.readFileSync(src,'utf8'),{waitUntil:'networkidle'});await p.evaluate(async()=>{await Promise.all(['400 40px "Archivo Black"','600 40px "Oswald"','700 40px "Space Grotesk"'].map(f=>document.fonts.load(f)));await document.fonts.ready;init3d();await new Promise(r=>setTimeout(r,600));window.AN=document.getAnimations();AN.forEach(a=>a.pause())});
const go=t=>p.evaluate(t=>{AN.forEach(a=>a.currentTime=t);draw3d(t)},t);
if(ts.length){for(const t of ts){await go(t*1000);await p.screenshot({path:`${out}-${t}.jpg`,type:'jpeg',quality:88})}}else{const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-threads','1','-pix_fmt','yuv420p','-profile:v','high','-crf','20','-g','60',out],{stdio:['pipe','inherit','inherit']});
for(let i=+a;i<+z;i++){await go(i*1000/30);if(!ff.stdin.write(await p.screenshot({type:'jpeg',quality:93})))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
if(+a==0)console.log(JSON.stringify(await p.evaluate(()=>SFX)));await b.close()})()''')
if fake:
    from PIL import Image
    ts=[0.0]+[round(a+.93*d,2) for a,d in BT]; [os.remove(f) for f in glob.glob(SP+'/yl-*.jpg')]; t0=time.time()
    with ThreadPoolExecutor(2) as ex: list(ex.map(lambda q: subprocess.run(['node',JS,page,SP+'/yl','1','0',*map(str,q)],check=True),[ts[::2],ts[1::2]]))
    for n in range(2):
        g=ts[n*22:n*22+22]; w=Image.new('RGB',(4*644,6*364))
        for i,t in enumerate(g): w.paste(Image.open(f'{SP}/yl-{t}.jpg').resize((640,360)),((i%4)*644,(i//4)*364))
        w.save(f'{SP}/ylsheet{n}.jpg',quality=88)
    print(TT,len(ts),'frames',round(time.time()-t0),'s')
else:
    n=round(TT*30); N=int(os.environ.get('SHARDS',4)); cut=[n*i//N for i in range(N+1)]
    def part(i): return subprocess.run(['node',JS,page,f'{SP}/ytlong/p{i}.mp4',str(cut[i]),str(cut[i+1])],check=True,capture_output=True,text=True).stdout
    with ThreadPoolExecutor(N) as ex: r=list(ex.map(part,range(N)))
    sfx=json.loads(r[0].strip().splitlines()[-1]); E.audio(clips,TT,mus,sfx,SP+'/ytlong/a.wav'); open(SP+'/ytlong/pl.txt','w').write(''.join(f"file 'p{i}.mp4'\n" for i in range(N)))
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',SP+'/ytlong/pl.txt','-i',SP+'/ytlong/a.wav','-c:v','copy','-af','loudnorm=I=-15:TP=-1.5','-ar','44100','-ac','2','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',out+'.mp4'],check=True); print('DONE',out+'.mp4',TT)
