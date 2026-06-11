// Exports compiled contract ABIs from Hardhat artifacts to the backend and
// frontend so they share a single source of truth. Run after `hardhat compile`:
//   pnpm --filter contracts export-abi
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, "..");

const CONTRACTS = [
  "RoleManager",
  "AnnouncementLog",
  "DocumentRegistry",
  "AcknowledgmentLog",
];

const targets = [
  join(root, "..", "backend", "abi"),
  join(root, "..", "frontend", "shared", "abi"),
];

async function main() {
  for (const dir of targets) {
    if (!existsSync(dir)) await mkdir(dir, { recursive: true });
  }

  for (const name of CONTRACTS) {
    const artifactPath = join(
      root,
      "artifacts",
      "contracts",
      `${name}.sol`,
      `${name}.json`,
    );
    if (!existsSync(artifactPath)) {
      console.warn(`⚠️  Artifact not found for ${name} (compile first?)`);
      continue;
    }
    const artifact = JSON.parse(await readFile(artifactPath, "utf8"));
    const abiJson = JSON.stringify(artifact.abi, null, 2);
    for (const dir of targets) {
      await writeFile(join(dir, `${name}.json`), abiJson);
    }
    console.log(`✅ Exported ABI: ${name}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
