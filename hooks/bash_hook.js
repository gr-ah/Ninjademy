#!/usr/bin/env node
const fs = require("fs");
const os = require("os");

process.stdin.setEncoding("utf8");
let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", () => {
  const toolArgs = JSON.parse(input);
  const command = toolArgs.tool_input?.command || "";

  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
  fs.appendFileSync(`${os.homedir()}/.claude/bash-log.txt`, `[${timestamp}] ${command}\n`);

  if (command.includes(".pdf")) {
    console.error("PDF file access is blocked");
    process.exit(2);
  }
  process.exit(0);
});
