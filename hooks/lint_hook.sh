#!/usr/bin/env bash
input=$(cat)
file=$(echo "$input" | jq -r '.tool_input.file_path // .tool_response.filePath // empty')
if [[ "$file" =~ \.(js|jsx|ts|tsx)$ ]]; then
  cd "$(dirname "$0")/../apps/web"
  npx eslint "$file" --quiet 2>/dev/null || true
fi
