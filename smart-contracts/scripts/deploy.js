import hre from "hardhat";
import fs from "fs";

async function main() {
  const [deployer, approver1, approver2, approver3] = await hre.ethers.getSigners();

  const approvers = [approver1.address, approver2.address, approver3.address];
  const requiredApprovals = 2;

  const InvoicePayment = await hre.ethers.getContractFactory("InvoicePayment");
  const invoicePayment = await InvoicePayment.deploy(approvers, requiredApprovals);

  await invoicePayment.waitForDeployment();

  const deploymentInfo = {
    contractAddress: await invoicePayment.getAddress(),
    deployer: deployer.address,
    approvers,
    requiredApprovals,
    network: hre.network.name,
    deployedAt: new Date().toISOString()
  };

  fs.writeFileSync("../backend/contract-info.json", JSON.stringify(deploymentInfo, null, 2));

  console.log("✅ Contract deployed and info saved.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
