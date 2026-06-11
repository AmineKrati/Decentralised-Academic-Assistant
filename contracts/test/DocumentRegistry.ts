import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { keccak256, toBytes, getAddress } from "viem";
import { getEnv, actingAs } from "./helpers.js";

// In production this is a real SHA-256 digest; for tests any 32-byte value works.
const SHA = keccak256(toBytes("PDF content of exercise sheet 1"));
const WRONG_SHA = keccak256(toBytes("Modified PDF content"));

describe("DocumentRegistry", () => {
  async function deploy() {
    const env = await getEnv();
    const roleManager = await env.viem.deployContract("RoleManager", [
      env.admin.account.address,
    ]);
    const PROFESSOR_ROLE = await roleManager.read.PROFESSOR_ROLE();
    await roleManager.write.assignRole([env.professor.account.address, PROFESSOR_ROLE]);

    const documentRegistry = await env.viem.deployContract("DocumentRegistry", [
      roleManager.address,
    ]);
    const asProfessor = await actingAs(
      env.viem,
      "DocumentRegistry",
      documentRegistry.address,
      env.professor,
    );
    return { ...env, roleManager, documentRegistry, asProfessor };
  }

  it("lets a professor register a document and stores it correctly", async () => {
    const { asProfessor, documentRegistry, professor } = await deploy();
    await asProfessor.write.register([SHA, "td1.pdf", "MF1"]);

    assert.equal(await documentRegistry.read.getCount(), 1n);
    const d = await documentRegistry.read.getDocument([0n]);
    assert.equal(d.sha256Hash, SHA);
    assert.equal(d.fileName, "td1.pdf");
    assert.equal(d.targetGroup, "MF1");
    assert.equal(getAddress(d.registrar), getAddress(professor.account.address));
    assert.ok(d.timestamp > 0n);
  });

  it("emits DocumentRegistered on registration", async () => {
    const { viem, asProfessor } = await deploy();
    await viem.assertions.emit(
      asProfessor.write.register([SHA, "td1.pdf", "all"]),
      asProfessor,
      "DocumentRegistered",
    );
  });

  it("verifies a correct digest and rejects a tampered one", async () => {
    const { asProfessor, documentRegistry } = await deploy();
    await asProfessor.write.register([SHA, "td1.pdf", "all"]);
    assert.equal(await documentRegistry.read.verifyDocument([0n, SHA]), true);
    assert.equal(await documentRegistry.read.verifyDocument([0n, WRONG_SHA]), false);
  });

  it("reports membership by hash via isRegistered", async () => {
    const { asProfessor, documentRegistry } = await deploy();
    assert.equal(await documentRegistry.read.isRegistered([SHA]), false);
    await asProfessor.write.register([SHA, "td1.pdf", "all"]);
    assert.equal(await documentRegistry.read.isRegistered([SHA]), true);
    assert.equal(await documentRegistry.read.isRegistered([WRONG_SHA]), false);
  });

  it("rejects registration by a non-professor", async () => {
    const { viem, documentRegistry, outsider } = await deploy();
    const asOutsider = await actingAs(viem, "DocumentRegistry", documentRegistry.address, outsider);
    await viem.assertions.revertWithCustomError(
      asOutsider.write.register([SHA, "td1.pdf", "all"]),
      documentRegistry,
      "NotProfessor",
    );
  });

  it("rejects an empty digest and an empty group", async () => {
    const { viem, asProfessor, documentRegistry } = await deploy();
    await viem.assertions.revertWithCustomError(
      asProfessor.write.register(["0x" + "00".repeat(32) as `0x${string}`, "td1.pdf", "all"]),
      documentRegistry,
      "EmptyHash",
    );
    await viem.assertions.revertWithCustomError(
      asProfessor.write.register([SHA, "td1.pdf", ""]),
      documentRegistry,
      "EmptyGroup",
    );
  });

  it("reverts when fetching an unknown document id", async () => {
    const { viem, documentRegistry } = await deploy();
    await viem.assertions.revertWithCustomError(
      documentRegistry.read.getDocument([42n]),
      documentRegistry,
      "UnknownDocument",
    );
  });
});
