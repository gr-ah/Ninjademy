#!/usr/bin/env bash
input=$(cat)
file=$(echo "$input" | jq -r '.tool_input.file_path // .tool_response.filePath // empty')

timestamp=$(date '+%Y-%m-%d %H:%M:%S')
echo "[$timestamp] wrote: $file" >> ~/.claude/writes-log.txt

if [[ "$file" =~ \.(js|jsx|ts|tsx)$ ]]; then
  cd "$(dirname "$0")/../apps/web"
  npx eslint "$file" --quiet 2>/dev/null || true
fi
