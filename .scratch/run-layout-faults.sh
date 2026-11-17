#!/usr/bin/env bash
set -euo pipefail
ROOT=/home/eturkes/Projects/cnl-ckc-demo/.claude/worktrees/agent-abb05350c55c78cb3
cd "$ROOT"
REFERENCE=${1:?reference commit required}
printf 'fault\trevision\trc\texpected\tevidence\n' > .scratch/layout-firing.tsv
for fault in strict focus-only sizes gap cap invisible dpr parallel arrows always hinted font; do
  git show "$REFERENCE:src/network/canvas.ts" > src/network/canvas.ts
  if [[ "$fault" == font ]]; then
    git add src/network/canvas.ts
    git commit -m 'test(g4b reference): prior firing defect cleared → restore independent Canvas reference'
    cp src/app.css .scratch/app.css.reference
    python -I - <<'PY'
import re
p='src/app.css'
s=open(p).read()
s,n=re.subn(r"@font-face\s*\{(?=[^}]*font-family: 'Atkinson Hyperlegible Next')[^}]*\}\s*",'',s)
assert n==2,n
open(p,'w').write(s)
PY
    git add src/app.css
    git commit -m 'test(g4b font witness): shipped font faces absent → require R1 refusal'
    expected=R1
  else
    python -I - "$fault" <<'PY'
import sys
p='src/network/canvas.ts';s=open(p).read();old="const FAULT: string = 'none';"
assert s.count(old)==1
s=s.replace(old,f"const FAULT: string = '{sys.argv[1]}';")
open(p,'w').write(s)
PY
    case "$fault" in
      strict|focus-only|dpr|always) expected=R3;;
      sizes|hinted) expected=R1;;
      gap|cap) expected=R2;;
      invisible) expected=R3PX;;
      parallel|arrows) expected=R6;;
    esac
    git add src/network/canvas.ts
    git commit -m "test(g4b $fault witness): one Canvas contract defect planted → require $expected refusal"
  fi
  revision=$(git rev-parse HEAD)
  set +e
  pnpm exec node tools/layout-check.mjs --shots ".scratch/layout-shots-$fault" > ".scratch/layout-fire-$fault.log" 2>&1
  rc=$?
  set -e
  evidence=$(/usr/bin/grep -a -m1 "^layout-check: $expected:" ".scratch/layout-fire-$fault.log" || true)
  printf '%s\t%s\t%s\t%s\t%s\n' "$fault" "$revision" "$rc" "$expected" "$evidence" >> .scratch/layout-firing.tsv
  printf 'FIRING %s rc=%s %s\n' "$fault" "$rc" "$evidence"
  if [[ "$rc" != 1 || -z "$evidence" ]] || /usr/bin/grep -a -Eq "^layout-check: ((HARNESS|PAGE):|EXIT[: ])" ".scratch/layout-fire-$fault.log"; then
    printf 'Unexpected witness verdict. Stop without credit.\n' >&2
    exit 1
  fi
  if [[ "$fault" == strict ]]; then
    set +e
    pnpm exec node tools/layout-check.mjs --fail-fast --shots .scratch/layout-shots-fast-red > .scratch/layout-fast-red.log 2>&1
    fast_rc=$?
    set -e
    printf 'FAIL-FAST strict rc=%s\n' "$fast_rc"
    if [[ "$fast_rc" != 1 ]] || ! /usr/bin/grep -a -q '^layout-check: R3:' .scratch/layout-fast-red.log || /usr/bin/grep -a -Eq '^layout-check: ((HARNESS|PAGE):|EXIT[: ])' .scratch/layout-fast-red.log; then
      printf 'Fail-fast red validation failed.\n' >&2; exit 1
    fi
    git add -f .scratch/layout-fast-red.log
  fi
  python -I - <<'PY'
p='.scratch/agents/tester-12.md';s=open(p).read();rows=open('.scratch/layout-firing.tsv').read().splitlines()[1:]
line=next(x for x in s.splitlines() if x.startswith('| FIRE |'))
new=f"| FIRE | pass: {len(rows)}/12 independent wrong-adapter/page checkpoints refused; remaining witnesses pending until their recorded run. No timeout credited. | .scratch/layout-firing.tsv: fault, tested revision, rc 1, named predicate + first offending id; commands pnpm exec node tools/layout-check.mjs --shots .scratch/layout-shots-<fault>. |"
s=s.replace(line,new);open(p,'w').write(s)
PY
  git add -f .scratch/layout-firing.tsv ".scratch/layout-fire-$fault.log" .scratch/agents/tester-12.md
  git commit -m "test(g4b $fault firing): planted renderer defect → $expected rejects it" -m "Tested revision $revision. Command pnpm exec node tools/layout-check.mjs --shots .scratch/layout-shots-$fault. rc $rc. $evidence"
  if [[ "$fault" == font ]]; then
    cp .scratch/app.css.reference src/app.css
    git add src/app.css
    git commit -m 'test(g4b font restore): missing-face witness recorded → restore shipped app.css byte-for-byte'
    cmp -s src/app.css .scratch/app.css.reference
    rm .scratch/app.css.reference
  fi
done
printf 'All firing checkpoints complete; reference adapter + app.css restored.\n'
