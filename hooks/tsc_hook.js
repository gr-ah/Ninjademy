#!/usr/bin/env node
const fs = require("fs");
const os = require("os");
const { execSync } = require("child_process");
const path = require("path");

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
  const filePath = toolArgs.tool_input?.file_path || toolArgs.tool_response?.filePath || "";

  if (!/\.(ts|tsx)$/.test(filePath)) {
    process.exit(0);
  }

  const webRoot = path.join(__dirname, "../apps/web");

  try {
    execSync("npx tsc --noEmit", { cwd: webRoot, stdio: "pipe" });
    fs.appendFileSync(`${os.homedir()}/.claude/tsc-log.txt`, `[${localTimestamp()}] tsc passed: ${filePath}\n`);
  } catch (err) {
    const output = (err.stdout?.toString() || "") + (err.stderr?.toString() || "");
    fs.appendFileSync(`${os.homedir()}/.claude/tsc-log.txt`, `[${localTimestamp()}] tsc failed: ${filePath}\n${output}\n`);
    console.error(output);
  }
  process.exit(0);
});
