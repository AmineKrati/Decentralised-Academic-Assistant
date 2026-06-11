import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler.js";
import { answer } from "../services/ai/rag.js";

const router = Router();

/**
 * POST /api/chat — permission-aware RAG. The retrieval step only returns chunks
 * the caller's group is allowed to see, so the LLM can never leak another group's
 * announcements.
 */
router.post(
  "/chat",
  asyncHandler(async (req, res) => {
    const { message } = req.body ?? {};
    if (!message) return res.status(400).json({ error: "message is required" });
    const group = req.identity?.group ?? "";
    const roleName = req.identity?.roleName ?? "NONE";
    const result = await answer({ question: message, group, roleName });
    res.json({ ...result, group });
  }),
);

export default router;
