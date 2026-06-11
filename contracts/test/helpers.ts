import { network } from "hardhat";

/**
 * Connects to a fresh in-process network and returns the viem helpers plus a set
 * of named wallet clients used across the test suites:
 *   - admin      : deploys RoleManager, holds DEFAULT_ADMIN_ROLE
 *   - professor  : granted PROFESSOR_ROLE in most suites
 *   - student1   : student in group "MF1"
 *   - student2   : student in group "MF2"
 *   - outsider   : no role at all (used for negative tests)
 */
export async function getEnv() {
  const { viem } = await network.create();
  const wallets = await viem.getWalletClients();
  return {
    viem,
    admin: wallets[0],
    professor: wallets[1],
    student1: wallets[2],
    student2: wallets[3],
    outsider: wallets[4],
  };
}

/** Returns a contract instance bound to a specific wallet (i.e. "acting as" them). */
export async function actingAs(
  viem: any,
  name: string,
  address: `0x${string}`,
  wallet: any,
) {
  return viem.getContractAt(name, address, { client: { wallet } });
}
