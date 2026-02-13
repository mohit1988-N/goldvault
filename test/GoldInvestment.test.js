/**
 * Unit Tests for GoldInvestment Smart Contract
 * =============================================
 * Run with: npm test
 *
 * Tests cover:
 *  1. Deployment & initial state
 *  2. Investing ETH
 *  3. Withdrawing funds
 *  4. View functions
 *  5. Edge cases & validations
 *  6. Owner-only functions
 */

const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("GoldInvestment", function () {
    let goldInvestment;
    let owner;
    let investor1;
    let investor2;

    // Deploy a fresh contract before each test
    beforeEach(async function () {
        [owner, investor1, investor2] = await ethers.getSigners();

        const GoldInvestment = await ethers.getContractFactory("GoldInvestment");
        goldInvestment = await GoldInvestment.deploy();
        await goldInvestment.waitForDeployment();
    });

    // =============================================
    //  DEPLOYMENT TESTS
    // =============================================
    describe("Deployment", function () {
        it("Should set the deployer as owner", async function () {
            expect(await goldInvestment.owner()).to.equal(owner.address);
        });

        it("Should set default gold price to 0.01 ETH", async function () {
            const price = await goldInvestment.goldPricePerGram();
            expect(price).to.equal(ethers.parseEther("0.01"));
        });

        it("Should start with zero total invested ETH", async function () {
            expect(await goldInvestment.totalInvestedETH()).to.equal(0);
        });

        it("Should start with zero total gold distributed", async function () {
            expect(await goldInvestment.totalGoldDistributed()).to.equal(0);
        });

        it("Should start with zero total investors", async function () {
            expect(await goldInvestment.totalInvestors()).to.equal(0);
        });
    });

    // =============================================
    //  INVEST TESTS
    // =============================================
    describe("Invest", function () {
        it("Should allow investing ETH and receive gold grams", async function () {
            // Invest 0.05 ETH → should receive 5 gold grams (price = 0.01 ETH/gram)
            const investAmount = ethers.parseEther("0.05");

            await expect(
                goldInvestment.connect(investor1).invest({ value: investAmount })
            )
                .to.emit(goldInvestment, "Invested")
                .withArgs(investor1.address, investAmount, 5, (timestamp) => timestamp > 0);

            const [amountInvested, goldGrams, timestamp] =
                await goldInvestment.getInvestment(investor1.address);

            expect(amountInvested).to.equal(investAmount);
            expect(goldGrams).to.equal(5);
            expect(timestamp).to.be.greaterThan(0);
        });

        it("Should revert if investing 0 ETH", async function () {
            await expect(
                goldInvestment.connect(investor1).invest({ value: 0 })
            ).to.be.revertedWith("Investment amount must be greater than 0");
        });

        it("Should revert if investment is too small for 1 gram", async function () {
            // Investing less than 0.01 ETH should give 0 grams → revert
            const tinyAmount = ethers.parseEther("0.005");
            await expect(
                goldInvestment.connect(investor1).invest({ value: tinyAmount })
            ).to.be.revertedWith("Investment too small to receive any gold grams");
        });

        it("Should accumulate investments for the same investor", async function () {
            const amount1 = ethers.parseEther("0.02"); // 2 grams
            const amount2 = ethers.parseEther("0.03"); // 3 grams

            await goldInvestment.connect(investor1).invest({ value: amount1 });
            await goldInvestment.connect(investor1).invest({ value: amount2 });

            const [amountInvested, goldGrams] =
                await goldInvestment.getInvestment(investor1.address);

            expect(amountInvested).to.equal(amount1 + amount2);
            expect(goldGrams).to.equal(5); // 2 + 3
        });

        it("Should track total investors correctly", async function () {
            await goldInvestment
                .connect(investor1)
                .invest({ value: ethers.parseEther("0.01") });
            await goldInvestment
                .connect(investor2)
                .invest({ value: ethers.parseEther("0.01") });

            expect(await goldInvestment.totalInvestors()).to.equal(2);
        });

        it("Should not double-count an investor who invests twice", async function () {
            await goldInvestment
                .connect(investor1)
                .invest({ value: ethers.parseEther("0.01") });
            await goldInvestment
                .connect(investor1)
                .invest({ value: ethers.parseEther("0.02") });

            expect(await goldInvestment.totalInvestors()).to.equal(1);
        });

        it("Should update totalInvestedETH and totalGoldDistributed", async function () {
            await goldInvestment
                .connect(investor1)
                .invest({ value: ethers.parseEther("0.05") });

            expect(await goldInvestment.totalInvestedETH()).to.equal(
                ethers.parseEther("0.05")
            );
            expect(await goldInvestment.totalGoldDistributed()).to.equal(5);
        });
    });

    // =============================================
    //  WITHDRAW TESTS
    // =============================================
    describe("Withdraw", function () {
        it("Should allow withdrawal and return ETH to investor", async function () {
            const investAmount = ethers.parseEther("0.05");

            // Invest first
            await goldInvestment.connect(investor1).invest({ value: investAmount });

            // Check contract balance
            expect(
                await ethers.provider.getBalance(await goldInvestment.getAddress())
            ).to.equal(investAmount);

            // Withdraw
            await expect(goldInvestment.connect(investor1).withdraw())
                .to.emit(goldInvestment, "Withdrawn")
                .withArgs(investor1.address, investAmount, (ts) => ts > 0);

            // Investment should be reset
            const [amountInvested, goldGrams] =
                await goldInvestment.getInvestment(investor1.address);
            expect(amountInvested).to.equal(0);
            expect(goldGrams).to.equal(0);
        });

        it("Should revert if no active investment", async function () {
            await expect(
                goldInvestment.connect(investor1).withdraw()
            ).to.be.revertedWith("No active investment found");
        });

        it("Should decrement totalInvestors after withdrawal", async function () {
            await goldInvestment
                .connect(investor1)
                .invest({ value: ethers.parseEther("0.01") });
            expect(await goldInvestment.totalInvestors()).to.equal(1);

            await goldInvestment.connect(investor1).withdraw();
            expect(await goldInvestment.totalInvestors()).to.equal(0);
        });
    });

    // =============================================
    //  VIEW FUNCTIONS
    // =============================================
    describe("View Functions", function () {
        it("getInvestment should return zeros for non-investors", async function () {
            const [amountInvested, goldGrams, timestamp] =
                await goldInvestment.getInvestment(investor1.address);

            expect(amountInvested).to.equal(0);
            expect(goldGrams).to.equal(0);
            expect(timestamp).to.equal(0);
        });

        it("getContractBalance should return held ETH", async function () {
            await goldInvestment
                .connect(investor1)
                .invest({ value: ethers.parseEther("0.1") });

            expect(await goldInvestment.getContractBalance()).to.equal(
                ethers.parseEther("0.1")
            );
        });

        it("getPlatformStats should return aggregated data", async function () {
            await goldInvestment
                .connect(investor1)
                .invest({ value: ethers.parseEther("0.05") });
            await goldInvestment
                .connect(investor2)
                .invest({ value: ethers.parseEther("0.03") });

            const [totalETH, totalGold, totalInv, balance] =
                await goldInvestment.getPlatformStats();

            expect(totalETH).to.equal(ethers.parseEther("0.08"));
            expect(totalGold).to.equal(8); // 5 + 3
            expect(totalInv).to.equal(2);
            expect(balance).to.equal(ethers.parseEther("0.08"));
        });
    });

    // =============================================
    //  OWNER FUNCTIONS
    // =============================================
    describe("Owner Functions", function () {
        it("Should allow owner to update gold price", async function () {
            const newPrice = ethers.parseEther("0.02");

            await expect(goldInvestment.connect(owner).setGoldPrice(newPrice))
                .to.emit(goldInvestment, "GoldPriceUpdated")
                .withArgs(ethers.parseEther("0.01"), newPrice);

            expect(await goldInvestment.goldPricePerGram()).to.equal(newPrice);
        });

        it("Should revert if non-owner tries to update price", async function () {
            await expect(
                goldInvestment
                    .connect(investor1)
                    .setGoldPrice(ethers.parseEther("0.02"))
            ).to.be.revertedWith("Only the contract owner can call this function");
        });

        it("Should revert if setting gold price to 0", async function () {
            await expect(
                goldInvestment.connect(owner).setGoldPrice(0)
            ).to.be.revertedWith("Gold price must be greater than 0");
        });

        it("Should allow ownership transfer", async function () {
            await goldInvestment.connect(owner).transferOwnership(investor1.address);
            expect(await goldInvestment.owner()).to.equal(investor1.address);
        });

        it("Should revert ownership transfer to zero address", async function () {
            await expect(
                goldInvestment.connect(owner).transferOwnership(ethers.ZeroAddress)
            ).to.be.revertedWith("New owner cannot be the zero address");
        });
    });

    // =============================================
    //  RECEIVE FUNCTION (Direct ETH Transfer)
    // =============================================
    describe("Receive function", function () {
        it("Should treat direct ETH transfers as investments", async function () {
            // Send ETH directly to the contract
            await investor1.sendTransaction({
                to: await goldInvestment.getAddress(),
                value: ethers.parseEther("0.03"),
            });

            const [amountInvested, goldGrams] =
                await goldInvestment.getInvestment(investor1.address);

            expect(amountInvested).to.equal(ethers.parseEther("0.03"));
            expect(goldGrams).to.equal(3);
        });
    });
});
