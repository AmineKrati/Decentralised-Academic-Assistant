import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { getContract } from "viem";
import { config } from "../../config/index.js";
import { publicClient, walletClient } from "./client.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const abiDir = join(__dirname, "..", "..", "..", "abi");

function loadAbi(name) {
  return JSON.parse(readFileSync(join(abiDir, `${name}.json`), "utf8"));
}

/** ABIs exported from the contracts workspace (`pnpm --filter contracts export-abi`). */
export const abis = {
  roleManager: loadAbi("RoleManager"),
  announcementLog: loadAbi("AnnouncementLog"),
  documentRegistry: loadAbi("DocumentRegistry"),
  acknowledgmentLog: loadAbi("AcknowledgmentLog"),
};

function makeContract(abi, address) {
  if (!address) return null;
  return getContract({
    address,
    abi,
    client: { public: publicClient, wallet: walletClient ?? undefined },
  });
}

/** Bound viem contract instances (null when the corresponding address is unset). */
export const contracts = {
  roleManager: makeContract(abis.roleManager, config.addresses.roleManager),
  announcementLog: makeContract(abis.announcementLog, config.addresses.announcementLog),
  documentRegistry: makeContract(abis.documentRegistry, config.addresses.documentRegistry),
  acknowledgmentLog: makeContract(abis.acknowledgmentLog, config.addresses.acknowledgmentLog),
};

/** Throws a clear error if a contract is not configured/deployed. */
export function requireContract(name) {
  const c = contracts[name];
  if (!c) {
    throw Object.assign(
      new Error(
        `Contract "${name}" is not configured. Deploy the contracts and set its address in backend/.env.`,
      ),
      { status: 503 },
    );
  }
  return c;
}
