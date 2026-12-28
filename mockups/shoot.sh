#!/bin/sh
# Save a picture of every mockup and view into ../shots, all at once. usage: shoot.sh [a|b|c]
cd "$(dirname "$0")"
for f in ${1:-?}-*.html; do for v in galaxy system; do page-test "$f" --shot "../shots/${f%.html}-$v.png" --size 1440x900 --query "?v=$v" 2>&1 | grep -v ^saved & done; done; wait
