"""jan_finish.py cover <id>  -> reels/<date>-5-evening-<name>.cover.jpg   (first scene + big hook band)
   jan_finish.py stage <id>  -> copies mp4 + caption + html into reels/ under the calendar name
   jan_finish.py teaser <id> -> carousels/<date>-*/story.mp4 (story.jpg + cloned voice)"""
import sys,os,glob,shutil,subprocess,json,hashlib
HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE); SM=os.path.dirname(HERE)
from jan_engine import ROOT,S,spoken,dur,THEME; from jan_calendar import C,caption
HOOK={'ye':'Start investing in 2027: 7 steps','01':'What is a share, really?','04':'The stock market works like Makola','06':'Loan or shares?','07':'Which one is for you?','09':'Bought shares. Where’s the certificate?','10':'Is your SSNIT complete?','11':'Why did the price fall?','12':'GH₵0.10 per share. How much do you get?','14':'Before you believe it, watch this','15':'Read this line in 1 minute','16':'Listed = safe?','17':'GH₵200. Many companies?','18':'5 questions first','20':'What did 1 share earn?','21':'Is GH₵6 expensive?','23':'Profit, but no rent money?','24':'5 things to know at 22','25':'Would you sell?','27':'Don’t do what Kwame did','29':'Where will the money come from?','31':'What will it buy in 5 years?'}
def cover(k):
    n=S[k][0]; h=f'{ROOT}/REELS/RENDERED/JAN27-{k}-{n}.html'; o=f'{SM}/reels/2027-01-{k}-5-evening-{n}.cover.jpg'
    js="""const{chromium}=require('playwright');(async()=>{const[h,o,t]=process.argv.slice(2),b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920}});await p.goto('file://'+h,{waitUntil:'networkidle'});await p.evaluate(()=>document.fonts.ready);
await p.evaluate(t=>{const e=(window.BT[0][0]+window.BT[0][1])*1000-60;document.getAnimations().forEach(a=>{a.pause();a.currentTime=e});document.querySelectorAll('.cap,.pg,.ft,.pen').forEach(q=>q.style.display='none');
const d=document.createElement('div');d.style.cssText="position:absolute;left:50px;right:50px;top:1345px;background:#E6AF19;color:#14203A;border-radius:28px;padding:30px 34px;text-align:center;font:400 "+(t.length>26?74:90)+"px/1.12 'Archivo Black','Oswald';box-shadow:0 14px 34px rgba(0,0,0,.35);z-index:20;transform:rotate(-1.5deg)";d.textContent=t;document.body.appendChild(d)},t);
await p.waitForTimeout(150);await p.screenshot({path:o,type:'jpeg',quality:92});await b.close()})()"""
    open('/tmp/jcover.js','w').write(js); subprocess.run(['node','/tmp/jcover.js',h,o,HOOK[k]],check=True); return o
def stage(k):
    n=S[k][0]; b=f'{ROOT}/REELS/RENDERED/JAN27-{k}-{n}'; r=f'{SM}/reels/2027-01-{k}-5-evening-{n}'
    shutil.copy(b+'.mp4',r+'.mp4'); open(r+'.txt','w').write(caption(int(k))+'\n'); return r
def teaser(k):
    n,bt=S['s'+k]; v=f"{HERE}/voice-cache/{hashlib.sha1(spoken(bt[0]).encode()).hexdigest()[:16]}.wav"; T=dur(v)+1.4
    img=f'{ROOT}/CAROUSELS/JAN27-{k}-{n}/story.jpg'; o=f'{SM}/carousels/2027-01-{k}-5-evening-{n}/story.mp4'; fr=int(T*30)
    subprocess.run(['ffmpeg','-y','-loglevel','error','-loop','1','-i',img,'-itsoffset','0.4','-i',v,'-filter_complex',f"[0]scale=2160:-1,zoompan=z='1+0.05*on/{fr}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d={fr}:s=1080x1920:fps=30,format=yuv420p[v];[1]aresample=44100,apad,loudnorm=I=-15:TP=-1.5,aresample=44100[a]",'-map','[v]','-map','[a]','-t',f'{T:.2f}','-c:v','libx264','-preset','fast','-crf','20','-c:a','aac','-b:a','160k','-ac','2','-movflags','+faststart',o],check=True); return o
if __name__=='__main__': print({'cover':cover,'stage':stage,'teaser':teaser}[sys.argv[1]](sys.argv[2]))
