#!/usr/bin/env node
/**
 * dev-all.mjs — lance toute la stack en UN seul terminal :
 *
 *   1. nœud Hardhat local (chainId 31337)
 *   2. déploiement Ignition (déploiement frais → adresses déterministes)
 *   3. seed des rôles de démo (prof + étudiants MF1/MF2)
 *   4. backend Express (port 3000)
 *   5. frontend statique (port 5500)
 *
 * Usage : `pnpm dev` (à la racine). Ctrl+C arrête tout proprement.
 * Prérequis : `backend/.env` rempli, et (pour le chat IA) Ollama sur :11434.
 */
import { spawn } from "node:child_process";
import { existsSync, rmSync, readFileSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const isWin = process.platform === "win32";

/* ─── mini logger coloré ─────────────────────────────────────── */
const C = { reset: "\x1b[0m", dim: "\x1b[2m", red: "\x1b[31m", green: "\x1b[32m", yellow: "\x1b[33m", blue: "\x1b[34m", magenta: "\x1b[35m", cyan: "\x1b[36m" };
const log = (label, color, line) => console.log(`${color}[${label}]${C.reset} ${line}`);

/* ─── gestion des processus enfants ──────────────────────────── */
const children = [];
function shutdown(code = 0) {
  log("dev", C.yellow, "Arrêt de tous les services…");
  for (const child of children) {
    try {
      if (isWin) spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else child.kill("SIGTERM");
    } catch { /* déjà mort */ }
  }
  setTimeout(() => process.exit(code), 1500);
}
process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));

/** Lance un service longue durée et préfixe sa sortie. */
function service(label, color, args) {
  const child = spawn("pnpm", args, { cwd: root, shell: isWin });
  children.push(child);
  const pipe = (stream) =>
    stream.on("data", (buf) =>
      String(buf).split(/\r?\n/).filter(Boolean).forEach((l) => log(label, color, l)),
    );
  pipe(child.stdout);
  pipe(child.stderr);
  child.on("exit", (code) => {
    // Un service ne doit jamais s'arrêter seul — si ça arrive, on coupe tout.
    if (!child.killed && code !== null && code !== 0) {
      log(label, C.red, `terminé avec le code ${code} — arrêt de la stack.`);
      shutdown(1);
    }
  });
  return child;
}

/** Exécute une commande ponctuelle et attend sa fin. */
function runOnce(label, color, args) {
  return new Promise((resolve, reject) => {
    const child = spawn("pnpm", args, { cwd: root, shell: isWin });
    children.push(child);
    const pipe = (stream) =>
      stream.on("data", (buf) =>
        String(buf).split(/\r?\n/).filter(Boolean).forEach((l) => log(label, color, l)),
      );
    pipe(child.stdout);
    pipe(child.stderr);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${label} a échoué (code ${code})`)),
    );
  });
}

/** Attend qu'une URL réponde (poll toutes les secondes). */
async function waitFor(name, probe, tries = 30) {
  for (let i = 0; i < tries; i++) {
    try {
      await probe();
      return true;
    } catch {
      await new Promise((r) => setTimeout(r, 1000));
    }
  }
  throw new Error(`${name} ne répond pas après ${tries}s`);
}

const rpcReady = () =>
  fetch("http://127.0.0.1:8545", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"jsonrpc":"2.0","method":"eth_chainId","id":1}',
  }).then((r) => { if (!r.ok) throw new Error("rpc"); });

const httpReady = (url) => () => fetch(url).then((r) => { if (!r.ok) throw new Error(url); });

/* ─── séquence de démarrage ──────────────────────────────────── */
try {
  console.log(`\n${C.magenta}🎓 Assistant Académique Décentralisé — stack de dev${C.reset}\n`);

  // 0. backend/.env doit exister (les adresses sont déterministes sur chaîne fraîche)
  const envPath = join(root, "backend", ".env");
  if (!existsSync(envPath)) {
    copyFileSync(join(root, "backend", ".env.example"), envPath);
    log("dev", C.yellow, "backend/.env manquant → copié depuis .env.example. REMPLIS-LE (clé + adresses) puis relance.");
    process.exit(1);
  }

  // 1. nœud Hardhat
  log("dev", C.cyan, "Démarrage du nœud Hardhat…");
  service("chain", C.dim, ["contracts:node"]);
  await waitFor("nœud Hardhat", rpcReady);
  log("dev", C.green, "Nœud prêt sur http://127.0.0.1:8545 (chainId 31337)");

  // 2. déploiement frais : on repart d'un journal Ignition vierge pour que les
  //    adresses (basées sur les nonces) retombent sur celles de backend/.env
  rmSync(join(root, "contracts", "ignition", "deployments", "chain-31337"), { recursive: true, force: true });
  await runOnce("deploy", C.blue, ["contracts:deploy"]);

  // 3. rôles de démo
  await runOnce("seed", C.blue, ["--filter", "backend", "seed"]);

  // 4. Ollama (non bloquant — seul /api/chat en dépend)
  const ollamaUrl = (readFileSync(envPath, "utf8").match(/^OLLAMA_BASE_URL=(.+)$/m)?.[1] ?? "http://127.0.0.1:11434").trim();
  try {
    await fetch(`${ollamaUrl}/api/tags`, { signal: AbortSignal.timeout(3000) });
    log("dev", C.green, `Ollama OK sur ${ollamaUrl}`);
  } catch {
    log("dev", C.yellow, `⚠ Ollama injoignable sur ${ollamaUrl} — le chat IA ne répondra pas.`);
    log("dev", C.yellow, "  → lance Docker Desktop puis : docker start minirace-ollama-1  (ou ton conteneur ollama)");
  }

  // 5. backend + frontend
  service("api", C.green, ["backend:dev"]);
  await waitFor("backend", httpReady("http://127.0.0.1:3000/api/health"));
  service("web", C.magenta, ["frontend:serve"]);
  await waitFor("frontend", httpReady("http://127.0.0.1:5500"));

  console.log(`
${C.green}──────────────────────────────────────────────────────────────${C.reset}
${C.green}✅ Stack prête !${C.reset}

   🌐 Frontend   http://localhost:5500
   🔌 API        http://localhost:3000/api/health
   ⛓️  RPC        http://127.0.0.1:8545  (chainId 31337)

   Comptes de test à importer dans MetaMask (réseau local jetable) :
   👨‍🏫 Prof  (#1)        0x70997970C51812dc3A010C7d01b50e0d17dc79C8
   👩‍🎓 Étudiant MF1 (#2) 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
   👩‍🎓 Étudiant MF2 (#3) 0x90F79bf6EB2c4f870365E785982E1f101E93b906

   ${C.dim}Astuce : après chaque relance, dans MetaMask → Paramètres →
   Avancé → « Effacer les données de l'onglet activité » (reset nonce).${C.reset}

   Ctrl+C pour tout arrêter.
${C.green}──────────────────────────────────────────────────────────────${C.reset}
`);

  // 6. ouvre le navigateur (Windows)
  if (isWin) spawn("cmd", ["/c", "start", "", "http://localhost:5500"], { stdio: "ignore" });
} catch (e) {
  log("dev", C.red, e.message);
  shutdown(1);
}
