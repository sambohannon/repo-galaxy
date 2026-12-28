#!/bin/sh
# Test the atlas and save its pictures, side by side. usage: atlas-check.sh [NAME=QUERY[@WxH]...]
# e.g. atlas-check.sh "godot=?at=godot" "phone=@390x844"   pictures: shots/atlas-NAME.png
cd "$(dirname "$0")"; o=$(mktemp -d)
for p in 1 2 3 4 6 7; do page-test atlas-test.html --timeout 60 --query "?part=$p" >"$o/$p" 2>&1 & done
wait
page-test atlas-test.html --timeout 60 --query "?part=5" >"$o/5" 2>&1   # speed: measured with nothing else running
for a; do v=${a#*=}; z=1440x900; case $v in *@*) z=${v##*@}; v=${v%@*};; esac
 page-test atlas.html --shot "shots/atlas-${a%%=*}.png" --size $z --query "$v" >"$o/s-${a%%=*}" 2>&1 || echo "picture ${a%%=*} failed" & done; wait
cat "$o"/[1-7] | grep -v -e ^PASS -e ' 0 failed'; echo "$(cat "$o"/[1-7] | grep -c ^PASS) passed of $(( $(grep -c 'await t(' atlas-test.html) + 4 ))"   # +4: one test runs for 5 voyages; rm -r "$o"
