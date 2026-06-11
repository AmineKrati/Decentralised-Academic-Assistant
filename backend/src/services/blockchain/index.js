import { encodeFunctionData, parseEventLogs } from "viem";
import { config } from "../../config/index.js";
import { publicClient } from "./client.js";
import { abis, contracts, requireContract } from "./contracts.js";

export const ROLE_NAMES = ["NONE", "STUDENT", "PROFESSOR", "ADMIN"];

/** Reads an account's role + group from RoleManager. */
export async function getIdentity(address) {
  const rm = requireContract("roleManager");
  const [role, group] = await Promise.all([
    rm.read.getRole([address]),
    rm.read.getGroup([address]),
  ]);
  const roleNum = Number(role);
  return { address, role: roleNum, roleName: ROLE_NAMES[roleNum] ?? "NONE", group };
}

/** Returns true if the address may publish (PROFESSOR or ADMIN). */
export async function canPublish(address) {
  const id = await getIdentity(address);
  return id.roleName === "PROFESSOR" || id.roleName === "ADMIN";
}

function serialiseAnnouncement(id, record) {
  return {
    id: Number(id),
    contentHash: record.contentHash,
    category: record.category,
    targetGroup: record.targetGroup,
    publisher: record.publisher,
    timestamp: Number(record.timestamp),
  };
}

/** Reads every announcement from the chain (source of truth for existence + hash). */
export async function listOnChainAnnouncements() {
  const log = requireContract("announcementLog");
  const count = Number(await log.read.getCount());
  const items = [];
  for (let i = 0; i < count; i++) {
    const record = await log.read.getAnnouncement([BigInt(i)]);
    items.push(serialiseAnnouncement(i, record));
  }
  return items;
}

/** Publishes an announcement on-chain (server-signed) and returns its id + txHash. */
export async function publishAnnouncement({ contentHash, category, targetGroup }) {
  const log = requireContract("announcementLog");
  const hash = await log.write.publish([contentHash, category, targetGroup]);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const events = parseEventLogs({
    abi: abis.announcementLog,
    logs: receipt.logs,
    eventName: "AnnouncementPublished",
  });
  const id = Number(events[0].args.id);
  return { id, txHash: hash };
}

/** Verifies a hash against an on-chain announcement record. */
export async function verifyAnnouncement(id, contentHash) {
  const log = requireContract("announcementLog");
  return log.read.verify([BigInt(id), contentHash]);
}

export async function getOnChainAnnouncement(id) {
  const log = requireContract("announcementLog");
  const record = await log.read.getAnnouncement([BigInt(id)]);
  return serialiseAnnouncement(id, record);
}

/** Registers a document hash on-chain (server-signed) and returns its id + txHash. */
export async function registerDocument({ sha256Hash, fileName, targetGroup }) {
  const reg = requireContract("documentRegistry");
  const hash = await reg.write.register([sha256Hash, fileName, targetGroup]);
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const events = parseEventLogs({
    abi: abis.documentRegistry,
    logs: receipt.logs,
    eventName: "DocumentRegistered",
  });
  const id = Number(events[0].args.id);
  return { id, txHash: hash };
}

/** Checks whether any document with this digest is registered on-chain. */
export async function isDocumentRegistered(sha256Hash) {
  const reg = requireContract("documentRegistry");
  return reg.read.isRegistered([sha256Hash]);
}

/**
 * Builds the (unsigned) transaction the STUDENT must sign with MetaMask to
 * acknowledge an announcement. We never sign this server-side: the student's own
 * signature is the cryptographic proof of receipt (non-repudiation).
 */
export function buildAcknowledgeTx(announcementId) {
  const address = config.addresses.acknowledgmentLog;
  if (!address) {
    throw Object.assign(new Error("AcknowledgmentLog not configured"), { status: 503 });
  }
  const data = encodeFunctionData({
    abi: abis.acknowledgmentLog,
    functionName: "acknowledge",
    args: [BigInt(announcementId)],
  });
  return { to: address, data, chainId: config.chainId };
}

/** Reads the list of students who acknowledged an announcement (prof tracker). */
export async function getAcknowledgers(announcementId) {
  const ack = requireContract("acknowledgmentLog");
  const list = await ack.read.getAcknowledgers([BigInt(announcementId)]);
  const withTimes = await Promise.all(
    list.map(async (student) => ({
      student,
      timestamp: Number(await ack.read.acknowledgedAt([BigInt(announcementId), student])),
    })),
  );
  return withTimes;
}

export async function hasAcknowledged(announcementId, student) {
  const ack = requireContract("acknowledgmentLog");
  return ack.read.hasAcknowledged([BigInt(announcementId), student]);
}
