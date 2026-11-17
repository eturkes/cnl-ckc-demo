#!/usr/bin/env bash
set -euo pipefail
cd /home/eturkes/Projects/cnl-ckc-demo/.claude/worktrees/agent-abb05350c55c78cb3
REFERENCE=${1:?reference checkpoint required}
pnpm exec node tools/layout-check.mjs --shots .scratch/layout-shots-final-stock > .scratch/layout-final-stock.log 2>&1
printf 'final stock default rc=0\n'
pnpm exec node tools/layout-check.mjs --fail-fast --shots .scratch/layout-shots-final-stock-fast > .scratch/layout-final-stock-fast.log 2>&1
printf 'final stock fail-fast rc=0\n'
node .scratch/compare-final-stock.cjs
cmp .scratch/layout-final-stock-counts.json .scratch/layout-final-stock-fast-counts.json
printf 'final mode-count equality rc=0\n'
bash .scratch/run-layout-faults.sh "$REFERENCE" > .scratch/layout-final-stock-firings.log 2>&1
printf 'final twelve default firings rc=0\n'
