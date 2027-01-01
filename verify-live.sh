#!/bin/sh
# Verify the deployed site itself. Usage: ./verify-live.sh https://7medhat7.github.io/mizan-engineering/
set -eu
BASE="${1:-https://7medhat7.github.io/mizan-engineering/}"
LOCAL="$(cd "$(dirname "$0")" && pwd)"

echo "== asset parity (live vs local build)"
for f in assets/js/core/calc.js assets/js/ui/views-lib.js assets/js/ui/selftest.js data/calculators.json index.html sw.js; do
  live=$(curl -fsS "$BASE$f" | sha256sum | cut -d' ' -f1)
  here=$(sha256sum "$LOCAL/$f" | cut -d' ' -f1)
  if [ "$live" = "$here" ]; then echo "   OK   $f"; else echo "   DIFF $f  live=$live local=$here"; fi
done

echo "== in-page self test on the deployed URL"
for spec in "390:ar:dark" "320:en:light" "768:ar:light" "1440:en:light" "1024:en:dark"; do
  w=${spec%%:*}; rest=${spec#*:}; lang=${rest%%:*}; theme=${rest#*:}
  out=/tmp/live-$w-$lang-$theme.html
  google-chrome --headless=new --no-sandbox --disable-gpu --window-size=$w,900 \
    --virtual-time-budget=25000 --dump-dom \
    "$BASE?selftest=1&lang=$lang&theme=$theme" > "$out" 2>/dev/null || true
  python3 - "$out" "$w/$lang/$theme" <<'PY'
import re, json, sys
path, label = sys.argv[1], sys.argv[2]
html = open(path, errors='ignore').read()
m = re.search(r'<pre id="selftest-result">(.*?)</pre>', html, re.S)
if not m:
    print(f"   {label}: no report (page did not finish the self test)")
else:
    d = json.loads(m.group(1))
    print(f"   {label}: {d['total']} checks, {len(d['failures'])} failures")
    for f in d['failures'][:6]:
        print("      !", f)
PY
done
