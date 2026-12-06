for day, items in posts.items():
    out = os.path.join(ROOT, day); os.makedirs(out, exist_ok=True)
    spec = []
    for f,k,t,b,c,u,cap in items:
        spec.append(dict(file=f+".jpg",kicker=k,title=t,body=b,cta=c,url=u))
        open(os.path.join(out,f+".txt"),"w").write(cap.strip()+"\n")
    json.dump(spec, open(os.path.join(ROOT,"_tools",day+".json"),"w"), ensure_ascii=False, indent=1)
print("ok")
