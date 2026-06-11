// Demo seed: assigns on-chain roles/groups so you can try the app quickly.
// Requires a running node with the contracts deployed and backend/.env filled in.
//   node scripts/seed.mjs
//
// Defaults to the standard Hardhat test accounts. Override via env to assign YOUR
// own MetaMask addresses:
//   PROFESSOR_ADDRESS=0x... STUDENT_MF1_ADDRESS=0x... STUDENT_MF2_ADDRESS=0x... node scripts/seed.mjs
import "dotenv/config";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { createPublicClient, createWalletClient, defineChain, getContract, http, parseEther } from "viem";
import { privateKeyToAccount } from "viem/accounts";

const __dirname = dirname(fileURLToPath(import.meta.url));

const RPC = process.env.RPC_URL ?? "http://127.0.0.1:8545";
const CHAIN_ID = Number(process.env.CHAIN_ID ?? 31337);
const ROLE_MANAGER = process.env.ROLE_MANAGER_ADDRESS;
// Admin = contract deployer. Defaults to Hardhat account #0 (public test key).
const ADMIN_KEY =
  process.env.ADMIN_PRIVATE_KEY ??
  "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";

const PROFESSOR = process.env.PROFESSOR_ADDRESS ?? "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";
const STUDENT_MF1 = process.env.STUDENT_MF1_ADDRESS ?? "0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC";
const STUDENT_MF2 = process.env.STUDENT_MF2_ADDRESS ?? "0x90F79bf6EB2c4f870365E785982E1f101E93b906";

// Real MetaMask wallets (optional, comma-separated in backend/.env). Each one
// gets its on-chain role AND 100 test-ETH so it can sign transactions locally:
//   EXTRA_PROFESSORS=0xVotreAdresse1
//   EXTRA_STUDENTS=0xVotreAdresse2:MF1,0xVotreAdresse3:MF2
const EXTRA_PROFESSORS = (process.env.EXTRA_PROFESSORS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean);
const EXTRA_STUDENTS = (process.env.EXTRA_STUDENTS ?? "")
  .split(",").map((s) => s.trim()).filter(Boolean)
  .map((pair) => {
    const [address, group] = pair.split(":");
    return { address: address.trim(), group: (group ?? "MF1").trim() };
  });

if (!ROLE_MANAGER) {
  console.error("ROLE_MANAGER_ADDRESS is not set (fill backend/.env after deploying).");
  process.exit(1);
}

const chain = defineChain({
  id: CHAIN_ID,
  name: "local",
  nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});
const pub = createPublicClient({ chain, transport: http(RPC) });
const wallet = createWalletClient({ account: privateKeyToAccount(ADMIN_KEY), chain, transport: http(RPC) });

const abi = JSON.parse(readFileSync(join(__dirname, "..", "abi", "RoleManager.json"), "utf8"));
const rm = getContract({ address: ROLE_MANAGER, abi, client: { public: pub, wallet } });

async function send(promise) {
  await pub.waitForTransactionReceipt({ hash: await promise });
}

/** Tops up a real wallet with test ETH so it can pay gas on the local chain. */
async function fund(address) {
  if ((await pub.getBalance({ address })) > 0n) return;
  await send(wallet.sendTransaction({ to: address, value: parseEther("100") }));
}

const PROFESSOR_ROLE = await rm.read.PROFESSOR_ROLE();
await send(rm.write.assignRole([PROFESSOR, PROFESSOR_ROLE]));
await send(rm.write.registerStudent([STUDENT_MF1, "MF1"]));
await send(rm.write.registerStudent([STUDENT_MF2, "MF2"]));

console.log("✅ Seed complete:");
console.log(`   professor  ${PROFESSOR}  (role ${await rm.read.getRole([PROFESSOR])})`);
console.log(`   student    ${STUDENT_MF1}  (group ${await rm.read.getGroup([STUDENT_MF1])})`);
console.log(`   student    ${STUDENT_MF2}  (group ${await rm.read.getGroup([STUDENT_MF2])})`);

// Personal wallets declared in .env — role + funding, with per-address error
// reporting so one typo doesn't abort the whole seed.
for (const address of EXTRA_PROFESSORS) {
  try {
    await send(rm.write.assignRole([address, PROFESSOR_ROLE]));
    await fund(address);
    console.log(`   professor  ${address}  (wallet perso, +100 ETH test)`);
  } catch (e) {
    console.error(`   ⚠ EXTRA_PROFESSORS ${address}: ${e.shortMessage ?? e.message}`);
  }
}
for (const { address, group } of EXTRA_STUDENTS) {
  try {
    await send(rm.write.registerStudent([address, group]));
    await fund(address);
    console.log(`   student    ${address}  (wallet perso, groupe ${group}, +100 ETH test)`);
  } catch (e) {
    console.error(`   ⚠ EXTRA_STUDENTS ${address}: ${e.shortMessage ?? e.message}`);
  }
}
