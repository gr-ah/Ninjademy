import Anthropic from "@anthropic-ai/sdk";

export const AI_MODEL = "claude-haiku-4-5-20251001";

let _client: Anthropic | null = null;

// Lazy getter avoids instantiating the client at module load time
// (prevents browser-env detection errors in jsdom test environments).
export function getAnthropicClient(): Anthropic {
  if (!_client) {
    _client = new Anthropic({ apiKey: process.env["ANTHROPIC_API_KEY"] });
  }
  return _client;
}
