import { ethers, network } from "hardhat";
import { writeFileSync, mkdirSync } from "fs";
import path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const owner = process.env.OWNER_ADDRESS || deployer.address;
  const treasury = process.env.TREASURY_ADDRESS || "";
  const usdcAddress = process.env.USDC_ADDRESS || "";
  const usdtAddress = process.env.USDT_ADDRESS || "";

  if (!treasury) throw new Error("Missing TREASURY_ADDRESS env var");
  if (!ethers.isAddress(owner)) throw new Error("OWNER_ADDRESS invalid");
  if (!ethers.isAddress(treasury)) throw new Error("TREASURY_ADDRESS invalid");

  // Deploy ReferrerRegistry
  console.log("Deploying ReferrerRegistry...");
  const Registry = await ethers.getContractFactory("ReferrerRegistry");
  const registry = await Registry.deploy(owner);
  await registry.waitForDeployment();
  const registryAddress = await registry.getAddress();
  console.log("ReferrerRegistry deployed at:", registryAddress);

  // Deploy Payment
  console.log("Deploying Payment...");
  const Payment = await ethers.getContractFactory("Payment");
  const payment = await Payment.deploy(owner, treasury, registryAddress);
  await payment.waitForDeployment();
  const paymentAddress = await payment.getAddress();
  console.log("Payment deployed at:", paymentAddress);

  // Setup USD-stable allowlist
  if (usdcAddress && ethers.isAddress(usdcAddress)) {
    const tx1 = await payment.setUsdStable(usdcAddress, true);
    await tx1.wait();
    console.log("USDC added to stable allowlist:", usdcAddress);
  }

  if (usdtAddress && ethers.isAddress(usdtAddress)) {
    const tx2 = await payment.setUsdStable(usdtAddress, true);
    await tx2.wait();
    console.log("USDT added to stable allowlist:", usdtAddress);
  }

  const receipt = await payment.deploymentTransaction()?.wait();
  const net = await ethers.provider.getNetwork();
  const chainId = Number(net.chainId);
  const artifact = {
    registry: registryAddress,
    payment: paymentAddress,
    owner,
    treasury,
    network: network.name,
    chainId,
    deployer: deployer.address,
    txHash: receipt?.hash || null,
    blockNumber: receipt?.blockNumber || null,
  };
  const dir = path.join(process.cwd(), "deployments");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `payment-v2.${network.name}.json`);
  writeFileSync(file, JSON.stringify(artifact, null, 2));
  console.log("Wrote deployment artifact:", file);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
