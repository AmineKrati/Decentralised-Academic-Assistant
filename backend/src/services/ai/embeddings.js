import { config } from "../../config/index.js";

/** Returns the embedding vector (number[]) for a piece of text, via Ollama. */
export async function embed(text, { model = config.ollama.embedModel } = {}) {
  let res;
  try {
    res = await fetch(`${config.ollama.baseUrl}/api/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model, prompt: text }),
    });
  } catch (e) {
    throw Object.assign(
      new Error(`Cannot reach Ollama at ${config.ollama.baseUrl}. Is it running?`),
      { status: 502, cause: e },
    );
  }
  if (!res.ok) {
    throw Object.assign(new Error(`Ollama embeddings failed (${res.status})`), { status: 502 });
  }
  const data = await res.json();
  return data.embedding;
}
