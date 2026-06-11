import { buildModule } from "@nomicfoundation/hardhat-ignition/modules";

/**
 * Deploys the full contract stack in dependency order. Ignition derives the order
 * automatically from the constructor arguments:
 *
 *   1. RoleManager(admin)                       — the source of truth for roles/groups
 *   2. AnnouncementLog(roleManager)             — depends on RoleManager
 *   3. DocumentRegistry(roleManager)            — depends on RoleManager
 *   4. AcknowledgmentLog(roleManager, announcementLog) — depends on both
 *
 * The deployer account (index 0) becomes the platform ADMIN. After deploying, run
 * `pnpm --filter contracts export-abi` to publish the ABIs to the backend & frontend,
 * and copy the printed addresses into `backend/.env`.
 */
export default buildModule("AcademicAssistant", (m) => {
  const admin = m.getAccount(0);

  const roleManager = m.contract("RoleManager", [admin]);
  const announcementLog = m.contract("AnnouncementLog", [roleManager]);
  const documentRegistry = m.contract("DocumentRegistry", [roleManager]);
  const acknowledgmentLog = m.contract("AcknowledgmentLog", [
    roleManager,
    announcementLog,
  ]);

  return { roleManager, announcementLog, documentRegistry, acknowledgmentLog };
});
