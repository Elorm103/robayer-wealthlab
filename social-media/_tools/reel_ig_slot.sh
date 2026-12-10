#!/usr/bin/env bash
# Usage: reel_ig_slot.sh <YYYY-MM-DD> <slot>  publishes that slot's scheduled Reel to Instagram (once).
set -uo pipefail
cd "$(dirname "$0")/.."
f=$(ls reels/"$1"-"$2"-*.fbid 2>/dev/null | head -1)
[ -z "$f" ] && { echo "NO REEL $1 #$2"; exit 0; }
b=${f%.fbid}; [ -f "$b.igdone" ] && { echo "REEL ALREADY ON IG $b"; exit 0; }
r=$(_tools/reel_ig_publish.sh "$(cat $f)" "$b.txt" "$b.mp4") && echo "$r" | tee "$b.igdone"
