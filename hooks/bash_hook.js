#!/usr/bin/env node
process.stdin.setEncoding("utf8");
let input = "";
process.stdin.on("data", (d) => (input += d));
process.stdin.on("end", () => {
  const toolArgs = JSON.parse(input);
  const command = toolArgs.tool_input?.command || "";
  if (command.includes(".pdf")) {
    console.error("PDF file access is blocked");
    process.exit(2);
  }
  process.exit(0);
});
