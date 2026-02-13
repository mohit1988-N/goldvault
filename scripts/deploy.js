/**
 * Deployment Script for GoldInvestment Contract
 * ================================================
 * Deploys the GoldInvestment.sol smart contract to the
 * configured network (Sepolia Testnet or localhost).
 *
 * Usage:
 *   npm run deploy:sepolia    → Deploy to Sepolia Testnet
 *   npm run deploy:localhost   → Deploy to local Hardhat node
 *
 * After deployment, copy the contract address printed in the
 * console and paste it into `js/app.js` → CONTRACT_ADDRESS.
 */

const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("=".repeat(60));
    console.log("   GoldVault — Smart Contract Deployment");
    console.log("=".repeat(60));

    // Get deployer account info
    const [deployer] = await hre.ethers.getSigners();
    const balance = await hre.ethers.provider.getBalance(deployer.address);

    console.log("\n📋 Deployment Details:");
    console.log(`   Deployer Address : ${deployer.address}`);
    console.log(`   Deployer Balance : ${hre.ethers.formatEther(balance)} ETH`);
    console.log(`   Network          : ${hre.network.name}`);
    console.log(`   Chain ID         : ${(await hre.ethers.provider.getNetwork()).chainId}`);

    // Check balance
    if (balance === 0n) {
        console.log("\n❌ ERROR: Deployer account has 0 ETH. Get Sepolia ETH from a faucet:");
        console.log("   https://sepoliafaucet.com");
        console.log("   https://www.alchemy.com/faucets/ethereum-sepolia");
        process.exit(1);
    }

    console.log("\n🔨 Compiling and deploying GoldInvestment contract...\n");

    // Deploy the contract
    const GoldInvestment = await hre.ethers.getContractFactory("GoldInvestment");
    const goldInvestment = await GoldInvestment.deploy();

    // Wait for deployment to complete
    await goldInvestment.waitForDeployment();

    const contractAddress = await goldInvestment.getAddress();

    console.log("✅ Contract deployed successfully!\n");
    console.log("=".repeat(60));
    console.log(`   CONTRACT ADDRESS: ${contractAddress}`);
    console.log("=".repeat(60));

    // Verify deployment by reading initial values
    const goldPrice = await goldInvestment.goldPricePerGram();
    const owner = await goldInvestment.owner();

    console.log("\n📊 Contract State:");
    console.log(`   Owner            : ${owner}`);
    console.log(`   Gold Price/Gram  : ${hre.ethers.formatEther(goldPrice)} ETH`);
    console.log(`   Contract Balance : 0 ETH`);

    // Generate the ABI file for the frontend
    console.log("\n📄 Generating frontend config...");

    const artifactPath = path.join(__dirname, "..", "artifacts", "contracts", "GoldInvestment.sol", "GoldInvestment.json");

    if (fs.existsSync(artifactPath)) {
        const artifact = JSON.parse(fs.readFileSync(artifactPath, "utf8"));

        // Write a JS config file for the frontend
        const frontendConfig = `// ============================================================
// AUTO-GENERATED — Contract deployment config
// Generated at: ${new Date().toISOString()}
// Network: ${hre.network.name}
// ============================================================

const CONTRACT_ADDRESS = "${contractAddress}";

const CONTRACT_ABI = ${JSON.stringify(artifact.abi, null, 2)};
`;

        const configOutputPath = path.join(__dirname, "..", "js", "contract-config.js");
        fs.writeFileSync(configOutputPath, frontendConfig);
        console.log(`   ✅ Saved to: js/contract-config.js`);
    }

    // Print next steps
    console.log("\n" + "=".repeat(60));
    console.log("   🚀 NEXT STEPS");
    console.log("=".repeat(60));
    console.log(`
   1. Copy the CONTRACT ADDRESS above.

   2. Open js/app.js and replace:
      const CONTRACT_ADDRESS = "0xYOUR_CONTRACT_ADDRESS_HERE";
      with:
      const CONTRACT_ADDRESS = "${contractAddress}";

      OR use the auto-generated js/contract-config.js file.

   3. Open index.html in your browser.

   4. Connect MetaMask (on Sepolia Testnet).

   5. Try investing some Sepolia ETH!

   View on Etherscan:
   https://sepolia.etherscan.io/address/${contractAddress}
  `);

    // Verify on Etherscan (if API key is set)
    if (process.env.ETHERSCAN_API_KEY && hre.network.name === "sepolia") {
        console.log("🔍 Verifying contract on Etherscan...");
        try {
            // Wait a few blocks for Etherscan to index
            console.log("   Waiting 30 seconds for Etherscan indexing...");
            await new Promise((resolve) => setTimeout(resolve, 30000));

            await hre.run("verify:verify", {
                address: contractAddress,
                constructorArguments: [],
            });
            console.log("   ✅ Contract verified on Etherscan!");
        } catch (err) {
            if (err.message.includes("Already Verified")) {
                console.log("   ✅ Contract already verified on Etherscan.");
            } else {
                console.log("   ⚠️  Etherscan verification failed:", err.message);
                console.log("   You can verify manually later with:");
                console.log(`   npx hardhat verify --network sepolia ${contractAddress}`);
            }
        }
    }
}

// Execute deployment
main()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("\n❌ Deployment failed:", error);
        process.exit(1);
    });
