import { expect } from "chai";
import { ethers } from "hardhat";

describe("Payment V2", function () {
  let payment: any;
  let registry: any;
  let owner: any;
  let treasury: any;
  let payer: any;
  let leader: any;
  let child: any;
  let leaf: any;

  let usdc: any;
  let truu: any;
  let eth: any;
  let priceOracle: any;

  beforeEach(async function () {
    [owner, treasury, payer, leader, child, leaf] = await (ethers as any).getSigners();

    // Deploy tokens
    const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
    usdc = await MockToken.deploy("USD Coin", "USDC", 6);
    await usdc.waitForDeployment();
    truu = await MockToken.deploy("TRUU", "TRUU", 6);
    await truu.waitForDeployment();
    eth = await MockToken.deploy("Ethereum", "ETH", 18);
    await eth.waitForDeployment();

    // Deploy price oracle
    const MockPriceOracle = await ethers.getContractFactory("contracts/mocks/MockPriceOracle.sol:MockPriceOracle");
    priceOracle = await MockPriceOracle.deploy();
    await priceOracle.waitForDeployment();

    // Set prices: USDC = $1, TRUU = $2, ETH = $3000
    await priceOracle.setPrice(await usdc.getAddress(), 1e8, 0); // $1.00
    await priceOracle.setPrice(await truu.getAddress(), 2e8, 0); // $2.00
    await priceOracle.setPrice(await eth.getAddress(), 3000e8, 0); // $3000.00

    // Deploy registry
    const Registry = await ethers.getContractFactory("ReferrerRegistry");
    registry = await Registry.deploy(owner.address);
    await registry.waitForDeployment();

    // Setup referrer hierarchy: leaf -> child -> leader
    const leaderId = ethers.encodeBytes32String("leader1");
    const childId = ethers.encodeBytes32String("child1");
    const leafId = ethers.encodeBytes32String("leaf1");

    await registry.connect(owner).registerReferrer(leaderId, leader.address, ethers.ZeroHash);
    await registry.connect(owner).registerReferrer(childId, child.address, leaderId);
    await registry.connect(owner).registerReferrer(leafId, leaf.address, childId);

    // Set child shares: child keeps 50%, leaf keeps 30%
    await registry.connect(leader).setChildShare(childId, 5000);
    await registry.connect(child).setChildShare(leafId, 3000);

    // Deploy payment contract
    const Payment = await ethers.getContractFactory("Payment");
    payment = await Payment.deploy(owner.address, treasury.address, await registry.getAddress());
    await payment.waitForDeployment();

    // Setup allowlists
    await payment.connect(owner).setUsdStable(await usdc.getAddress(), true);
    await payment.connect(owner).setOracleAllowed(await priceOracle.getAddress(), true);
  });

  describe("Order Management", function () {
    it("should create an order", async function () {
      const orderId = ethers.encodeBytes32String("order1");
      const leafId = ethers.encodeBytes32String("leaf1");
      const priceUsd = 100e8; // $100

      const referralConfig = {
        rewardBps: 1000, // 10%
        rewardTokens: [await truu.getAddress()],
        tokenBps: [10000],
        tokenOracles: [await priceOracle.getAddress()]
      };

      await payment.connect(owner).createOrder(
        orderId,
        priceUsd,
        await usdc.getAddress(),
        ethers.ZeroAddress, // USDC is stable, no oracle
        leafId,
        100, // 1% tolerance
        3600, // 1 hour max age
        referralConfig
      );

      const order = await payment.getOrder(orderId);
      expect(order.priceUsd).to.equal(priceUsd);
      expect(order.status).to.equal(0); // Pending
    });

    it("should cancel an order", async function () {
      const orderId = ethers.encodeBytes32String("order1");
      const leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000,
        rewardTokens: [await truu.getAddress()],
        tokenBps: [10000],
        tokenOracles: [await priceOracle.getAddress()]
      };

      await payment.connect(owner).createOrder(
        orderId,
        100e8,
        await usdc.getAddress(),
        ethers.ZeroAddress,
        leafId,
        100,
        3600,
        referralConfig
      );

      await payment.connect(owner).cancelOrder(orderId);
      const order = await payment.getOrder(orderId);
      expect(order.status).to.equal(2); // Cancelled
    });

    it("should revert if order already exists", async function () {
      const orderId = ethers.encodeBytes32String("order1");
      const leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000,
        rewardTokens: [await truu.getAddress()],
        tokenBps: [10000],
        tokenOracles: [await priceOracle.getAddress()]
      };

      await payment.connect(owner).createOrder(
        orderId,
        100e8,
        await usdc.getAddress(),
        ethers.ZeroAddress,
        leafId,
        100,
        3600,
        referralConfig
      );

      await expect(
        payment.connect(owner).createOrder(
          orderId,
          100e8,
          await usdc.getAddress(),
          ethers.ZeroAddress,
          leafId,
          100,
          3600,
          referralConfig
        )
      ).to.be.revertedWith("exists");
    });

    it("should revert if tokenBps don't sum to 10000", async function () {
      const orderId = ethers.encodeBytes32String("order1");
      const leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000,
        rewardTokens: [await truu.getAddress()],
        tokenBps: [5000], // Should be 10000
        tokenOracles: [await priceOracle.getAddress()]
      };

      await expect(
        payment.connect(owner).createOrder(
          orderId,
          100e8,
          await usdc.getAddress(),
          ethers.ZeroAddress,
          leafId,
          100,
          3600,
          referralConfig
        )
      ).to.be.revertedWith("tokenBps sum");
    });
  });

  describe("Payment Processing", function () {
    let orderId: string;
    let leafId: string;

    beforeEach(async function () {
      orderId = ethers.encodeBytes32String("order1");
      leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000, // 10%
        rewardTokens: [await truu.getAddress()],
        tokenBps: [10000],
        tokenOracles: [await priceOracle.getAddress()]
      };

      await payment.connect(owner).createOrder(
        orderId,
        100e8, // $100
        await usdc.getAddress(),
        ethers.ZeroAddress,
        leafId,
        100, // 1% tolerance
        3600,
        referralConfig
      );

      // Fund payer and contract
      await usdc.mint(payer.address, 100_000_000); // 100 USDC
      await truu.mint(await payment.getAddress(), 10_000_000); // 10 TRUU
      await usdc.connect(payer).approve(await payment.getAddress(), 100_000_000);
    });

    it("should process payment and distribute rewards", async function () {
      // Expected: $100 order, 10% rewards = $10, all in TRUU
      // TRUU price = $2, so $10 = 5 TRUU
      // Distribution: leaf 30% = 1.5, child 50% of remainder = 1.75, leader gets rest = 1.75

      await payment.connect(payer).pay(orderId, 100_000_000); // 100 USDC

      // Check order status
      const order = await payment.getOrder(orderId);
      expect(order.status).to.equal(1); // Paid

      // Check treasury received full payment (rewards are in separate token)
      // $100 order, $10 rewards in TRUU, $100 USDC to treasury
      expect(await usdc.balanceOf(treasury.address)).to.equal(100_000_000);

      // Check rewards distributed
      // Leaf: 5 * 0.3 = 1.5 TRUU
      // Child: (5 - 1.5) * 0.5 = 1.75 TRUU
      // Leader: 5 - 1.5 - 1.75 = 1.75 TRUU
      const leafBalance = await truu.balanceOf(leaf.address);
      const childBalance = await truu.balanceOf(child.address);
      const leaderBalance = await truu.balanceOf(leader.address);

      expect(leafBalance).to.be.closeTo(1_500_000, 1000); // 1.5 TRUU with 6 decimals
      expect(childBalance).to.be.closeTo(1_750_000, 1000);
      expect(leaderBalance).to.be.closeTo(1_750_000, 1000);
    });

    it("should revert if order not pending", async function () {
      await payment.connect(payer).pay(orderId, 100_000_000);
      await expect(
        payment.connect(payer).pay(orderId, 100_000_000)
      ).to.be.revertedWith("not pending");
    });

    it("should revert if amount outside tolerance", async function () {
      // Tolerance is 1%, so valid range is 99-101 USDC
      await expect(
        payment.connect(payer).pay(orderId, 98_000_000)
      ).to.be.revertedWith("slippage");

      await expect(
        payment.connect(payer).pay(orderId, 102_000_000)
      ).to.be.revertedWith("slippage");
    });

    it("should revert if oracle is stale", async function () {
      // Create order with non-stable token that requires oracle
      const orderId2 = ethers.encodeBytes32String("order-stale");
      const leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000,
        rewardTokens: [await truu.getAddress()],
        tokenBps: [10000],
        tokenOracles: [await priceOracle.getAddress()]
      };

      // Remove USDC from stable list temporarily and create order with oracle
      await payment.connect(owner).setUsdStable(await usdc.getAddress(), false);

      await payment.connect(owner).createOrder(
        orderId2,
        100e8,
        await usdc.getAddress(),
        await priceOracle.getAddress(), // Now requires oracle
        leafId,
        100,
        3600, // 1 hour max age
        referralConfig
      );

      // Set oracle price to be old (2 hours ago)
      const blockNum = await ethers.provider.getBlockNumber();
      const block = await ethers.provider.getBlock(blockNum);
      const twoHoursAgo = block!.timestamp - 7200;
      await priceOracle.setPrice(await usdc.getAddress(), 1e8, twoHoursAgo);

      await usdc.mint(payer.address, 100_000_000);
      await usdc.connect(payer).approve(await payment.getAddress(), 100_000_000);
      await truu.mint(await payment.getAddress(), 10_000_000);

      await expect(
        payment.connect(payer).pay(orderId2, 100_000_000)
      ).to.be.revertedWith("stale price");

      // Restore USDC to stable list
      await payment.connect(owner).setUsdStable(await usdc.getAddress(), true);
    });
  });

  describe("Multi-Token Rewards", function () {
    it("should distribute multiple reward tokens", async function () {
      const orderId = ethers.encodeBytes32String("order2");
      const leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000, // 10%
        rewardTokens: [await truu.getAddress(), await eth.getAddress()],
        tokenBps: [5000, 5000], // 50% each
        tokenOracles: [await priceOracle.getAddress(), await priceOracle.getAddress()]
      };

      await payment.connect(owner).createOrder(
        orderId,
        100e8, // $100
        await usdc.getAddress(),
        ethers.ZeroAddress,
        leafId,
        100,
        3600,
        referralConfig
      );

      // Fund
      await usdc.mint(payer.address, 100_000_000);
      await truu.mint(await payment.getAddress(), 10_000_000);
      await eth.mint(await payment.getAddress(), ethers.parseEther("0.1"));
      await usdc.connect(payer).approve(await payment.getAddress(), 100_000_000);

      await payment.connect(payer).pay(orderId, 100_000_000);

      // $10 rewards split: $5 TRUU, $5 ETH
      // TRUU: $5 / $2 = 2.5 TRUU
      // ETH: $5 / $3000 = 0.00167 ETH

      // Check both tokens were distributed
      expect(await truu.balanceOf(leaf.address)).to.be.gt(0);
      expect(await eth.balanceOf(leaf.address)).to.be.gt(0);
    });
  });

  describe("Empty Referral Config", function () {
    it("should send 100% to treasury if no referral config", async function () {
      const orderId = ethers.encodeBytes32String("order3");
      const leafId = ethers.encodeBytes32String("leaf1");

      const emptyReferralConfig = {
        rewardBps: 0,
        rewardTokens: [],
        tokenBps: [],
        tokenOracles: []
      };

      await payment.connect(owner).createOrder(
        orderId,
        100e8,
        await usdc.getAddress(),
        ethers.ZeroAddress,
        leafId,
        100,
        3600,
        emptyReferralConfig
      );

      await usdc.mint(payer.address, 100_000_000);
      await usdc.connect(payer).approve(await payment.getAddress(), 100_000_000);

      await payment.connect(payer).pay(orderId, 100_000_000);

      // All should go to treasury
      expect(await usdc.balanceOf(treasury.address)).to.equal(100_000_000);
      expect(await truu.balanceOf(leaf.address)).to.equal(0);
    });
  });

  describe("Insufficient Reward Balance", function () {
    it("should revert if reward token balance insufficient", async function () {
      const orderId = ethers.encodeBytes32String("order4");
      const leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000,
        rewardTokens: [await truu.getAddress()],
        tokenBps: [10000],
        tokenOracles: [await priceOracle.getAddress()]
      };

      await payment.connect(owner).createOrder(
        orderId,
        100e8,
        await usdc.getAddress(),
        ethers.ZeroAddress,
        leafId,
        100,
        3600,
        referralConfig
      );

      await usdc.mint(payer.address, 100_000_000);
      // Don't fund contract with TRUU
      await usdc.connect(payer).approve(await payment.getAddress(), 100_000_000);

      await expect(
        payment.connect(payer).pay(orderId, 100_000_000)
      ).to.be.revertedWith("insufficient reward");
    });
  });

  describe("Reward Token Equals Accepted Token", function () {
    it("should net from received funds when reward token equals accepted token", async function () {
      const orderId = ethers.encodeBytes32String("order5");
      const leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000, // 10%
        rewardTokens: [await usdc.getAddress()], // Same as accepted token
        tokenBps: [10000],
        tokenOracles: [ethers.ZeroAddress] // USDC is stable
      };

      await payment.connect(owner).createOrder(
        orderId,
        100e8,
        await usdc.getAddress(),
        ethers.ZeroAddress,
        leafId,
        100,
        3600,
        referralConfig
      );

      await usdc.mint(payer.address, 100_000_000);
      await usdc.connect(payer).approve(await payment.getAddress(), 100_000_000);

      await payment.connect(payer).pay(orderId, 100_000_000);

      // $10 should go to rewards (distributed), $90 to treasury
      const treasuryBalance = await usdc.balanceOf(treasury.address);
      expect(treasuryBalance).to.be.closeTo(90_000_000, 1000);

      // Rewards should be distributed
      expect(await usdc.balanceOf(leaf.address)).to.be.gt(0);
    });
  });

  describe("Admin Functions", function () {
    it("should allow owner to set USD stable", async function () {
      await payment.connect(owner).setUsdStable(await truu.getAddress(), true);
      expect(await payment.usdStableAllowlist(await truu.getAddress())).to.be.true;
    });

    it("should allow owner to set oracle allowed", async function () {
      const newOracle = await ethers.getContractFactory("contracts/mocks/MockPriceOracle.sol:MockPriceOracle");
      const oracle2 = await newOracle.deploy();
      await oracle2.waitForDeployment();

      await payment.connect(owner).setOracleAllowed(await oracle2.getAddress(), true);
      expect(await payment.oracleAllowlist(await oracle2.getAddress())).to.be.true;
    });

    it("should revert if non-owner tries admin functions", async function () {
      await expect(
        payment.connect(payer).setUsdStable(await truu.getAddress(), true)
      ).to.be.revertedWithCustomError(payment, "OwnableUnauthorizedAccount");
    });
  });

  describe("Pause", function () {
    it("should block payments when paused", async function () {
      const orderId = ethers.encodeBytes32String("order6");
      const leafId = ethers.encodeBytes32String("leaf1");

      const referralConfig = {
        rewardBps: 1000,
        rewardTokens: [await truu.getAddress()],
        tokenBps: [10000],
        tokenOracles: [await priceOracle.getAddress()]
      };

      await payment.connect(owner).createOrder(
        orderId,
        100e8,
        await usdc.getAddress(),
        ethers.ZeroAddress,
        leafId,
        100,
        3600,
        referralConfig
      );

      await usdc.mint(payer.address, 100_000_000);
      await usdc.connect(payer).approve(await payment.getAddress(), 100_000_000);
      await truu.mint(await payment.getAddress(), 10_000_000);

    await payment.connect(owner).pause();
      await expect(
        payment.connect(payer).pay(orderId, 100_000_000)
      ).to.be.revertedWithCustomError(payment, "EnforcedPause");

    await payment.connect(owner).unpause();
      await payment.connect(payer).pay(orderId, 100_000_000);
      const order = await payment.getOrder(orderId);
      expect(order.status).to.equal(1);
    });
  });
});
