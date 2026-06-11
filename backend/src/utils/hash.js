import { createHash } from "node:crypto";

/**
 * Computes the SHA-256 digest of a buffer/string and returns it as a 0x-prefixed,
 * 32-byte hex string suitable for a Solidity `bytes32` parameter.
 * Uses Node's built-in crypto only (no external library), per the project spec.
 */
export function sha256Hex(data) {
  const buffer = Buffer.isBuffer(data) ? data : Buffer.from(String(data), "utf8");
  return ("0x" + createHash("sha256").update(buffer).digest("hex"));
}
