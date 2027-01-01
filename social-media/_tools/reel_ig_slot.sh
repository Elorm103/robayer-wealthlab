#!/usr/bin/env bash
# Usage: reel_ig_slot.sh <YYYY-MM-DD> <slot>  publishes that slot's scheduled Reel to Instagram (once).
set -uo pipefail
cd "$(dirname "$0")/.."
f=$(ls reels/"$1"-"$2"-*.fbid 2>/dev/null | head -1)
if [ -z "$f" ]; then f=$(ls reels/"$1"-"$2"-*.igonly 2>/dev/null | head -1); fi
[ -z "$f" ] && { echo "NO REEL $1 #$2"; exit 0; }
b=${f%.*}; [ -f "$b.igdone" ] && { echo "REEL ALREADY ON IG $b"; exit 0; }
fb=""; [ "${f##*.}" = fbid ] && fb=$(cat "$f")
# Instagram-only Reels have no Facebook thumbnail: use the frame at 2.5 s (the cover frame).
# posted by hand already? (same opening words among the latest posts) -> mark it, never post twice
h=$(curl -s "https://graph.facebook.com/v27.0/17841480143993615/media?fields=caption,permalink&limit=10" | python3 -c '
import json,sys,re
n=lambda x: re.sub(r"\W+","",x).lower()[:40]
w=n(open(sys.argv[1]).read())
try: print(next((m["permalink"] for m in json.load(sys.stdin)["data"] if w and n(m.get("caption",""))==w),""))
except Exception: pass' "$b.txt")
[ -n "$h" ] && { echo "REEL ALREADY ON PROFILE $h" | tee "$b.igdone"; exit 0; }
r=$(THUMB_OFFSET=2500 _tools/reel_ig_publish.sh "$fb" "$b.txt" "$b.mp4"); x=$?
# upload host down (31 Dec 2026): nothing was published yet, so let Instagram fetch the Facebook copy by link instead
if [ $x -ne 0 ]; then echo "$r"; case "$r" in "IG UPLOAD ERROR"*) [ -n "$fb" ] && { r=$(_tools/reel_ig_publish.sh "$fb" "$b.txt"); x=$?; [ $x -ne 0 ] && echo "BY LINK: $r"; };; esac; fi
[ $x -eq 0 ] && echo "$r" | tee "$b.igdone"
exit $x
