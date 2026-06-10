#!/usr/bin/env node
const fs = require("fs");
const os = require("os");

process.stdin.setEncoding("utf8");
let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", () => {
  const toolArgs = JSON.parse(input);
  const readPath = toolArgs.tool_input?.file_path || "";

  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
  fs.appendFileSync(`${os.homedir()}/.claude/reads-log.txt`, `[${timestamp}] read: ${readPath}\n`);

  if (readPath.endsWith(".pdf")) {
    console.error("PDF file access is blocked");
    process.exit(2);
  }
  process.exit(0);
});
