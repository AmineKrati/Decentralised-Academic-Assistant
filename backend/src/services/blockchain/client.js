import { createPublicClient, createWalletClient, defineChain, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { config } from "../../config/index.js";

/** The local Hardhat chain definition (chainId from .env, default 31337). */
export const localChain = defineChain({
  id: config.chainId,
  name: "Hardhat Local",
  nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
  rpcUrls: { default: { http: [config.rpcUrl] } },
});

/** Read-only client used for all `view` calls and receipts. */
export const publicClient = createPublicClient({
  chain: localChain,
  transport: http(config.rpcUrl),
});

/**
 * Server-side signer. Holds the backend's account (a throwaway Hardhat test key)
 * which must be granted PROFESSOR_ROLE on-chain so it can publish announcements
 * and register documents on behalf of the professor dashboard. `null` if no key
 * is configured (read-only mode).
 */
export const account = config.backendPrivateKey
  ? privateKeyToAccount(config.backendPrivateKey)
  : null;

export const walletClient = account
  ? createWalletClient({ account, chain: localChain, transport: http(config.rpcUrl) })
  : null;
