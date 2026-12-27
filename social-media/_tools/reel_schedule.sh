#!/usr/bin/env bash
# Usage: reel_schedule.sh <YYYY-MM-DD> <slot 1|2|3> "<HH:MM Ghana time>"
# Uploads reels/<date>-<slot>-*.mp4 to the Page as a scheduled video (Facebook shows it as a Reel),
# with the matching .txt caption; writes the video id to .fbid. Skips if already scheduled.
set -euo pipefail
cd "$(dirname "$0")/.."
G=https://graph.facebook.com/v27.0; P=1174058309131272
f=$(ls reels/"$1"-"$2"-*.mp4 | head -1); b=${f%.mp4}
[ -f "$b.fbid" ] && { echo "ALREADY SCHEDULED $f $(cat $b.fbid)"; exit 0; }
T=$(TZ=Africa/Accra date -d "$1 $3" +%s)
title=$(head -1 "$b.txt" | python3 -c 'import sys,re;t=sys.stdin.read();print(re.sub(r"\s+"," ",re.sub(r"[^\w\s₵:?,.!#&()\x27-]","",t)).strip())')
id=$(curl -s -X POST "$G/$P/videos" -F published=false -F "scheduled_publish_time=$T" -F "source=@$f" --form-string "title=$title" --form-string "description=$(cat "$b.txt")" | python3 -c 'import json,sys;d=json.load(sys.stdin);print(d.get("id") or d)')
[[ "$id" =~ ^[0-9]+$ ]] || { echo "FAIL $f $id"; exit 1; }
echo "$id" > "$b.fbid"; echo "SCHEDULED $f -> $id at $1 $3"
