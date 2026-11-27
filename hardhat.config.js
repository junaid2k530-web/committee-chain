// Load secrets (PRIVATE_KEY) from the .env file
require("dotenv").config();
// Plugins: ethers.js, test matchers, contract verification
require("@nomicfoundation/hardhat-ethers");
require("@nomicfoundation/hardhat-chai-matchers");
require("@nomicfoundation/hardhat-verify");

// Your deployer wallet's private key (a FRESH testnet-only wallet, never your real one)
const PRIVATE_KEY = process.env.PRIVATE_KEY;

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
