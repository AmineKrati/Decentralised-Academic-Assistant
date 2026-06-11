import { Router } from "express";
import { asyncHandler } from "../middleware/errorHandler.js";
import { requireStudent } from "../middleware/identity.js";
import {
  buildAcknowledgeTx,
  getAcknowledgers,
  hasAcknowledged,
} from "../services/blockchain/index.js";

const router = Router();

/**
 * POST /api/acknowledge/:id — returns the (unsigned) transaction the student must
 * sign with MetaMask. We deliberately do NOT sign server-side: the student's own
 * wallet signature is the cryptographic, non-repudiable proof of receipt.
 */
router.post(
  "/acknowledge/:id",
  requireStudent,
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const already = await hasAcknowledged(id, req.identity.address);
    const transaction = buildAcknowledgeTx(id);
    res.json({
      announcementId: id,
      alreadyAcknowledged: already,
      transaction,
      hint: "Send this transaction with MetaMask from the student wallet to record the acknowledgment on-chain.",
    });
  }),
);

/** GET /api/acknowledgments/:id — list students who acknowledged (professor tracker). */
router.get(
  "/acknowledgments/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const acknowledgers = await getAcknowledgers(id);
    res.json({ announcementId: id, count: acknowledgers.length, acknowledgers });
  }),
);

export default router;
