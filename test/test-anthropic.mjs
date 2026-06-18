import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

const stream = client.messages.stream({
  model: "claude-sonnet-4-6",
  max_tokens: 1024,
  messages: [
    {
      role: "user",
      content: "In one sentence, what makes a great kids' learning game?",
    },
  ],
});

process.stdout.write("Claude: ");

for await (const event of stream) {
  if (
    event.type === "content_block_delta" &&
    event.delta.type === "text_delta"
  ) {
    process.stdout.write(event.delta.text);
  }
}

const final = await stream.finalMessage();
process.stdout.write("\n");
console.log(`\nTokens: ${final.usage.input_tokens} in / ${final.usage.output_tokens} out`);
