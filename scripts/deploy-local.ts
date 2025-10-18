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

  // Deploy commission
  const Commission = await ethers.getContractFactory("Commission");
  const commission = await Commission.deploy(deployer.address, treasury.address, await usdc.getAddress(), 1000);
  await commission.waitForDeployment();
  console.log("Commission:", await commission.getAddress());

  // Setup a sample referrer
  const refId = ethers.encodeBytes32String("LOCAL-REF");
  await commission.setReferrer(refId, referrer.address);
  await commission.enableReferrer(refId, true);

  console.log("Referrer set for refId LOCAL-REF:", referrer.address);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


