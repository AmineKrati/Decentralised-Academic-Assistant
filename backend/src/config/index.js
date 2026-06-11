import "dotenv/config";

/** Centralised, validated configuration loaded from backend/.env. */
function splitCsv(value) {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? "development",
  corsOrigins: splitCsv(process.env.CORS_ORIGIN),

  // Blockchain
  rpcUrl: process.env.RPC_URL ?? "http://127.0.0.1:8545",
  chainId: Number(process.env.CHAIN_ID ?? 31337),
  backendPrivateKey: process.env.BACKEND_PRIVATE_KEY || null,
  addresses: {
    roleManager: process.env.ROLE_MANAGER_ADDRESS || null,
    announcementLog: process.env.ANNOUNCEMENT_LOG_ADDRESS || null,
    documentRegistry: process.env.DOCUMENT_REGISTRY_ADDRESS || null,
    acknowledgmentLog: process.env.ACKNOWLEDGMENT_LOG_ADDRESS || null,
  },

  // AI / RAG (Ollama)
  ollama: {
    baseUrl: process.env.OLLAMA_BASE_URL ?? "http://127.0.0.1:11434",
    chatModel: process.env.OLLAMA_CHAT_MODEL ?? "llama3.1",
    embedModel: process.env.OLLAMA_EMBED_MODEL ?? "nomic-embed-text",
  },
  rag: {
    topK: Number(process.env.RAG_TOP_K ?? 4),
    chunkSize: Number(process.env.RAG_CHUNK_SIZE ?? 500),
    chunkOverlap: Number(process.env.RAG_CHUNK_OVERLAP ?? 50),
  },
};

/** True if all four contract addresses are configured. */
export function isChainConfigured() {
  return Object.values(config.addresses).every(Boolean);
}
