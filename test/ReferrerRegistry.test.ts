import { expect } from "chai";
import { ethers } from "hardhat";

describe("ReferrerRegistry", function () {
  let registry: any;
  let owner: any;
  let account1: any;
  let account2: any;
  let account3: any;

  beforeEach(async function () {
    [owner, account1, account2, account3] = await (ethers as any).getSigners();

    const Registry = await ethers.getContractFactory("ReferrerRegistry");
    registry = await Registry.deploy(owner.address);
    await registry.waitForDeployment();
  });

  describe("Registration", function () {
    it("should register a leader referrer", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);

      const [account, parentId] = await registry.getReferrer(leaderId);
      expect(account).to.equal(account1.address);
      expect(parentId).to.equal(ethers.ZeroHash);
    });

    it("should register a child referrer", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      const childId = ethers.encodeBytes32String("child1");

      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);
      await registry.connect(owner).registerReferrer(childId, account2.address, leaderId);

      const [account, parentId] = await registry.getReferrer(childId);
      expect(account).to.equal(account2.address);
      expect(parentId).to.equal(leaderId);
    });

    it("should revert if referrer already exists", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);

      await expect(
        registry.connect(owner).registerReferrer(leaderId, account2.address, ethers.ZeroHash)
      ).to.be.revertedWith("exists");
    });

    it("should revert if parent doesn't exist", async function () {
      const childId = ethers.encodeBytes32String("child1");
      const fakeParentId = ethers.encodeBytes32String("fake");

      await expect(
        registry.connect(owner).registerReferrer(childId, account2.address, fakeParentId)
      ).to.be.revertedWith("parent missing");
    });

    it("should revert if not owner", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      await expect(
        registry.connect(account1).registerReferrer(leaderId, account1.address, ethers.ZeroHash)
      ).to.be.revertedWithCustomError(registry, "OwnableUnauthorizedAccount");
    });
  });

  describe("Updates", function () {
    it("should allow owner to update referrer account", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);

      await registry.connect(owner).updateReferrer(leaderId, account2.address);

      const [account] = await registry.getReferrer(leaderId);
      expect(account).to.equal(account2.address);
    });

    it("should allow referrer to update their own account", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);

      await registry.connect(account1).updateReferrer(leaderId, account2.address);

      const [account] = await registry.getReferrer(leaderId);
      expect(account).to.equal(account2.address);
    });

    it("should revert if unauthorized update", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);

      await expect(
        registry.connect(account2).updateReferrer(leaderId, account3.address)
      ).to.be.revertedWith("unauthorized");
    });
  });

  describe("Child Shares", function () {
    it("should allow parent to set child share", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      const childId = ethers.encodeBytes32String("child1");

      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);
      await registry.connect(owner).registerReferrer(childId, account2.address, leaderId);

      await registry.connect(account1).setChildShare(childId, 3000); // 30%

      const share = await registry.getChildShare(leaderId, childId);
      expect(share).to.equal(3000);
    });

    it("should revert if not parent", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      const childId = ethers.encodeBytes32String("child1");

      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);
      await registry.connect(owner).registerReferrer(childId, account2.address, leaderId);

      await expect(
        registry.connect(account2).setChildShare(childId, 3000)
      ).to.be.revertedWith("not parent");
    });

    it("should revert if child has no parent", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);

      await expect(
        registry.connect(account1).setChildShare(leaderId, 3000)
      ).to.be.revertedWith("no parent");
    });

    it("should revert if share > 10000", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      const childId = ethers.encodeBytes32String("child1");

      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);
      await registry.connect(owner).registerReferrer(childId, account2.address, leaderId);

      await expect(
        registry.connect(account1).setChildShare(childId, 10001)
      ).to.be.revertedWith("bps>10000");
    });
  });

  describe("Lineage", function () {
    it("should return lineage from leaf to leader", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      const childId = ethers.encodeBytes32String("child1");
      const leafId = ethers.encodeBytes32String("leaf1");

      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);
      await registry.connect(owner).registerReferrer(childId, account2.address, leaderId);
      await registry.connect(owner).registerReferrer(leafId, account3.address, childId);

      const lineage = await registry.getLineage(leafId);
      expect(lineage.length).to.equal(3);
      expect(lineage[0]).to.equal(leafId);
      expect(lineage[1]).to.equal(childId);
      expect(lineage[2]).to.equal(leaderId);
    });

    it("should return single-element lineage for leader", async function () {
      const leaderId = ethers.encodeBytes32String("leader1");
      await registry.connect(owner).registerReferrer(leaderId, account1.address, ethers.ZeroHash);

      const lineage = await registry.getLineage(leaderId);
      expect(lineage.length).to.equal(1);
      expect(lineage[0]).to.equal(leaderId);
    });

    it("should revert if referrer doesn't exist", async function () {
      const fakeId = ethers.encodeBytes32String("fake");
      await expect(registry.getLineage(fakeId)).to.be.revertedWith("leaf missing");
    });

    it("should revert if depth exceeds MAX_DEPTH", async function () {
      // Create a deep hierarchy
      const ids: string[] = [];
      for (let i = 0; i < 51; i++) {
        ids.push(ethers.encodeBytes32String(`ref${i}`));
      }

      // Register leader
      await registry.connect(owner).registerReferrer(ids[50], account1.address, ethers.ZeroHash);

      // Register chain
      for (let i = 49; i >= 0; i--) {
        await registry.connect(owner).registerReferrer(ids[i], account1.address, ids[i + 1]);
      }

      // Should revert on 51st level
      await expect(registry.getLineage(ids[0])).to.be.revertedWith("depth exceeded");
    });
  });
});

