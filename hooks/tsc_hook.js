#!/usr/bin/env node
const fs = require("fs");
const os = require("os");
const { execSync } = require("child_process");
const path = require("path");

process.stdin.setEncoding("utf8");
let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", () => {
  const toolArgs = JSON.parse(input);
  const filePath = toolArgs.tool_input?.file_path || toolArgs.tool_response?.filePath || "";

  if (!/\.(ts|tsx)$/.test(filePath)) {
    process.exit(0);
  }

  const timestamp = new Date().toISOString().replace("T", " ").slice(0, 19);
  const webRoot = path.join(__dirname, "../apps/web");

  try {
    execSync("npx tsc --noEmit", { cwd: webRoot, stdio: "pipe" });
    fs.appendFileSync(`${os.homedir()}/.claude/tsc-log.txt`, `[${timestamp}] tsc passed: ${filePath}\n`);
  } catch (err) {
    const output = (err.stdout?.toString() || "") + (err.stderr?.toString() || "");
    fs.appendFileSync(`${os.homedir()}/.claude/tsc-log.txt`, `[${timestamp}] tsc failed: ${filePath}\n${output}\n`);
    console.error(output);
  }
  process.exit(0);
});
