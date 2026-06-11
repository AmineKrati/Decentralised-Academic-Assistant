import { createPublicClient, createWalletClient, defineChain, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const BASE = "http://localhost:3000";
const PROF = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const STU1 = "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const STU2 = "0x90F79bf6EB2c4f870365E785982E1f101E93b906";

const chain = defineChain({
  id: 31337, name: "hh",
  nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: ["http://127.0.0.1:8545"] } },
});
const pub = createPublicClient({ chain, transport: http() });

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log("  ✅", name); }
  else { fail++; console.log("  ❌", name, extra ? "→ " + JSON.stringify(extra) : ""); }
}
async function api(path, { method = "GET", headers = {}, body } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  return { status: res.status, json: await res.json().catch(() => null) };
}
async function studentSends(pk, tx) {
  const acct = privateKeyToAccount(pk);
  const w = createWalletClient({ account: acct, chain, transport: http() });
  const hash = await w.sendTransaction({ to: tx.to, data: tx.data });
  return pub.waitForTransactionReceipt({ hash });
}

console.log("\n── meta ──");
let r = await api("/api/health");
check("health ok + chain configured", r.status === 200 && r.json.chainConfigured === true, r.json);
r = await api("/api/me", { headers: { "x-wallet-address": PROF } });
check("prof identity = PROFESSOR", r.json?.identity?.roleName === "PROFESSOR", r.json?.identity);
r = await api("/api/me", { headers: { "x-wallet-address": STU1 } });
check("student1 = STUDENT/MF1", r.json?.identity?.roleName === "STUDENT" && r.json?.identity?.group === "MF1", r.json?.identity);

console.log("\n── publish (prof, server-signed) ──");
r = await api("/api/announcement", { method: "POST", headers: { "x-wallet-address": PROF }, body: { content: "Examen MF1 le 12 juin, salle B204.", category: "exam", targetGroup: "MF1" } });
check("publish MF1 → 201 + txHash", r.status === 201 && !!r.json.txHash, r.json);
const annMF1 = r.json?.id;
r = await api("/api/announcement", { method: "POST", headers: { "x-wallet-address": PROF }, body: { content: "Pas de cours ce vendredi.", category: "schedule", targetGroup: "all" } });
check("publish all → 201", r.status === 201, r.json);
const annAll = r.json?.id;
r = await api("/api/announcement", { method: "POST", headers: { "x-wallet-address": STU1 }, body: { content: "x", category: "x", targetGroup: "all" } });
check("student publish → 403", r.status === 403, r.json);

console.log("\n── permission-aware listing ──");
r = await api("/api/announcements", { headers: { "x-wallet-address": STU1 } });
check("MF1 sees its announcement + 'all'", r.json.announcements.some((a) => a.id === annMF1) && r.json.announcements.some((a) => a.id === annAll), r.json.announcements?.map((a) => [a.id, a.targetGroup]));
r = await api("/api/announcements", { headers: { "x-wallet-address": STU2 } });
check("MF2 does NOT see the MF1 announcement", !r.json.announcements.some((a) => a.id === annMF1) && r.json.announcements.some((a) => a.id === annAll), r.json.announcements?.map((a) => [a.id, a.targetGroup]));
check("integrity flag true for stored content", r.json.announcements.find((a) => a.id === annAll)?.integrity === true);

console.log("\n── verify ──");
r = await api(`/api/verify/${annMF1}`, { headers: { "x-wallet-address": PROF } });
check("verify stored content matches on-chain", r.json.match === true, r.json);
r = await api(`/api/verify/${annMF1}?hash=0x` + "00".repeat(32), { headers: { "x-wallet-address": PROF } });
check("verify tampered hash → false", r.json.match === false, r.json);

console.log("\n── documents (SHA-256 anchoring) ──");
const fileContent = "Contenu du TD numéro 1 — exercices.";
let fd = new FormData();
fd.append("file", new Blob([fileContent], { type: "application/pdf" }), "td1.pdf");
fd.append("targetGroup", "all");
let dr = await fetch(BASE + "/api/document", { method: "POST", headers: { "x-wallet-address": PROF }, body: fd });
let dj = await dr.json();
check("document upload → 201 + sha256", dr.status === 201 && /^0x[0-9a-f]{64}$/.test(dj.sha256), dj);
// verify same content → registered true
fd = new FormData();
fd.append("file", new Blob([fileContent], { type: "application/pdf" }), "td1.pdf");
dr = await fetch(BASE + "/api/document/verify", { method: "POST", body: fd });
dj = await dr.json();
check("verify identical file → registered true", dj.registered === true, dj);
// verify modified content → registered false
fd = new FormData();
fd.append("file", new Blob([fileContent + " (modifié)"], { type: "application/pdf" }), "td1.pdf");
dr = await fetch(BASE + "/api/document/verify", { method: "POST", body: fd });
dj = await dr.json();
check("verify tampered file → registered false", dj.registered === false, dj);

console.log("\n── acknowledgment (student-signed via MetaMask, simulated) ──");
r = await api(`/api/acknowledge/${annMF1}`, { method: "POST", headers: { "x-wallet-address": STU1 } });
check("ack prepare returns unsigned tx", !!r.json?.transaction?.data && r.json.alreadyAcknowledged === false, r.json);
await studentSends("0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a", r.json.transaction);
r = await api(`/api/acknowledgments/${annMF1}`, { headers: { "x-wallet-address": PROF } });
check("tracker shows 1 acknowledger (student1)", r.json.count === 1 && r.json.acknowledgers[0].student.toLowerCase() === STU1.toLowerCase(), r.json);

// wrong-group student tries to acknowledge the MF1 announcement → contract must revert
console.log("\n── wrong-group acknowledgment is rejected on-chain ──");
r = await api(`/api/acknowledge/${annMF1}`, { method: "POST", headers: { "x-wallet-address": STU2 } });
let reverted = false;
try {
  await studentSends("0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6", r.json.transaction);
} catch { reverted = true; }
check("MF2 acknowledging MF1 announcement reverts", reverted === true);

console.log(`\n──────── ${pass} passed, ${fail} failed ────────\n`);
process.exit(fail === 0 ? 0 : 1);
