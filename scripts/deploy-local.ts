import { ethers } from "hardhat";

async function main() {
  const [deployer, treasury, leader, child, leaf] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);
  console.log("Treasury:", treasury.address);
  console.log("Leader:", leader.address);
  console.log("Child:", child.address);
  console.log("Leaf:", leaf.address);

  // Deploy mock tokens
  const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
  const usdc = await MockToken.deploy("Mock USDC", "mUSDC", 6);
  await usdc.waitForDeployment();
  console.log("Mock USDC:", await usdc.getAddress());

  const truu = await MockToken.deploy("TRUU", "TRUU", 6);
  await truu.waitForDeployment();
  console.log("TRUU:", await truu.getAddress());

  const eth = await MockToken.deploy("Ethereum", "ETH", 18);
  await eth.waitForDeployment();
  console.log("ETH:", await eth.getAddress());

  // Deploy mock price oracle
  const MockPriceOracle = await ethers.getContractFactory("contracts/mocks/MockPriceOracle.sol:MockPriceOracle");
  const priceOracle = await MockPriceOracle.deploy();
  await priceOracle.waitForDeployment();
  console.log("Mock Price Oracle:", await priceOracle.getAddress());

  // Set prices
  await priceOracle.setPrice(await usdc.getAddress(), 1e8, 0); // $1.00
  await priceOracle.setPrice(await truu.getAddress(), 2e8, 0); // $2.00
  await priceOracle.setPrice(await eth.getAddress(), 3000e8, 0); // $3000.00
  console.log("Prices set in oracle");

  // Deploy ReferrerRegistry
  const Registry = await ethers.getContractFactory("ReferrerRegistry");
  const registry = await Registry.deploy(deployer.address);
  await registry.waitForDeployment();
  console.log("ReferrerRegistry:", await registry.getAddress());

  // Setup referrer hierarchy
  const leaderId = ethers.encodeBytes32String("leader1");
  const childId = ethers.encodeBytes32String("child1");
  const leafId = ethers.encodeBytes32String("leaf1");

  await registry.connect(deployer).registerReferrer(leaderId, leader.address, ethers.ZeroHash);
  await registry.connect(deployer).registerReferrer(childId, child.address, leaderId);
  await registry.connect(deployer).registerReferrer(leafId, leaf.address, childId);
  console.log("Referrer hierarchy set up");

  // Set child shares
  await registry.connect(leader).setChildShare(childId, 5000); // 50%
  await registry.connect(child).setChildShare(leafId, 3000); // 30%
  console.log("Child shares configured");

  // Deploy Payment
  const Payment = await ethers.getContractFactory("Payment");
  const payment = await Payment.deploy(deployer.address, treasury.address, await registry.getAddress());
  await payment.waitForDeployment();
  console.log("Payment:", await payment.getAddress());

  // Setup allowlists
  await payment.connect(deployer).setUsdStable(await usdc.getAddress(), true);
  await payment.connect(deployer).setOracleAllowed(await priceOracle.getAddress(), true);
  console.log("Allowlists configured");

  console.log("\n=== Deployment Summary ===");
  console.log("Registry:", await registry.getAddress());
  console.log("Payment:", await payment.getAddress());
  console.log("USDC:", await usdc.getAddress());
  console.log("TRUU:", await truu.getAddress());
  console.log("ETH:", await eth.getAddress());
  console.log("Price Oracle:", await priceOracle.getAddress());
  console.log("\nReferrer IDs:");
  console.log("  Leader:", leaderId);
  console.log("  Child:", childId);
  console.log("  Leaf:", leafId);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
