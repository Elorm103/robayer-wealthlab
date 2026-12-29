#!/usr/bin/env bash
# jan_promote.sh <DD>: schedule January day DD, then retire the older Reel that held that date (files kept in reels/spare, Facebook copy removed)
cd "$(dirname "$0")/.."; G=https://graph.facebook.com/v27.0; D=2027-01-$1; olds=()
new=$(python3 -c "import sys;sys.path.insert(0,'_tools');from jan_calendar import C;print(C[int('$1')][1])")
for f in reels/$D-5-evening-*; do case "$f" in *-evening-$new.*) ;; *) mv "$f" reels/spare/; [[ "$f" == *.fbid ]] && olds+=("reels/spare/$(basename "$f")");; esac; done
if [ -d carousels/$D-5-evening-$new ]; then _tools/carousel_fb.sh carousels/$D-5-evening-$new 19:30 || exit 1
else
  v=reels/$D-5-evening-$new.mp4; s=$(ffprobe -v error -show_entries format=duration -of csv=p=0 $v); n=$(ffprobe -v error -show_entries stream=codec_type -of csv=p=0 $v | wc -l)
  python3 -c "import sys;sys.exit(not(20<$s<60 and $n==2))" || { echo "QC FAIL $v ${s}s $n streams"; exit 1; }
  [ "$1" -ge 28 ] && { echo "HOLD $D (outside Facebook's window; daily run will schedule)"; exit 0; }
  _tools/reel_put.sh $D 5 19:30 || exit 1; fi
for o in "${olds[@]}"; do echo "  retired $(cat $o): $(curl -s -X DELETE "$G/$(cat $o)")"; rm "$o"; done
