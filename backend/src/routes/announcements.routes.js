import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler.js";
import { requireProfessor } from "../middleware/identity.js";
import { sha256Hex } from "../utils/hash.js";
import { store } from "../services/store.js";
import {
  listOnChainAnnouncements,
  publishAnnouncement,
  verifyAnnouncement,
  getOnChainAnnouncement,
} from "../services/blockchain/index.js";
import { index as ragIndex } from "../services/ai/rag.js";

const router = Router();

function isStaff(identity) {
  return identity?.roleName === "PROFESSOR" || identity?.roleName === "ADMIN";
}

/** GET /api/announcements — list, filtered by the caller's group (staff sees all). */
router.get(
  "/announcements",
  asyncHandler(async (req, res) => {
    const onChain = await listOnChainAnnouncements();
    const group = req.identity?.group ?? "";
    const visible = onChain.filter(
      (a) => isStaff(req.identity) || a.targetGroup === "all" || a.targetGroup === group,
    );
    const announcements = visible.map((a) => {
      const plain = store.getAnnouncement(a.id);
      return {
        ...a,
        content: plain?.content ?? null,
        // integrity: does the stored plaintext still hash to the on-chain value?
        integrity: plain ? sha256Hex(plain.content) === a.contentHash : null,
      };
    });
    res.json({ identity: req.identity, count: announcements.length, announcements });
  }),
);

/** POST /api/announcement — publish on-chain (server-signed as professor) + index for RAG. */
router.post(
  "/announcement",
  requireProfessor,
  asyncHandler(async (req, res) => {
    const { content, category, targetGroup } = req.body ?? {};
    if (!content || !category || !targetGroup) {
      return res
        .status(400)
        .json({ error: "content, category and targetGroup are required" });
    }
    const contentHash = sha256Hex(content);
    const { id, txHash } = await publishAnnouncement({ contentHash, category, targetGroup });
    store.saveAnnouncement(id, {
      content,
      category,
      targetGroup,
      contentHash,
      publisher: req.identity.address,
      txHash,
    });

    // Best-effort RAG indexing — don't fail the publish if Ollama is unreachable.
    let indexed = false;
    try {
      await ragIndex({
        source: "announcement",
        refId: id,
        text: `${category} (groupe ${targetGroup}): ${content}`,
        targetGroup,
      });
      indexed = true;
    } catch (e) {
      console.warn("[rag] announcement indexing skipped:", e.message);
    }

    res.status(201).json({ id, contentHash, txHash, indexed });
  }),
);

/** GET /api/verify/:id — verify integrity against the on-chain record. */
router.get(
  "/verify/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const record = await getOnChainAnnouncement(id);
    const plain = store.getAnnouncement(id);
    const providedHash = req.query.hash;
    let match = null;
    if (providedHash) {
      match = await verifyAnnouncement(id, providedHash);
    } else if (plain) {
      match = await verifyAnnouncement(id, sha256Hex(plain.content));
    }
    res.json({ id, onChainHash: record.contentHash, record, match });
  }),
);

export default router;
