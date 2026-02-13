/**
 * Hardhat Configuration for GoldVault
 * =====================================
 * Compiles Solidity contracts and deploys to Sepolia Testnet.
 *
 * Setup Steps:
 * 1. Copy `.env.example` to `.env`
 * 2. Fill in your SEPOLIA_RPC_URL and PRIVATE_KEY
 * 3. Run `npm install` to install dependencies
 * 4. Run `npm run compile` to compile contracts
 * 5. Run `npm run deploy:sepolia` to deploy to Sepolia
 */

require("dotenv").config();
require("@nomicfoundation/hardhat-toolbox");

// Read environment variables (with safe defaults for compilation)
const SEPOLIA_RPC_URL = process.env.SEPOLIA_RPC_URL || "https://rpc.sepolia.org";
const PRIVATE_KEY = process.env.PRIVATE_KEY || "0x0000000000000000000000000000000000000000000000000000000000000001";
const ETHERSCAN_API_KEY = process.env.ETHERSCAN_API_KEY || "";

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
    // Solidity compiler version (must match the pragma in your contracts)
    solidity: {
        version: "0.8.19",
        settings: {
            optimizer: {
                enabled: true,
                runs: 200,
            },
        },
    },

    // Network configurations
    networks: {
        // Local Hardhat node (for testing)
        hardhat: {
            chainId: 31337,
        },

        // Localhost (when running `npx hardhat node`)
        localhost: {
            url: "http://127.0.0.1:8545",
            chainId: 31337,
        },

        // Sepolia Testnet (for deployment)
        sepolia: {
            url: SEPOLIA_RPC_URL,
            accounts: [PRIVATE_KEY],
            chainId: 11155111,
            // Gas settings (optional — Hardhat auto-estimates)
            // gasPrice: 20000000000, // 20 gwei
        },
    },

    // Etherscan verification (optional)
    etherscan: {
        apiKey: ETHERSCAN_API_KEY,
    },

    // Paths
    paths: {
        sources: "./contracts",
        tests: "./test",
        cache: "./cache",
        artifacts: "./artifacts",
    },
};
