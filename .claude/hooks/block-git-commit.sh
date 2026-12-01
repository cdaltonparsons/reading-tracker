#!/usr/bin/env bash
# PreToolUse hook for Bash. Agents never commit or push in this repo.
# Reads the tool call as JSON on stdin and exits 2 (blocks the call) when the
# command runs `git commit` or `git push` as a word sequence, including after
# && ; | or (. Other git commands and npm run check are allowed.

cmd=$(jq -r '.tool_input.command // ""')

if printf '%s' "$cmd" | grep -Eq '(^|[[:space:];&|(])git[[:space:]]+(commit|push)([[:space:]]|$)'; then
  echo "Blocked: agents never commit or push in this repo. Charlie makes commits. Stop and ask him to commit." >&2
  exit 2
fi

exit 0
