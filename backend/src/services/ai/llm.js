import { config } from "../../config/index.js";

/** Calls Ollama's /api/chat endpoint (non-streaming) and returns the reply text. */
export async function chat(messages, { model = config.ollama.chatModel } = {}) {
  let res;
  try {
    res = await fetch(`${config.ollama.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, messages, stream: false }),
    });
  } catch (e) {
    throw Object.assign(
      new Error(`Cannot reach Ollama at ${config.ollama.baseUrl}. Is it running?`),
      { status: 502, cause: e },
    );
  }
  if (!res.ok) {
    throw Object.assign(new Error(`Ollama chat failed (${res.status})`), { status: 502 });
  }
  const data = await res.json();
  return data.message?.content ?? "";
}
