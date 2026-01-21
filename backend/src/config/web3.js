const { ethers } = require('ethers');
const fs = require('fs');
const path = require('path');

// Load contract info
const contractInfoPath = path.join(__dirname, '../../contract-info.json');
let contractInfo;

try {
  contractInfo = JSON.parse(fs.readFileSync(contractInfoPath, 'utf8'));
} catch (error) {
  console.error('Contract info not found. Please deploy the smart contract first.');
  process.exit(1);
}

// Load contract ABI
const artifactPath = path.join(__dirname, '../../../smart-contracts/artifacts/contracts/InvoicePayment.sol/InvoicePayment.json');
let contractABI;

try {
  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
  contractABI = artifact.abi;
} catch (error) {
  console.error('Contract ABI not found. Please compile the smart contract first.');
  process.exit(1);
}

// Setup provider (local Hardhat node)
const provider = new ethers.JsonRpcProvider(process.env.RPC_URL || 'http://127.0.0.1:8545');

// Create contract instance
const contract = new ethers.Contract(
  contractInfo.contractAddress,
  contractABI,
  provider
);

// Get signers for transactions - FIX pentru Ethers v6
async function getSigner(index = 0) {
  // Pentru Hardhat local, folosim private keys hardcodate
  const privateKeys = [
    '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80', // Account 0
    '0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d', // Account 1
    '0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a', // Account 2
    '0x7c852118294e51e653712a81e05800f419141751be58f605c371e15141b007a6', // Account 3
  ];
  
  if (index >= privateKeys.length) {
    throw new Error(`Invalid signer index: ${index}`);
  }
  
  return new ethers.Wallet(privateKeys[index], provider);
}

module.exports = {
  provider,
  contract,
  contractInfo,
  getSigner,
  ethers
};