#!/bin/sh
# Puts the newest DropEverything.exe online for download, together with the files that older copies use to update themselves.
# The "live" branch holds only built files and only ever has one commit, so the repo stays small. Never work on it.
set -e
cd "$(dirname "$0")/.."
npm test >/dev/null 2>&1 || { echo "Tests fail, so nothing was published."; exit 1; }
node build.mjs
# Every world of every song has to draw without a complaint from the graphics card.
CHROME=${CHROME:-/usr/bin/google-chrome} sh tools/slot.sh node tests/browser/shaders.mjs || { echo "Some worlds don't draw, so nothing was published."; exit 1; }
node tools/check-exe.mjs
GIT_INDEX_FILE="$(mktemp -u)"; export GIT_INDEX_FILE
git --work-tree=dist/live add -f -A .
commit=$(git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit-tree "$(git write-tree)" -m "Version $(sed 's/.*"version":\([0-9]*\).*/\1/' dist/live/latest.json), built from $(git rev-parse --short HEAD)")
rm -f "$GIT_INDEX_FILE"; git push --force origin "$commit:refs/heads/live"
