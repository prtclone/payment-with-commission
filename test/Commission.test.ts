import { expect } from "chai";
import { ethers } from "hardhat";

describe("Commission", function () {
  it("splits payments to referrer and treasury", async function () {
    const [owner, treasury, payer, referrer] = await ethers.getSigners();

    const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
    const token = await MockToken.deploy("Mock", "MCK", 6);
    await token.waitForDeployment();

    const Commission = await ethers.getContractFactory("Commission");
    const commission = await Commission.deploy(owner.address, treasury.address, await token.getAddress(), 1000);
    await commission.waitForDeployment();

    const refId = ethers.encodeBytes32String("ORDER-1");
    await commission.connect(owner).setReferrer(refId, referrer.address);
    await commission.connect(owner).enableReferrer(refId, true);

    // mint and approve
    await token.mint(payer.address, 1_000_000);
    await token.connect(payer).approve(await commission.getAddress(), 1_000_000);

    await commission.connect(payer).pay(refId, 1_000_000);

    expect(await token.balanceOf(referrer.address)).to.equal(100_000);
    expect(await token.balanceOf(treasury.address)).to.equal(900_000);
  });

  it("routes 100% to treasury when refId missing/disabled", async function () {
    const [owner, treasury, payer] = await ethers.getSigners();

    const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
    const token = await MockToken.deploy("Mock", "MCK", 6);
    await token.waitForDeployment();

    const Commission = await ethers.getContractFactory("Commission");
    const commission = await Commission.deploy(owner.address, treasury.address, await token.getAddress(), 1000);
    await commission.waitForDeployment();

    const refId = ethers.encodeBytes32String("UNKNOWN");

    await token.mint(payer.address, 1_000_000);
    await token.connect(payer).approve(await commission.getAddress(), 1_000_000);
    await commission.connect(payer).pay(refId, 1_000_000);

    // full amount goes to treasury
    expect(await token.balanceOf(treasury.address)).to.equal(1_000_000);
  });

  it("admin functions guard and update state", async function () {
    const [owner, treasury, other, referrer] = await ethers.getSigners();
    const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
    const token = await MockToken.deploy("Mock", "MCK", 6);
    await token.waitForDeployment();

    const Commission = await ethers.getContractFactory("Commission");
    const commission = await Commission.deploy(owner.address, treasury.address, await token.getAddress(), 1000);
    await commission.waitForDeployment();

    await expect(commission.connect(other).setTreasury(other.address)).to.be.reverted; // onlyOwner
    await expect(commission.connect(other).setPaymentToken(await token.getAddress())).to.be.reverted; // onlyOwner
    await expect(commission.connect(other).setCommissionBps(500)).to.be.reverted; // onlyOwner

    await commission.connect(owner).setTreasury(other.address);
    expect(await commission.treasury()).to.equal(other.address);

    await commission.connect(owner).setCommissionBps(500);
    expect(await commission.commissionBps()).to.equal(500);

    const refId = ethers.encodeBytes32String("X");
    await commission.connect(owner).setReferrer(refId, referrer.address);
    await commission.connect(owner).enableReferrer(refId, true);
    const ref = await commission.referrers(refId);
    expect(ref.account).to.equal(referrer.address);
    expect(ref.enabled).to.equal(true);

    await commission.connect(owner).removeReferrer(refId);
    const ref2 = await commission.referrers(refId);
    expect(ref2.account).to.equal(ethers.ZeroAddress);
    expect(ref2.enabled).to.equal(false);
  });

  it("rescueTokens transfers to treasury", async function () {
    const [owner, treasury] = await ethers.getSigners();
    const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
    const token = await MockToken.deploy("Mock", "MCK", 6);
    await token.waitForDeployment();

    const Commission = await ethers.getContractFactory("Commission");
    const commission = await Commission.deploy(owner.address, treasury.address, await token.getAddress(), 1000);
    await commission.waitForDeployment();

    await token.mint(await commission.getAddress(), 12345);
    await commission.connect(owner).rescueTokens(await token.getAddress(), 12345);
    expect(await token.balanceOf(treasury.address)).to.equal(12345);
  });

  it("payWithPermit2 path works", async function () {
    const [owner, treasury, payer, referrer] = await ethers.getSigners();
    const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
    const token = await MockToken.deploy("Mock", "MCK", 6);
    await token.waitForDeployment();

    const Commission = await ethers.getContractFactory("Commission");
    const commission = await Commission.deploy(owner.address, treasury.address, await token.getAddress(), 1000);
    await commission.waitForDeployment();

    const MockPermit2 = await ethers.getContractFactory("contracts/mocks/MockPermit2.sol:MockPermit2");
    const permit2 = await MockPermit2.deploy();
    await permit2.waitForDeployment();
    await commission.connect(owner).setPermit2(await permit2.getAddress());

    const refId = ethers.encodeBytes32String("ORDER-2");
    await commission.connect(owner).setReferrer(refId, referrer.address);
    await commission.connect(owner).enableReferrer(refId, true);

    await token.mint(payer.address, 1_000_000);
    await token.connect(payer).approve(await permit2.getAddress(), 1_000_000);

    const permit = {
      permitted: { token: await token.getAddress(), amount: 1_000_000n },
      nonce: 0n,
      deadline: ethers.MaxUint256,
      spender: await commission.getAddress(),
      sigDeadline: ethers.MaxUint256,
    };
    const sig = "0x"; // ignored by mock

    await commission.connect(payer).payWithPermit2(refId, 1_000_000, permit, sig);

    expect(await token.balanceOf(referrer.address)).to.equal(100_000);
    expect(await token.balanceOf(treasury.address)).to.equal(900_000);
  });

  it("pause blocks payments and unpause restores", async function () {
    const [owner, treasury, payer, referrer] = await ethers.getSigners();
    const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
    const token = await MockToken.deploy("Mock", "MCK", 6);
    await token.waitForDeployment();

    const Commission = await ethers.getContractFactory("Commission");
    const commission = await Commission.deploy(owner.address, treasury.address, await token.getAddress(), 1000);
    await commission.waitForDeployment();

    const refId = ethers.encodeBytes32String("PAUSE");
    await commission.connect(owner).setReferrer(refId, referrer.address);
    await commission.connect(owner).enableReferrer(refId, true);

    await token.mint(payer.address, 1_000_000);
    await token.connect(payer).approve(await commission.getAddress(), 1_000_000);

    await commission.connect(owner).pause();
    await expect(commission.connect(payer).pay(refId, 1_000_000)).to.be.revertedWithCustomError(commission, "EnforcedPause");

    await commission.connect(owner).unpause();
    await commission.connect(payer).pay(refId, 1_000_000);
    expect(await token.balanceOf(referrer.address)).to.equal(100_000);
    expect(await token.balanceOf(treasury.address)).to.equal(900_000);
  });
});


