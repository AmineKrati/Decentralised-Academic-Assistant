// MetaMask connection — the wallet address is the user's identity (no password login).
// We only need EIP-1193 (window.ethereum); no blockchain library is required because
// the backend prepares acknowledgment transactions as ready-to-send { to, data }.

export const CHAIN_ID = 31337;
export const CHAIN_ID_HEX = "0x7a69";

const CHAIN_PARAMS = {
  chainId: CHAIN_ID_HEX,
  chainName: "Hardhat Local",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: ["http://127.0.0.1:8545"],
};

let currentAccount = null;
const listeners = new Set();

export function getAccount() {
  return currentAccount;
}

export function isInstalled() {
  return typeof window.ethereum !== "undefined";
}

/** Short display form: 0x1234…abcd */
export function shorten(address) {
  return address ? `${address.slice(0, 6)}…${address.slice(-4)}` : "";
}

function notify() {
  for (const cb of listeners) cb(currentAccount);
}

/** Subscribe to account changes (connect / disconnect / switch). */
export function onAccountChange(cb) {
  listeners.add(cb);
  cb(currentAccount);
}

/** Makes sure MetaMask is pointed at the local Hardhat chain (adds it if missing). */
export async function ensureChain() {
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: CHAIN_ID_HEX }],
    });
  } catch (err) {
    if (err.code === 4902) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [CHAIN_PARAMS],
      });
    } else {
      throw err;
    }
  }
}

/** Prompts the user to connect their wallet and switch to the local chain. */
export async function connect() {
  if (!isInstalled()) {
    throw new Error("MetaMask n'est pas installé. Installe l'extension pour continuer.");
  }
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  currentAccount = accounts[0] ?? null;
  await ensureChain();
  notify();
  return currentAccount;
}

/** Restores an existing connection silently (no prompt) on page load. */
export async function restore() {
  if (!isInstalled()) return null;
  const accounts = await window.ethereum.request({ method: "eth_accounts" });
  currentAccount = accounts[0] ?? null;
  notify();
  return currentAccount;
}

/** Returns the chainId MetaMask is currently on (hex string, e.g. "0x7a69"). */
export async function getChainId() {
  if (!isInstalled()) return null;
  return window.ethereum.request({ method: "eth_chainId" });
}

/** True when MetaMask is pointed at the local Hardhat chain. */
export async function isOnLocalChain() {
  return (await getChainId()) === CHAIN_ID_HEX;
}

/** Sends a transaction (e.g. an acknowledgment) from the connected wallet via MetaMask. */
export async function sendTransaction({ to, data }) {
  if (!currentAccount) throw new Error("Connecte ton wallet d'abord.");
  try {
    return await window.ethereum.request({
      method: "eth_sendTransaction",
      params: [{ from: currentAccount, to, data }],
    });
  } catch (err) {
    // Translate the two classic local-chain failures into actionable French.
    if (err?.code === 4001) throw new Error("Transaction refusée dans MetaMask.");
    if (/nonce/i.test(err?.message ?? "")) {
      throw new Error(
        "Nonce désynchronisé (le nœud local a été relancé). Dans MetaMask : " +
          "Paramètres → Avancé → « Effacer les données de l'onglet activité », puis réessaie.",
      );
    }
    throw err;
  }
}

if (typeof window !== "undefined" && window.ethereum) {
  window.ethereum.on("accountsChanged", (accounts) => {
    currentAccount = accounts[0] ?? null;
    notify();
  });
  // Recommended by MetaMask: a chain switch invalidates in-page state → reload.
  window.ethereum.on("chainChanged", () => window.location.reload());
}
