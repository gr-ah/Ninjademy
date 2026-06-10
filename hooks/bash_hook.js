#!/usr/bin/env node
const fs = require("fs");
const os = require("os");

function localTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

process.stdin.setEncoding("utf8");
let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", () => {
  const toolArgs = JSON.parse(input);
  const command = toolArgs.tool_input?.command || "";

  fs.appendFileSync(`${os.homedir()}/.claude/bash-log.txt`, `[${localTimestamp()}] ${command}\n`);
  process.exit(0);
});
