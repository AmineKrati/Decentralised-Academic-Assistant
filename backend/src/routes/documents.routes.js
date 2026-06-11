import { Router } from "express";
import multer from "multer";
import { asyncHandler } from "../middleware/errorHandler.js";
import { requireProfessor } from "../middleware/identity.js";
import { sha256Hex } from "../utils/hash.js";
import { store } from "../services/store.js";
import { registerDocument, isDocumentRegistered } from "../services/blockchain/index.js";
import { extractText } from "../services/ai/extractText.js";
import { index as ragIndex } from "../services/ai/rag.js";

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});
const router = Router();

function isStaff(identity) {
  return identity?.roleName === "PROFESSOR" || identity?.roleName === "ADMIN";
}

/** POST /api/document — upload file, compute SHA-256 (node:crypto), register on-chain. */
router.post(
  "/document",
  requireProfessor,
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "file is required (multipart field 'file')" });
    }
    const { targetGroup } = req.body;
    if (!targetGroup) return res.status(400).json({ error: "targetGroup is required" });

    const sha256 = sha256Hex(req.file.buffer);
    const { id, txHash } = await registerDocument({
      sha256Hash: sha256,
      fileName: req.file.originalname,
      targetGroup,
    });

    // Bonus "Analyse PDF auto" — extract the text (PDF/HTML/txt…) so the RAG
    // agent can answer questions about the document. Best-effort on both steps:
    // anchoring on-chain stays the source of truth and never depends on this.
    let text = null;
    let indexed = false;
    try {
      text = await extractText(req.file.originalname, req.file.buffer, req.file.mimetype);
    } catch (e) {
      console.warn("[rag] document text extraction failed:", e.message);
    }
    if (text) {
      try {
        await ragIndex({
          source: "document",
          refId: id,
          text: `Document "${req.file.originalname}" (groupe ${targetGroup}):\n${text}`,
          targetGroup,
        });
        indexed = true;
      } catch (e) {
        console.warn("[rag] document indexing skipped:", e.message);
      }
    }

    store.saveDocument(id, {
      fileName: req.file.originalname,
      sha256,
      targetGroup,
      txHash,
      registrar: req.identity.address,
      // persisted so reindexAll() can rebuild the vector store after a restart
      text,
    });
    res.status(201).json({
      id,
      sha256,
      fileName: req.file.originalname,
      txHash,
      readable: text !== null,
      indexed,
    });
  }),
);

/** POST /api/document/verify — recompute SHA-256 of an uploaded file, check on-chain. */
router.post(
  "/document/verify",
  upload.single("file"),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "file is required" });
    const sha256 = sha256Hex(req.file.buffer);
    const registered = await isDocumentRegistered(sha256);
    res.json({ sha256, registered });
  }),
);

/** GET /api/documents — list registered documents, filtered by the caller's group. */
router.get(
  "/documents",
  asyncHandler(async (req, res) => {
    const group = req.identity?.group ?? "";
    const documents = store
      .allDocuments()
      .filter((d) => isStaff(req.identity) || d.targetGroup === "all" || d.targetGroup === group);
    res.json({ count: documents.length, documents });
  }),
);

export default router;
