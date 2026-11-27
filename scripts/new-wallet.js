// Creates a fresh TESTNET-ONLY deployer wallet and saves its key to .env.
// Run: npm run wallet
// Prints only the address (fund it with Fuji AVAX). Never prints or commits the key.
const fs = require("fs");
const path = require("path");
const { Wallet } = require("ethers");

const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath) && /PRIVATE_KEY=0x[0-9a-fA-F]{64}/.test(fs.readFileSync(envPath, "utf8"))) {
  const key = fs.readFileSync(envPath, "utf8").match(/PRIVATE_KEY=(0x[0-9a-fA-F]{64})/)[1];
  console.log(".env already has a wallet. Deployer address:", new Wallet(key).address);
  process.exit(0);
}
const w = Wallet.createRandom();
fs.writeFileSync(envPath, `# Testnet-only deployer wallet. NEVER commit this file. NEVER send real funds here.\nPRIVATE_KEY=${w.privateKey}\n`);
console.log("Saved new wallet to .env. Deployer address:", w.address);
console.log("Send ~0.05 Fuji C-Chain AVAX to it, then run: npm run deploy");
