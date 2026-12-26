#!/usr/bin/env bash
# Safari with nothing driving it: does it show a page's word at all? And what was
# set on this Mac that decides how it draws.
shot() { screencapture -x "$RUNNER_TEMP/$1.png" && sips -s format jpeg -s formatOptions 60 -Z 1000 "$RUNNER_TEMP/$1.png" --out "$RUNNER_TEMP/$1.jpg" > /dev/null && i=0 && base64 -i "$RUNNER_TEMP/$1.jpg" | tr -d '\n' | fold -w 8000 > "$RUNNER_TEMP/$1.txt" && n=$(grep -c '' "$RUNNER_TEMP/$1.txt") && while read -r part || [ -n "$part" ]; do i=$((i+1)); echo "PICTURE $1 $i/$n $part"; done < "$RUNNER_TEMP/$1.txt"; }
engines() { ps -Ao comm= | grep -o 'com.apple.WebKit[A-Za-z.]*$' | sort | uniq -c | tr -s ' ' | tr '\n' ','; echo; }
echo '<!doctype html><title>words</title><body style="background:#123;color:#fff;font:bold 160px sans-serif">Words' > "$RUNNER_TEMP/words.html"
(cd "$RUNNER_TEMP" && python3 -m http.server 8123 > /dev/null 2>&1 &)
sleep 1
sw_vers; sysctl -n hw.model hw.ncpu hw.memsize kern.boottime; uptime
system_profiler SPDisplaysDataType 2>/dev/null | head -30
echo "set for WebKit and Safari:"; defaults read -g 2>/dev/null | grep -i webkit; defaults read com.apple.Safari 2>&1 | head -60; defaults read com.apple.WebKit 2>&1 | head
open -a Safari http://127.0.0.1:8123/words.html; sleep 12; echo "Safari, not driven: $(engines)"; shot safari-undriven
log show --last 1m --style compact --predicate 'eventMessage CONTAINS "IOSurface" OR eventMessage CONTAINS[c] "GPUProcess" OR (process == "kernel" AND eventMessage CONTAINS "WebKit" AND eventMessage CONTAINS "deny")' 2>/dev/null | cut -c1-260 | sort -k5 | uniq -c -f4 | head -30
osascript -e 'quit application "Safari"'; sleep 2; pkill -x Safari; pkill -f com.apple.WebKit; sleep 2
# Any other program with a web view of the system's: Quick Look draws a page by the same engine.
qlmanage -t -s 800 -o "$RUNNER_TEMP" "$RUNNER_TEMP/words.html" 2>&1 | tail -2; ls -la "$RUNNER_TEMP"/*.html.png 2>/dev/null
