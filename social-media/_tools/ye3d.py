"""Year-end 3D Reel. python ye3d.py preview | full   (steps3d.js world + engine captions, logo, voice, sound)"""
import sys,os,json,subprocess,base64
import jan_engine as E; from jan_scenes import tx,pill,W,NV,GD,RD,GR; from concurrent.futures import ThreadPoolExecutor
SP=os.environ['SP']; fake='preview' in sys.argv
E.THEME['3d']=dict(cap='top:1400px',cs="font:600 66px/1.22 'Oswald';color:#fff;text-shadow:0 0 6px rgba(8,12,34,.9),0 4px 16px rgba(8,12,34,.9)",hi=f'background:{GD};color:{NV};text-shadow:none',foot='#fff',music=(2,100))
subprocess.run([SP+'/three/node_modules/.bin/esbuild',os.path.join(E.HERE,'steps3d.js'),'--bundle','--minify','--outfile='+SP+'/three/b.js','--log-level=error'],check=True,env={**os.environ,'NODE_PATH':SP+'/three/node_modules'})
cover='data:image/jpeg;base64,'+E.b64(os.path.join(E.HERE,'covers/understanding-the-ghana-stock-exchange.jpg'))
E.bg=lambda th,ti:'<canvas id="cv" class="bg"></canvas><div class="bg" style="background:linear-gradient(rgba(8,12,34,.62),rgba(8,12,34,.30) 24%,transparent 33%,transparent 66%,rgba(8,12,34,.55) 76%,rgba(8,12,34,.66))"></div>'
SH='text-shadow:0 3px 0 rgba(8,12,34,.65),0 8px 24px rgba(8,12,34,.8)'
def T(t,s=88,y=300,col='#fff',**k): return tx(50,y,980,t,s,col,extra=SH,**k)
def ST(n,t,s=88): return pill(400,275,280,f'STEP {n}',bg=GD,h=74,size=46,b=0,d=0)+T(t,s,372,b=0,d=.06)
sc=[(0,T('“This year,<br>I’ll start.”',104,285,b=0,d=0,out=(0,.6))+T('Your first share<br>in 7 steps',92,290,GD,b=0,d=.62)),(1,ST(1,'Emergency<br>money first')),(2,ST(2,'Know what<br>you’re buying')),(3,T('Up or down.<br>No promises.',92,300)),(4,ST(3,'A licensed<br>stockbroker')),(5,ST(4,'Open your<br>account')),(6,ST(5,'Your amount,<br>your fees')),(7,ST(6,'Read before<br>you buy')),(8,ST(7,'Place<br>your order')),(9,T('GH₵100 a month',84,300)+T('= GH₵1,200 a year',84,410,GD,b=0,d=.5)),
(10,pill(360,275,360,'LEAVE IN 2026',bg=RD,col=W,h=74,size=46,b=0,d=0)+T('Rent or<br>school fees',88,372)),(11,pill(360,275,360,'LEAVE IN 2026',bg=RD,col=W,h=74,size=46,b=0,d=0)+T('WhatsApp<br>group tips',88,372)),(12,pill(360,275,360,'LEAVE IN 2026',bg=RD,col=W,h=74,size=46,b=0,d=0)+T('“High, fixed<br>return”',88,372)),(13,T('We wrote<br>the book',96,300)),(14,T('2nd Edition<br>is coming',104,290,GD,a='stamp',b=0,d=.1)+pill(330,1235,420,'+ Follow us',bg='#1b74e4',col=W,h=112,size=60,b=0,d=.45)),(15,T('Which step<br>are you on?',96,300)),(16,T('Happy New Year<br>in advance!',96,290,'#fff',b=0,d=.05))]
b=E.build('ye','3d','',sc,fake=fake); cid,out,TT,clips,BT,mus=b
h=open(out+'.html').read().replace('window.SFX=sfx;',"window.SFX=sfx;window.COVER='"+cover+"';window.RW=%s;"%(540 if fake else 810)).replace('</body>','<script>'+open(SP+'/three/b.js').read().replace('</script','<\\/script')+'</script></body>')
page=SP+'/ye3d.html'; open(page,'w').write(h); os.remove(out+'.html')
JS=SP+'/r3d.js'; open(JS,'w').write(r'''const{chromium}=require('playwright'),fs=require('fs'),{spawn}=require('child_process');(async()=>{const[,,src,out,a,z,...ts]=process.argv,b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>console.error('ERR',e.message));p.on('console',m=>m.type()=='error'&&console.error(m.text()));
await p.setContent(fs.readFileSync(src,'utf8'),{waitUntil:'networkidle'});await p.evaluate(async()=>{await Promise.all(['400 40px "Archivo Black"','600 40px "Oswald"'].map(f=>document.fonts.load(f)));await document.fonts.ready;init3d();await new Promise(r=>setTimeout(r,600));window.AN=document.getAnimations();AN.forEach(a=>a.pause())});
const go=t=>p.evaluate(t=>{AN.forEach(a=>a.currentTime=t);draw3d(t)},t);
if(ts.length){for(const t of ts){await go(t*1000);await p.screenshot({path:`${out}-${t}.jpg`,type:'jpeg',quality:88})}}else{const ff=spawn('ffmpeg',['-y','-loglevel','error','-f','image2pipe','-framerate','30','-c:v','mjpeg','-i','-','-c:v','libx264','-preset','fast','-threads','1','-pix_fmt','yuv420p','-profile:v','high','-crf','20','-g','60',out],{stdio:['pipe','inherit','inherit']});
for(let i=+a;i<+z;i++){await go(i*1000/30);if(!ff.stdin.write(await p.screenshot({type:'jpeg',quality:93})))await new Promise(r=>ff.stdin.once('drain',r))}ff.stdin.end();await new Promise(r=>ff.on('close',r))}
if(+a==0)console.log(JSON.stringify(await p.evaluate(()=>SFX)));await b.close()})()''')
if fake:
    import glob,time; from PIL import Image
    ts=[0.0]+[round(a+f*d,2) for i,(a,d) in enumerate(BT) for f in ([.5,.93] if i else [.02,.68,.95])]
    [os.remove(f) for f in glob.glob(SP+'/y3-*.jpg')]; t0=time.time()
    with ThreadPoolExecutor(2) as ex: list(ex.map(lambda q: subprocess.run(['node',JS,page,SP+'/y3','1','0',*map(str,q)],check=True),[ts[::2],ts[1::2]]))
    w=Image.new('RGB',(9*274,4*486))
    for i,t in enumerate(ts): w.paste(Image.open(f'{SP}/y3-{t}.jpg').resize((270,480)),((i%9)*274,(i//9)*486))
    w.save(SP+'/y3sheet.jpg',quality=88); print(TT,len(ts),'frames',round(time.time()-t0),'s')
else:
    n=round(TT*30); N=int(os.environ.get('SHARDS',4)); cut=[n*i//N for i in range(N+1)]
    def part(i): return subprocess.run(['node',JS,page,f'{SP}/p{i}.mp4',str(cut[i]),str(cut[i+1])],check=True,capture_output=True,text=True).stdout
    with ThreadPoolExecutor(N) as ex: r=list(ex.map(part,range(N)))
    sfx=json.loads(r[0].strip().splitlines()[-1]); E.audio(clips,TT,mus,sfx,SP+'/y.wav'); open(SP+'/pl.txt','w').write(''.join(f"file '{SP}/p{i}.mp4'\n" for i in range(N)))
    subprocess.run(['ffmpeg','-y','-loglevel','error','-f','concat','-safe','0','-i',SP+'/pl.txt','-i',SP+'/y.wav','-c:v','copy','-af','loudnorm=I=-15:TP=-1.5','-ar','44100','-ac','2','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',out+'.mp4'],check=True); print('DONE',out+'.mp4',TT)
