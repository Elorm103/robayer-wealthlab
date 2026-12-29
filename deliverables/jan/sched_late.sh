#!/usr/bin/env bash
# Schedule the Jan 29 and Jan 31 albums (17:00 UTC) and the Jan 30 Reel. Facebook only allows 30 days ahead,
# so this runs on or after Jan 2. Skips anything already in the queue. Usage: sched_late.sh <path to j2-r7.mp4> <cover.png>
set -euo pipefail
J="$(cd "$(dirname "$0")" && pwd)"; P=493146757216211; G=https://graph.facebook.com/v21.0
T=$(curl -s "$G/$P?fields=access_token" | python3 -c "import sys,json;print(json.load(sys.stdin)['access_token'])")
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
TS=$(date -u -d "2027-01-30T17:00:00Z" +%s)
if [ "$(has $TS)" = True ]; then echo "Jan 30 Reel already scheduled"; elif [ -f "${1:-}" ]; then
  curl -s -X POST "$G/$P/videos" -F "source=@$1" -F "thumb=@$2" --form-string "title=Today Is the Day" \
    --form-string "description=$(cat "$J/j2r7_cap.txt")" --form-string "published=false" --form-string "scheduled_publish_time=$TS" --form-string "access_token=$T"; echo " Jan 30 Reel"
else echo "Jan 30 Reel file not found: ${1:-none}"; fi
