import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const owner = process.env.OWNER_ADDRESS || deployer.address;
  const treasury = process.env.TREASURY_ADDRESS || "";
  const token = process.env.PAYMENT_TOKEN_ADDRESS || "";
  const bps = Number(process.env.COMMISSION_BPS || 1000);

  if (!treasury || !token) {
    throw new Error("Missing TREASURY_ADDRESS or PAYMENT_TOKEN_ADDRESS env var");
  }

  const Commission = await ethers.getContractFactory("Commission");
  const commission = await Commission.deploy(owner, treasury, token, bps);
  await commission.waitForDeployment();
  console.log("Commission deployed at:", await commission.getAddress());
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


