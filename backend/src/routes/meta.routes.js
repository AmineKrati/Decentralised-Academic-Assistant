import { Router } from "express";
import { isChainConfigured, config } from "../config/index.js";
import { vectorStore } from "../services/ai/rag.js";

const router = Router();

router.get("/health", async (_req, res) => {
  // Quick Ollama ping with a short timeout so the health endpoint stays fast.
  let ollamaReachable = false;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 1200);
    await fetch(`${config.ollama.baseUrl}/api/ping`, { signal: controller.signal });
    clearTimeout(timeout);
    ollamaReachable = true;
  } catch (e) {
    ollamaReachable = false;
  }

  res.json({
    status: "ok",
    chainConfigured: isChainConfigured(),
    indexedChunks: vectorStore.size(),
    ollama: { reachable: ollamaReachable, baseUrl: config.ollama.baseUrl, model: config.ollama.chatModel },
  });
});

/** Returns the caller's on-chain identity (role + group), resolved from the header. */
router.get("/me", (req, res) => {
  res.json({ identity: req.identity });
});

export default router;
