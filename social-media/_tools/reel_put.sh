#!/usr/bin/env bash
# Usage: reel_put.sh <YYYY-MM-DD> <slot> "<HH:MM>"  schedule the Reel on Facebook, set its cover, then remove the older scheduled copy
# (old id read from <reel>.fbid when <reel>.replace exists). The old copy goes only after the new one is confirmed scheduled.
set -uo pipefail; cd "$(dirname "$0")/.."; G=https://graph.facebook.com/v27.0
f=$(ls reels/"$1"-"$2"-*.mp4 | head -1); b=${f%.mp4}; old=""
if [ -f "$b.replace" ] && [ -f "$b.fbid" ]; then old=$(cat "$b.fbid"); mv "$b.fbid" "$b.oldfbid"; fi
for t in 1 2 3; do r=$(_tools/reel_schedule.sh "$1" "$2" "$3") && break; sleep 5; done; echo "$r"
[ -f "$b.fbid" ] || { [ -n "$old" ] && mv "$b.oldfbid" "$b.fbid"; exit 1; }
id=$(cat "$b.fbid")
for t in 1 2 3 4 5 6; do c=$(curl -s -m 60 -X POST "$G/$id/thumbnails" -F "source=@$b.cover.jpg" -F is_preferred=true); echo "$c" | grep -q '"success": *true' && { echo "  cover ok"; break; }; sleep 8; done
echo "$c" | grep -q '"success": *true' || echo "  COVER FAIL $c"
ok=$(curl -s "$G/$id?fields=published,scheduled_publish_time" | python3 -c 'import json,sys;d=json.load(sys.stdin);print("yes" if d.get("published") is False and d.get("scheduled_publish_time") else d)')
[ "$ok" = yes ] || { echo "  NOT CONFIRMED $ok"; exit 1; }
if [ -n "$old" ]; then echo "  old $old: $(curl -s -X DELETE "$G/$old")"; rm -f "$b.oldfbid" "$b.replace"; fi
