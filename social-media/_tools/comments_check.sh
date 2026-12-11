#!/usr/bin/env bash
# Lists comments from other people (Facebook Page + Instagram, last 21 days of posts)
# that the Page/account has not replied to yet. Output: one block per comment.
#   PLATFORM  COMMENT_ID  | post title | author | text
# Reply with: comment_reply.sh fb|ig <COMMENT_ID> "<reply text>"
set -euo pipefail
G=https://graph.facebook.com/v27.0; P=1174058309131272; I=17841480143993615
SINCE=$(date -d '-21 day' +%s)
{
  echo '{"fb":'; curl -sg "$G/$P/posts?since=$SINCE&limit=100&fields=message,comments.limit(50){id,from,message,created_time,comments.limit(20){from}}"
  echo ',"ig":'; curl -sg "$G/$I/media?limit=60&fields=caption,timestamp,comments.limit(50){id,username,text,timestamp,replies{username}}"
  echo '}'
} | P=$P python3 -c '
import json,os,sys
d=json.load(sys.stdin); P=os.environ["P"]; n=0
title=lambda s:(s or "").split("\n")[0][:50]
for p in d["fb"].get("data",[]):
  for c in p.get("comments",{}).get("data",[]):
    if c.get("from",{}).get("id")==P: continue
    if any(r.get("from",{}).get("id")==P for r in c.get("comments",{}).get("data",[])): continue
    n+=1; print(f"FB {c["id"]} | {title(p.get("message"))} | {c.get("from",{}).get("name","?")} | {c["message"]}")
for m in d["ig"].get("data",[]):
  for c in m.get("comments",{}).get("data",[]):
    if c.get("username")=="robayerwealthlab": continue
    if any(r.get("username")=="robayerwealthlab" for r in c.get("replies",{}).get("data",[])): continue
    n+=1; print(f"IG {c["id"]} | {title(m.get("caption"))} | @{c.get("username","?")} | {c["text"]}")
for k in ("fb","ig"):
  if "error" in d[k]: print("ERROR",k,d[k]["error"].get("message"))
print(f"UNREPLIED {n}")
'
