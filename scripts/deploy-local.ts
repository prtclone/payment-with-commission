import { ethers } from "hardhat";

async function main() {
  const [deployer, treasury, referrer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);
  console.log("Treasury:", treasury.address);
  console.log("Referrer:", referrer.address);

  // Deploy mock USDC
  const MockToken = await ethers.getContractFactory("contracts/mocks/MockERC20.sol:MockERC20");
  const usdc = await MockToken.deploy("Mock USDC", "mUSDC", 6);
  await usdc.waitForDeployment();
  console.log("Mock USDC:", await usdc.getAddress());

  // Deploy payment
  const Payment = await ethers.getContractFactory("Payment");
  const payment = await Payment.deploy(deployer.address, treasury.address, await usdc.getAddress(), 1000);
  await payment.waitForDeployment();
  console.log("Payment:", await payment.getAddress());

  // Setup a sample referrer
  const refId = ethers.encodeBytes32String("LOCAL-REF");
  await payment.setReferrer(refId, referrer.address);
  await payment.enableReferrer(refId, true);

  console.log("Referrer set for refId LOCAL-REF:", referrer.address);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


