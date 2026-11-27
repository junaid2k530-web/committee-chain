// Load secrets (PRIVATE_KEY) from the .env file
require("dotenv").config();
// Plugins: ethers.js, test matchers, contract verification
require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");
require("@nomicfoundation/hardhat-verify");

// Your deployer wallet's private key (a FRESH testnet-only wallet, never your real one)
// Only used if it looks like a real 32-byte key, so `npm test` works even with a bad/missing .env
const RAW_KEY = (process.env.PRIVATE_KEY || "").trim();
const PRIVATE_KEY = /^(0x)?[0-9a-fA-F]{64}$/.test(RAW_KEY) ? RAW_KEY : undefined;
if (RAW_KEY && !PRIVATE_KEY) {
  console.warn("⚠  PRIVATE_KEY in .env is not a valid 32-byte private key (did you paste the wallet ADDRESS?). Fuji deploy disabled.");
}

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: { enabled: true, runs: 200 }, // smaller, cheaper bytecode
      viaIR: true,                              // avoids "stack too deep" in getInfo()
    },
  },
  networks: {
    // Avalanche Fuji testnet (C-Chain)
    fuji: {
      url: "https://api.avax-test.network/ext/bc/C/rpc",
      chainId: 43113,
      accounts: PRIVATE_KEY ? [PRIVATE_KEY] : [],
    },
  },
  // Contract verification on Snowtrace / Routescan (testnet)
  etherscan: {
    apiKey: { avalancheFujiTestnet: "snowtrace" }, // Routescan accepts any string
    customChains: [
      {
        network: "avalancheFujiTestnet",
        chainId: 43113,
        urls: {
          apiURL: "https://api.routescan.io/v2/network/testnet/evm/43113/etherscan",
          browserURL: "https://testnet.snowtrace.io",
        },
      },
    ],
  },
  sourcify: { enabled: false },
};
