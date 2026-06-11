import { createApp } from "./app.js";
import { config, isChainConfigured } from "./config/index.js";
import { store } from "./services/store.js";
import { reindexAll } from "./services/ai/rag.js";

const app = createApp();

app.listen(config.port, () => {
  console.log(`🚀 Backend listening on http://localhost:${config.port}`);
  console.log(`   chain: ${config.rpcUrl} (chainId ${config.chainId})`);
  console.log(`   contracts configured: ${isChainConfigured() ? "yes" : "NO — set addresses in .env"}`);
  console.log(`   ollama: ${config.ollama.baseUrl} (${config.ollama.chatModel} / ${config.ollama.embedModel})`);

  // Rebuild the RAG index from the persisted announcements (best-effort: the
  // API stays fully usable without Ollama, only /api/chat needs the index).
  reindexAll(store)
    .then((chunks) => console.log(`   rag: ${chunks} chunk(s) réindexé(s)`))
    .catch((e) => console.log(`   rag: réindexation sautée — ${e.message}`));
});
