#!/bin/sh
# Puts the newest build online, where every copy of the game looks for it when it starts.
# The "live" branch holds only built files and only ever has one commit, so the repo stays small. Never work on it.
set -e
cd "$(dirname "$0")/.."
npm test >/dev/null 2>&1 || { echo "Tests fail, so nothing was published."; exit 1; }
node build.mjs
GIT_INDEX_FILE="$(mktemp -u)"; export GIT_INDEX_FILE
git --work-tree=dist/live add -f -A .
commit=$(git -c user.name="Claude" -c user.email="noreply@anthropic.com" commit-tree "$(git write-tree)" -m "Version $(sed 's/.*"version":\([0-9]*\).*/\1/' dist/live/latest.json), built from $(git rev-parse --short HEAD)")
rm -f "$GIT_INDEX_FILE"; git push --force origin "$commit:refs/heads/live"
