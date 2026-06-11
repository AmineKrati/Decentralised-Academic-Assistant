import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { keccak256, toBytes, getAddress } from "viem";
import { getEnv, actingAs } from "./helpers.js";

const HASH = keccak256(toBytes("Exam in room A on June 10th at 9am"));
const WRONG_HASH = keccak256(toBytes("Tampered content"));

describe("AnnouncementLog", () => {
  async function deploy() {
    const env = await getEnv();
    const roleManager = await env.viem.deployContract("RoleManager", [
      env.admin.account.address,
    ]);
    const PROFESSOR_ROLE = await roleManager.read.PROFESSOR_ROLE();
    await roleManager.write.assignRole([env.professor.account.address, PROFESSOR_ROLE]);

    const announcementLog = await env.viem.deployContract("AnnouncementLog", [
      roleManager.address,
    ]);
    const asProfessor = await actingAs(
      env.viem,
      "AnnouncementLog",
      announcementLog.address,
      env.professor,
    );
    return { ...env, roleManager, announcementLog, asProfessor };
  }

  it("lets a professor publish and exposes a correct record", async () => {
    const { asProfessor, announcementLog, professor } = await deploy();

    await asProfessor.write.publish([HASH, "exam", "all"]);

    assert.equal(await announcementLog.read.getCount(), 1n);
    const a = await announcementLog.read.getAnnouncement([0n]);
    assert.equal(a.contentHash, HASH);
    assert.equal(a.category, "exam");
    assert.equal(a.targetGroup, "all");
    assert.equal(getAddress(a.publisher), getAddress(professor.account.address));
    assert.ok(a.timestamp > 0n);
  });

  it("returns the new id from publish (via simulate) and emits AnnouncementPublished", async () => {
    const { viem, asProfessor, professor } = await deploy();
    const { result: id } = await asProfessor.simulate.publish([HASH, "deadline", "MF1"], {
      account: professor.account,
    });
    assert.equal(id, 0n);
    await viem.assertions.emit(
      asProfessor.write.publish([HASH, "deadline", "MF1"]),
      asProfessor,
      "AnnouncementPublished",
    );
  });

  it("verifies a correct hash and rejects a tampered one", async () => {
    const { asProfessor, announcementLog } = await deploy();
    await asProfessor.write.publish([HASH, "exam", "all"]);
    assert.equal(await announcementLog.read.verify([0n, HASH]), true);
    assert.equal(await announcementLog.read.verify([0n, WRONG_HASH]), false);
  });

  it("exposes the target group of an announcement", async () => {
    const { asProfessor, announcementLog } = await deploy();
    await asProfessor.write.publish([HASH, "schedule", "MF2"]);
    assert.equal(await announcementLog.read.getTargetGroup([0n]), "MF2");
  });

  it("rejects publishing by a student", async () => {
    const { viem, announcementLog, student1, roleManager } = await deploy();
    await roleManager.write.registerStudent([student1.account.address, "MF1"]);
    const asStudent = await actingAs(viem, "AnnouncementLog", announcementLog.address, student1);
    await viem.assertions.revertWithCustomError(
      asStudent.write.publish([HASH, "exam", "all"]),
      announcementLog,
      "NotProfessor",
    );
  });

  it("rejects publishing by an account with no role", async () => {
    const { viem, announcementLog, outsider } = await deploy();
    const asOutsider = await actingAs(viem, "AnnouncementLog", announcementLog.address, outsider);
    await viem.assertions.revertWithCustomError(
      asOutsider.write.publish([HASH, "exam", "all"]),
      announcementLog,
      "NotProfessor",
    );
  });

  it("rejects an empty content hash", async () => {
    const { viem, asProfessor, announcementLog } = await deploy();
    await viem.assertions.revertWithCustomError(
      asProfessor.write.publish(["0x" + "00".repeat(32) as `0x${string}`, "exam", "all"]),
      announcementLog,
      "EmptyHash",
    );
  });

  it("rejects an empty target group", async () => {
    const { viem, asProfessor, announcementLog } = await deploy();
    await viem.assertions.revertWithCustomError(
      asProfessor.write.publish([HASH, "exam", ""]),
      announcementLog,
      "EmptyGroup",
    );
  });

  it("reverts when verifying an unknown announcement id", async () => {
    const { viem, announcementLog } = await deploy();
    await viem.assertions.revertWithCustomError(
      announcementLog.read.verify([99n, HASH]),
      announcementLog,
      "UnknownAnnouncement",
    );
  });
});
