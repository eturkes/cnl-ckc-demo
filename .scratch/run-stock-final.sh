#!/usr/bin/env bash
set -euo pipefail
cd /home/eturkes/Projects/cnl-ckc-demo/.claude/worktrees/agent-abb05350c55c78cb3
REFERENCE=${1:?reference checkpoint required}
pnpm exec node tools/layout-check.mjs --fail-fast --shots .scratch/layout-shots-stock-fast-valid > .scratch/layout-stock-fast-valid.log 2>&1
printf 'stock full fail-fast rc=0\n'
node .scratch/compare-stock-modes.cjs
cmp .scratch/layout-stock-default-counts.json .scratch/layout-stock-fast-counts.json
printf 'stock default/fail-fast count equality rc=0\n'
bash .scratch/run-layout-faults.sh "$REFERENCE" > .scratch/layout-stock-firing-campaign.log 2>&1
printf 'stock twelve-case campaign rc=0\n'
