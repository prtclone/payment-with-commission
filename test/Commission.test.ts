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
});


