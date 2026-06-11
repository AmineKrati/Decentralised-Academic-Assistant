import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { keccak256, toBytes, getAddress } from "viem";
import { getEnv, actingAs } from "./helpers.js";

const HASH = keccak256(toBytes("Announcement content"));

describe("AcknowledgmentLog", () => {
  // Deploys the full stack, registers a professor and two students (MF1, MF2),
  // and publishes two announcements: id 0 -> "MF1", id 1 -> "all".
  async function deploy() {
    const env = await getEnv();
    const { viem, admin, professor, student1, student2, outsider } = env;

    const roleManager = await viem.deployContract("RoleManager", [admin.account.address]);
    const PROFESSOR_ROLE = await roleManager.read.PROFESSOR_ROLE();
    await roleManager.write.assignRole([professor.account.address, PROFESSOR_ROLE]);
    await roleManager.write.registerStudent([student1.account.address, "MF1"]);
    await roleManager.write.registerStudent([student2.account.address, "MF2"]);

    const announcementLog = await viem.deployContract("AnnouncementLog", [roleManager.address]);
    const annAsProf = await actingAs(viem, "AnnouncementLog", announcementLog.address, professor);
    await annAsProf.write.publish([HASH, "exam", "MF1"]); // id 0
    await annAsProf.write.publish([HASH, "exam", "all"]); // id 1

    const ackLog = await viem.deployContract("AcknowledgmentLog", [
      roleManager.address,
      announcementLog.address,
    ]);

    return { ...env, roleManager, announcementLog, ackLog };
  }

  it("lets a student of the right group acknowledge and records proof", async () => {
    const { viem, ackLog, student1 } = await deploy();
    const asStudent1 = await actingAs(viem, "AcknowledgmentLog", ackLog.address, student1);

    await viem.assertions.emit(
      asStudent1.write.acknowledge([0n]),
      ackLog,
      "Acknowledged",
    );

    assert.equal(await ackLog.read.hasAcknowledged([0n, student1.account.address]), true);
    assert.equal(await ackLog.read.acknowledgmentCount([0n]), 1n);
    assert.ok((await ackLog.read.acknowledgedAt([0n, student1.account.address])) > 0n);

    const list = await ackLog.read.getAcknowledgers([0n]);
    assert.equal(list.length, 1);
    assert.equal(getAddress(list[0]), getAddress(student1.account.address));
  });

  it("lets any student acknowledge an 'all' announcement", async () => {
    const { viem, ackLog, student2 } = await deploy();
    const asStudent2 = await actingAs(viem, "AcknowledgmentLog", ackLog.address, student2);
    await asStudent2.write.acknowledge([1n]); // id 1 targets "all"
    assert.equal(await ackLog.read.hasAcknowledged([1n, student2.account.address]), true);
  });

  it("rejects a student from the wrong group", async () => {
    const { viem, ackLog, student2 } = await deploy();
    const asStudent2 = await actingAs(viem, "AcknowledgmentLog", ackLog.address, student2);
    // student2 is MF2, announcement 0 targets MF1
    await viem.assertions.revertWithCustomError(
      asStudent2.write.acknowledge([0n]),
      ackLog,
      "WrongGroup",
    );
  });

  it("rejects a double acknowledgement", async () => {
    const { viem, ackLog, student1 } = await deploy();
    const asStudent1 = await actingAs(viem, "AcknowledgmentLog", ackLog.address, student1);
    await asStudent1.write.acknowledge([0n]);
    await viem.assertions.revertWithCustomError(
      asStudent1.write.acknowledge([0n]),
      ackLog,
      "AlreadyAcknowledged",
    );
  });

  it("rejects acknowledgement by a non-student", async () => {
    const { viem, ackLog, outsider } = await deploy();
    const asOutsider = await actingAs(viem, "AcknowledgmentLog", ackLog.address, outsider);
    await viem.assertions.revertWithCustomError(
      asOutsider.write.acknowledge([1n]),
      ackLog,
      "NotStudent",
    );
  });

  it("rejects acknowledgement of an unknown announcement", async () => {
    const { viem, ackLog, student1 } = await deploy();
    const asStudent1 = await actingAs(viem, "AcknowledgmentLog", ackLog.address, student1);
    await viem.assertions.revertWithCustomError(
      asStudent1.write.acknowledge([999n]),
      ackLog,
      "UnknownAnnouncement",
    );
  });
});
