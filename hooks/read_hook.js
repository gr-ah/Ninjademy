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
  const readPath = toolArgs.tool_input?.file_path || "";

  fs.appendFileSync(`${os.homedir()}/.claude/reads-log.txt`, `[${localTimestamp()}] read: ${readPath}\n`);
  process.exit(0);
});
