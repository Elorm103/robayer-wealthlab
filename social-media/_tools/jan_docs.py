"""Builds every document in ROBAYER_JANUARY_2027 from jan_calendar.py, jan_scripts.py and the live markers. Re-run any time."""
import csv,os,re,glob,json,subprocess,datetime,shutil
from jan_calendar import C,caption; from jan_scripts import S,shown,spoken
HERE=os.path.dirname(os.path.abspath(__file__)); SM=os.path.dirname(HERE); R=f'{SM}/ROBAYER_JANUARY_2027'
DIS='“This content is for educational and informational purposes only. It is not investment advice, a recommendation to buy or sell securities, or a guarantee of returns. Conduct your own research and consult an appropriately licensed professional before making investment decisions.”'
def w(p,t): os.makedirs(os.path.dirname(f'{R}/{p}'),exist_ok=True); open(f'{R}/{p}','w').write(t.rstrip()+'\n')
def sh(t):
    import html; t=shown(t) if '{' in t else t; return t
rd=lambda f: open(f).read().strip() if os.path.exists(f) else ''
row=[]
for d,q in C.items():
    dt=datetime.date(2027,1,d); k=f'{d:02d}'; cid=f'JAN27-{k}-{q[1]}'; reel=q[0]=='reel'
    if reel: b=f'reels/2027-01-{k}-5-evening-{q[1]}'; a=b+'.mp4'; fb=rd(f'{SM}/{b}.fbid'); ig=rd(f'{SM}/{b}.igdone'); st=rd(f'{SM}/{b}.storydone')
    else: b=f'carousels/2027-01-{k}-5-evening-{q[1]}'; a=b+'/slide-1.jpg'; fb=rd(f'{SM}/{b}/fbid'); ig=rd(f'{SM}/{b}/igdone'); st=rd(f'{SM}/{b}/story.storydone')
    done=os.path.exists(f'{SM}/{a}'); row.append(dict(d=d,dt=dt,k=k,cid=cid,q=q,reel=reel,a=a,fb=fb,ig=ig,st=st,done=done,cap=caption(d)))
def hook(r):
    if r['k'] in S: return sh(S[r['k']][1][0])
    return r['cap'].split('\n')[0]
def fbs(r): return f"Facebook: scheduled ({r['fb']})" if r['fb'] else ('Facebook: queued, dates over about 28 days ahead are scheduled by the daily run' if r['d']>=28 else 'Facebook: not scheduled')
VIS={'A':'Night-city animation, characters and objects move on each spoken line, captions at the top','B':'Notebook, mind map or chalkboard: the lesson is written or drawn as it is spoken','C':'Navy title panel, white board, one number or chart at a time','D':'Animated host with a card beside them','E':'Ghanaian characters and places, one story, one mistake, one lesson','F':'Claim, pause to guess, then verdict','G':'Phone chat: question, then the answer in short bubbles','H':'Side by side or counted boxes: what happens after each choice','I':'Company report card, one figure at a time with the source on screen','J':'One huge line per screen, colour changes on each point'}
H='publication_date,time_ghana,content_id,content_pillar,topic,format,audience_segment,objective,opening_hook,main_message,caption,cta,hashtags,creative_style,visual_instructions,research_sources,disclaimer,asset_filename,production_status,scheduling_status'.split(',')
def rec(r):
    q=r['q']; cr=q[5][0]; return [r['dt'].isoformat(),'19:30',r['cid'],q[3],q[2],'Reel (9:16)' if r['reel'] else 'Carousel (4:5)',q[6],q[7],hook(r),q[8],r['cap'],q[10] or 'In caption',' '.join(re.findall(r'#\w+',r['cap'])),q[5],VIS.get(cr,'') if r['reel'] else 'Large headline per slide, one idea per slide, full logo top left, slide number top right',q[12],DIS,r['a'],'Finished' if r['done'] else 'In production',fbs(r)+'; Instagram: published by the daily 19:30 run']
with open(f'{R}/CONTENT_CALENDAR/JANUARY_2027_CONTENT_CALENDAR.csv','w',newline='') as f: c=csv.writer(f); c.writerow(H); [c.writerow(rec(r)) for r in row]
md='# January 2027 content calendar\n\nOne main post a day at 19:30 Ghana time on Facebook and Instagram, plus one Story on both.\n\n| Date | Format | Topic | Style | Pillar | Asset | Facebook |\n|---|---|---|---|---|---|---|\n'
for r in row: md+=f"| {r['dt']:%a %d Jan} | {'Reel' if r['reel'] else 'Carousel'} | {r['q'][2]} | {r['q'][5]} | {r['q'][3]} | [{r['cid']}](../../{r['a']}) | {'Scheduled' if r['fb'] else 'Queued'} |\n"
md+='\n## Every slot in full\n'
for r in row:
    v=rec(r); md+=f"\n### {r['dt']:%A %d January}: {r['q'][2]}\n\n"+''.join(f"- **{h.replace('_',' ').capitalize()}:** {x}\n" for h,x in zip(H,v) if h not in('caption','disclaimer'))+f"- **Disclaimer:** short form on every asset and in every caption; long form in DISCLAIMERS/\n- **Caption:**\n\n> "+r['cap'].replace('\n','\n> ')+'\n'
w('CONTENT_CALENDAR/JANUARY_2027_CONTENT_CALENDAR.md',md)
with open(f'{R}/REELS/REEL_PRODUCTION_TRACKER.csv','w',newline='') as f:
    c=csv.writer(f); c.writerow('content_id,title,style,script,voice,subtitles,video_file,seconds,cover,status'.split(','))
    for r in row:
        if not r['reel']: continue
        v=f"{SM}/{r['a']}"; sec=subprocess.run(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',v],capture_output=True,text=True).stdout.strip() if r['done'] else ''
        n=r['k'] in S; c.writerow([r['cid'],r['q'][2],r['q'][5],f"REELS/SCRIPTS/{r['cid']}.md" if n else 'made in December','Cloned voice','.srt + on screen' if n else 'on screen',r['a'],sec and f'{float(sec):.0f}','yes' if os.path.exists(v[:-4]+'.cover.jpg') else 'no','Rendered' if r['done'] else 'In production'])
with open(f'{R}/PUBLISHING/PUBLISHING_TRACKER.csv','w',newline='') as f:
    c=csv.writer(f); c.writerow('date,time,platform,content_id,asset_path,caption,scheduling_status,publication_status,published_url'.split(','))
    for r in row:
        past=r['dt']<datetime.date.today(); u=re.search(r'https://\S+',r['ig'])
        c.writerow([r['dt'],'19:30','Facebook',r['cid'],r['a'],r['cap'],f"Scheduled, id {r['fb']}" if r['fb'] else 'Queued for the daily run','Check on Page' if past else 'Not yet due',f"https://www.facebook.com/{r['fb']}" if r['fb'] and past else ''])
        c.writerow([r['dt'],'19:30','Instagram',r['cid'],r['a'],r['cap'],'Automatic daily run (Instagram has no scheduling in the API)','Published' if u else 'Not yet due',u[0] if u else ''])
        sa=r['a'] if r['reel'] else os.path.dirname(r['a'])+'/story.mp4'
        for p,t in(('Facebook Story','FB ok'),('Instagram Story','IG ok')): c.writerow([r['dt'],'19:30',p,r['cid'],sa,'','Automatic daily run','Published' if t in r['st'] else 'Not yet due',''])
for r in row:
    w(f"CAPTIONS/{r['cid']}.txt",r['cap']); 
    if r['k'] in S:
        bt=S[r['k']][1]; w(f"REELS/SCRIPTS/{r['cid']}.md",f"# {r['q'][2]}\n\nVoice: Robert's cloned voice. Text on screen follows the words.\n\n"+'\n'.join(f'{i+1}. {sh(b)}' for i,b in enumerate(bt))+f"\n\nSources: {r['q'][12]}")
        from jan_scenes import R as SC
        th,_,sc=SC[r['k']]; o=f"# Storyboard: {r['q'][2]}\n\nVisual theme: {th}. Style: {r['q'][5]}. 1080x1920, 30 fps.\n\n| Scene | Voice line | On screen |\n|---|---|---|\n"
        for i,(fb,h) in enumerate(sc):
            n=sc[i+1][0] if i+1<len(sc) else len(bt); tt=re.sub(r'\s+',' ',re.sub(r'<br>',' ',h)); tt=' / '.join(dict.fromkeys(x.strip() for x in re.sub(r'<[^>]+>','|',tt).split('|') if x.strip()))[:260].replace('|','/')
            o+=f"| {i+1} | {' '.join(sh(b) for b in bt[fb:n])} | {tt} |\n"
        w(f"REELS/STORYBOARDS/{r['cid']}.md",o)
w('DISCLAIMERS/DISCLAIMERS.md',f'# Disclaimers\n\n**Long form** (profile, website, long captions):\n\n{DIS}\n\n**Short form on every video and slide:** Education only. Not investment advice.\n\n**Short form in every caption:** Education only. Not investment advice or a recommendation to buy or sell.\n\n**Land and next of kin posts:** General information, not legal advice.\n\n**Made up examples:** say "Example numbers only" or "made up company" on screen or in the caption.')
for f in glob.glob(f'{HERE}/jan_static_docs/*'):
    n=os.path.basename(f); t={'JANUARY_2027_STRATEGY.md':'CONTENT_STRATEGY','RESEARCH_REGISTER.md':'RESEARCH','BRAND_STYLE_GUIDE.md':'BRAND_ASSETS','JANUARY_2027_PERFORMANCE_REVIEW_TEMPLATE.md':'REPORTS'}[n]; shutil.copy(f,f'{R}/{t}/{n}')
print(sum(r['done'] for r in row),'finished',sum(bool(r['fb']) for r in row),'on Facebook')
