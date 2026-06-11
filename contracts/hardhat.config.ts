import type { HardhatUserConfig } from "hardhat/config";
import hardhatToolboxViem from "@nomicfoundation/hardhat-toolbox-viem";

/**
 * Hardhat v3 configuration.
 *
 * - `hardhatMainnet` / `hardhatOp` : in-process EDR simulated chains used by the
 *   automated test suite (fast, ephemeral).
 * - `localhost` : the persistent dev node started with `pnpm contracts:node`
 *   (chainId 31337) that MetaMask and the backend connect to during the demo.
 */
const config: HardhatUserConfig = {
  plugins: [hardhatToolboxViem],
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: {
    hardhatMainnet: {
      type: "edr-simulated",
      chainType: "l1",
    },
    localhost: {
      type: "http",
      chainType: "l1",
      url: "http://127.0.0.1:8545",
    },
  },
};

export default config;
