#!/usr/bin/env bash
# chromiumfish on a GitHub runner, for the lanes that drive it (`smoke`, `browser:check`, `visual-qa`,
# `test:browser`, `engine:probe`, `readme:check`): `. tools/chromiumfish-runner.sh && pnpm smoke` in a campaign job
# (`.claude/rules/gate.md` `## CI`). Its Linux build ships no `chrome_crashpad_handler`, and Chromium aborts
# without one, so the handler comes from the Chrome for Testing build of the same MAJOR.MINOR.BUILD.
set -euo pipefail

prefix="$HOME/chromiumfish-npm"
handler_sha256=c6083a3be63ffadf9c190f9f13386e7a9d3a6050d305d42604fead007163b6c3
testing=https://storage.googleapis.com/chrome-for-testing-public/151.0.7922.138/linux64/chrome-linux64.zip

# npm refuses a project whose `devEngines` its Node does not match, so it runs outside the tree.
(cd / && npm install --silent --global --prefix "$prefix" chromiumfish@0.2.8 playwright-core@1.60.0)
export CHROMIUMFISH_DIR="$prefix/lib/node_modules/chromiumfish"
node "$CHROMIUMFISH_DIR/dist/cli.js" fetch >/dev/null
chrome=$(find "$HOME/.cache/chromiumfish" -name chrome -type f | head -n 1)
work=$(mktemp -d)
curl -sSfL "$testing" -o "$work/chrome.zip"
unzip -q "$work/chrome.zip" chrome-linux64/chrome_crashpad_handler -d "$work"
echo "$handler_sha256  $work/chrome-linux64/chrome_crashpad_handler" | sha256sum --check --quiet
install -m 755 "$work/chrome-linux64/chrome_crashpad_handler" "$(dirname "$chrome")/"
rm -r "$work"
