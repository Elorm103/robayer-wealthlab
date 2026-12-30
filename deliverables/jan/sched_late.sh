#!/usr/bin/env bash
# Schedule the Jan 29 and Jan 31 albums (17:00 UTC) and the Jan 30 Reel. Facebook only allows 30 days ahead,
# plus the Jan 28 and Jan 30 Reels. Runs on or after Jan 2. Skips anything already queued. Usage: sched_late.sh <folder with the Reel mp4s>
set -euo pipefail
J="$(cd "$(dirname "$0")" && pwd)"; P=493146757216211; G=https://graph.facebook.com/v21.0
T=$(curl -s "$G/$P?fields=access_token" | python3 -c "import sys,json;print(json.load(sys.stdin).get('access_token',''))")
[ -n "$T" ] || { K=/tmp/claude-0/s/652789878293/scratchpad/wp_tok; [ -f "$K" ] && T=$(cat "$K"); }
[ -n "$T" ] || { echo "no page token available"; exit 1; }
Q=$(curl -sg "$G/$P/scheduled_posts?fields=scheduled_publish_time&limit=100&access_token=$T")
has(){ python3 -c "import json,sys;print(any(int(p['scheduled_publish_time'])==$1 for p in json.loads(sys.argv[1])['data']))" "$Q"; }
for D in 2027-01-29 2027-01-31; do
  TS=$(date -u -d "${D}T17:00:00Z" +%s); [ "$(has $TS)" = True ] && { echo "$D already scheduled"; continue; }
  ARGS=(); i=0
  for f in $(python3 -c "import json;print(' '.join(json.load(open('$J/slides_j2.json'))['$D']['files']))"); do
    id=$(curl -s -X POST "$G/$P/photos" -F "source=@$J/$f" --form-string "published=false" --form-string "temporary=true" --form-string "access_token=$T" | python3 -c "import sys,json;print(json.load(sys.stdin)['id'])")
    ARGS+=(--form-string "attached_media[$i]={\"media_fbid\":\"$id\"}"); i=$((i+1))
  done
  CAP=$(python3 -c "import json;print(json.load(open('$J/slides_j2.json'))['$D']['caption'])")
  curl -s -X POST "$G/$P/feed" "${ARGS[@]}" --form-string "message=$CAP" --form-string "published=false" --form-string "scheduled_publish_time=$TS" --form-string "access_token=$T"; echo " $D album $i photos"
done
R=${1:-}   # folder holding j2-r6.mp4, j2-r7.mp4 and their _cover.png
for x in "2027-01-28 j2-r6 No More Tears" "2027-01-30 j2-r7 Today Is the Day"; do
  read D ID TITLE <<<"$x"; TS=$(date -u -d "${D}T17:00:00Z" +%s)
  if [ "$(has $TS)" = True ]; then echo "$D Reel already scheduled"; continue; fi
  [ -f "$R/$ID.mp4" ] || { echo "$D Reel file not found: $R/$ID.mp4"; continue; }
  curl -s -X POST "$G/$P/videos" -F "source=@$R/$ID.mp4" -F "thumb=@$R/${ID}_cover.png" --form-string "title=$TITLE" \
    --form-string "description=$(cat "$J/${ID/-/}_cap.txt")" --form-string "published=false" --form-string "scheduled_publish_time=$TS" --form-string "access_token=$T"; echo " $D Reel"
done
