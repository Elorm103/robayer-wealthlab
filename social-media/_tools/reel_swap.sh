#!/usr/bin/env bash
# Usage: reel_swap.sh <YYYY-MM-DD> <slot>   (only after the user approved that day's Reels)
# Option 1: the slot's scheduled Facebook image post is replaced by the Reel at the same time.
set -euo pipefail
cd "$(dirname "$0")/.."
G=https://graph.facebook.com/v27.0; P=1174058309131272
case $2 in 1) hm=07:30;; 2) hm=12:15;; 3) hm=18:00;; esac
T=$(TZ=Africa/Accra date -d "$1 $hm" +%s)
old=$(curl -sg "$G/$P/scheduled_posts?fields=id,scheduled_publish_time,attachments{media_type}&limit=100" | T=$T python3 -c '
import json,os,sys
ids=[p["id"] for p in json.load(sys.stdin)["data"] if int(p.get("scheduled_publish_time",0))==int(os.environ["T"])
     and all(a.get("media_type")=="photo" for a in p.get("attachments",{}).get("data",[{}]))]
print(" ".join(ids))')
_tools/reel_schedule.sh "$1" "$2" "$hm"
for i in $old; do
  curl -s -X DELETE "$G/$i" >/dev/null && echo "removed image post $i"
done
