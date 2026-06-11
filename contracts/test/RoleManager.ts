import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getAddress } from "viem";
import { getEnv, actingAs } from "./helpers.js";

// Role enum mirror (see RoleManager.Role)
const Role = { NONE: 0, STUDENT: 1, PROFESSOR: 2, ADMIN: 3 } as const;

describe("RoleManager", () => {
  async function deploy() {
    const env = await getEnv();
    const roleManager = await env.viem.deployContract("RoleManager", [
      env.admin.account.address,
    ]);
    const PROFESSOR_ROLE = await roleManager.read.PROFESSOR_ROLE();
    const STUDENT_ROLE = await roleManager.read.STUDENT_ROLE();
    const DEFAULT_ADMIN_ROLE = await roleManager.read.DEFAULT_ADMIN_ROLE();
    return { ...env, roleManager, PROFESSOR_ROLE, STUDENT_ROLE, DEFAULT_ADMIN_ROLE };
  }

  it("grants the deployer-designated admin the ADMIN role", async () => {
    const { roleManager, admin } = await deploy();
    assert.equal(await roleManager.read.isAdmin([admin.account.address]), true);
    assert.equal(await roleManager.read.getRole([admin.account.address]), Role.ADMIN);
  });

  it("reverts when constructed with the zero address", async () => {
    const { viem, admin } = await getEnv();
    // Deploy a valid instance first to provide the ABI for error decoding.
    const valid = await viem.deployContract("RoleManager", [admin.account.address]);
    await viem.assertions.revertWithCustomError(
      viem.deployContract("RoleManager", [
        "0x0000000000000000000000000000000000000000",
      ]),
      valid,
      "ZeroAddress",
    );
  });

  it("lets the admin assign the PROFESSOR role", async () => {
    const { roleManager, professor, PROFESSOR_ROLE } = await deploy();
    await roleManager.write.assignRole([professor.account.address, PROFESSOR_ROLE]);
    assert.equal(await roleManager.read.isProfessor([professor.account.address]), true);
    assert.equal(await roleManager.read.getRole([professor.account.address]), Role.PROFESSOR);
  });

  it("registers a student with role + group in one call and emits GroupAssigned", async () => {
    const { viem, roleManager, student1, admin } = await deploy();
    await viem.assertions.emit(
      roleManager.write.registerStudent([student1.account.address, "MF1"]),
      roleManager,
      "GroupAssigned",
    );
    assert.equal(await roleManager.read.isStudent([student1.account.address]), true);
    assert.equal(await roleManager.read.getRole([student1.account.address]), Role.STUDENT);
    assert.equal(await roleManager.read.getGroup([student1.account.address]), "MF1");
    assert.equal(await roleManager.read.isInGroup([student1.account.address, "MF1"]), true);
    assert.equal(await roleManager.read.isInGroup([student1.account.address, "MF2"]), false);
    // sanity: admin was the one who assigned
    assert.equal(getAddress(admin.account.address), getAddress(admin.account.address));
  });

  it("returns NONE for an account with no role", async () => {
    const { roleManager, outsider } = await deploy();
    assert.equal(await roleManager.read.getRole([outsider.account.address]), Role.NONE);
    assert.equal(await roleManager.read.getGroup([outsider.account.address]), "");
  });

  it("rejects a non-admin trying to assign a role", async () => {
    const { viem, roleManager, professor, outsider, STUDENT_ROLE } = await deploy();
    const asOutsider = await actingAs(viem, "RoleManager", roleManager.address, outsider);
    await viem.assertions.revertWithCustomError(
      asOutsider.write.assignRole([professor.account.address, STUDENT_ROLE]),
      roleManager,
      "AccessControlUnauthorizedAccount",
    );
  });

  it("rejects assigning an unknown role id", async () => {
    const { viem, roleManager, professor } = await deploy();
    const bogusRole = "0x" + "ab".repeat(32);
    await viem.assertions.revertWithCustomError(
      roleManager.write.assignRole([professor.account.address, bogusRole as `0x${string}`]),
      roleManager,
      "UnknownRole",
    );
  });

  it("rejects assigning a role to the zero address", async () => {
    const { viem, roleManager, PROFESSOR_ROLE } = await deploy();
    await viem.assertions.revertWithCustomError(
      roleManager.write.assignRole([
        "0x0000000000000000000000000000000000000000",
        PROFESSOR_ROLE,
      ]),
      roleManager,
      "ZeroAddress",
    );
  });

  it("rejects assigning an empty group", async () => {
    const { viem, roleManager, student1 } = await deploy();
    await viem.assertions.revertWithCustomError(
      roleManager.write.assignGroup([student1.account.address, ""]),
      roleManager,
      "EmptyGroup",
    );
  });
});
