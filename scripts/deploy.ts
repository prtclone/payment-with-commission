import { ethers, network } from "hardhat";
import { writeFileSync, mkdirSync } from "fs";
import path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deployer:", deployer.address);

  const owner = process.env.OWNER_ADDRESS || deployer.address;
  const treasury = process.env.TREASURY_ADDRESS || "";
  const token = process.env.PAYMENT_TOKEN_ADDRESS || "";
  const permit2 = process.env.PERMIT2_ADDRESS || "";
  const bps = Number(process.env.COMMISSION_BPS || 1000);

  if (!treasury || !token) throw new Error("Missing TREASURY_ADDRESS or PAYMENT_TOKEN_ADDRESS env var");
  if (!ethers.isAddress(owner)) throw new Error("OWNER_ADDRESS invalid");
  if (!ethers.isAddress(treasury)) throw new Error("TREASURY_ADDRESS invalid");
  if (!ethers.isAddress(token)) throw new Error("PAYMENT_TOKEN_ADDRESS invalid");
  if (permit2 && !ethers.isAddress(permit2)) throw new Error("PERMIT2_ADDRESS invalid");
  if (bps < 0 || bps > 10_000) throw new Error("COMMISSION_BPS out of range (0..10000)");

  const Commission = await ethers.getContractFactory("Commission");
  const commission = await Commission.deploy(owner, treasury, token, bps);
  const tx = commission.deploymentTransaction();
  await commission.waitForDeployment();
  const address = await commission.getAddress();
  console.log("Commission deployed at:", address);

  if (permit2) {
    const setTx = await commission.setPermit2(permit2);
    await setTx.wait();
    console.log("Permit2 set:", permit2);
  }

  const receipt = tx ? await tx.wait() : undefined;
  const net = await ethers.provider.getNetwork();
  const chainId = Number(net.chainId);
  const artifact = {
    address,
    owner,
    treasury,
    paymentToken: token,
    commissionBps: bps,
    permit2: permit2 || null,
    network: network.name,
    chainId,
    deployer: deployer.address,
    txHash: tx?.hash || null,
    blockNumber: receipt?.blockNumber || null,
  };
  const dir = path.join(process.cwd(), "deployments");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `commission.${network.name}.json`);
  writeFileSync(file, JSON.stringify(artifact, null, 2));
  console.log("Wrote deployment artifact:", file);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});


