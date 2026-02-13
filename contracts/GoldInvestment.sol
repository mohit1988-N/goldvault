// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title GoldInvestment
 * @author GoldVault Team (Academic Project)
 * @notice A decentralized gold investment smart contract.
 *         Users can invest ETH and receive digital gold grams
 *         based on a mock gold price. They can also withdraw
 *         their investment at any time.
 * @dev Deployed on Ethereum Sepolia Testnet for demonstration.
 */
contract GoldInvestment {

    // ============================================================
    //  STATE VARIABLES
    // ============================================================

    /// @notice Owner of the contract (deployer)
    address public owner;

    /// @notice Mock gold price per gram in wei (default = 0.01 ETH)
    uint256 public goldPricePerGram;

    /// @notice Total ETH invested across all users
    uint256 public totalInvestedETH;

    /// @notice Total gold grams distributed across all users
    uint256 public totalGoldDistributed;

    /// @notice Total number of unique investors
    uint256 public totalInvestors;

    // ============================================================
    //  STRUCTS
    // ============================================================

    /// @notice Stores investment details for each investor
    struct Investment {
        uint256 amountInvested;  // Total ETH invested (in wei)
        uint256 goldGrams;       // Total gold grams received
        uint256 timestamp;       // Timestamp of last investment
        bool exists;             // Whether the investor has made any investment
    }

    // ============================================================
    //  MAPPINGS
    // ============================================================

    /// @notice Maps investor address to their investment details
    mapping(address => Investment) public investments;

    // ============================================================
    //  EVENTS
    // ============================================================

    /// @notice Emitted when a user makes an investment
    event Invested(
        address indexed investor,
        uint256 ethAmount,
        uint256 goldGrams,
        uint256 timestamp
    );

    /// @notice Emitted when a user withdraws their investment
    event Withdrawn(
        address indexed investor,
        uint256 ethAmount,
        uint256 timestamp
    );

    /// @notice Emitted when the gold price is updated by the owner
    event GoldPriceUpdated(
        uint256 oldPrice,
        uint256 newPrice
    );

    // ============================================================
    //  MODIFIERS
    // ============================================================

    /// @notice Restricts function access to the contract owner
    modifier onlyOwner() {
        require(msg.sender == owner, "Only the contract owner can call this function");
        _;
    }

    // ============================================================
    //  CONSTRUCTOR
    // ============================================================

    /**
     * @notice Initializes the contract with the deployer as owner
     *         and sets the default gold price to 0.01 ETH per gram.
     */
    constructor() {
        owner = msg.sender;
        // Default mock gold price: 0.01 ETH = 10000000000000000 wei
        goldPricePerGram = 0.01 ether;
    }

    // ============================================================
    //  CORE FUNCTIONS
    // ============================================================

    /**
     * @notice Invest ETH to receive digital gold grams.
     * @dev The number of gold grams is calculated as:
     *      goldGrams = msg.value / goldPricePerGram
     *      The ETH is held by the contract until the user withdraws.
     */
    function invest() external payable {
        // Validation: Must send some ETH
        require(msg.value > 0, "Investment amount must be greater than 0");

        // Calculate gold grams the investor receives
        uint256 grams = msg.value / goldPricePerGram;
        require(grams > 0, "Investment too small to receive any gold grams");

        // Track new investors
        if (!investments[msg.sender].exists) {
            totalInvestors += 1;
        }

        // Update investor's record
        investments[msg.sender].amountInvested += msg.value;
        investments[msg.sender].goldGrams += grams;
        investments[msg.sender].timestamp = block.timestamp;
        investments[msg.sender].exists = true;

        // Update global stats
        totalInvestedETH += msg.value;
        totalGoldDistributed += grams;

        // Emit event
        emit Invested(msg.sender, msg.value, grams, block.timestamp);
    }

    /**
     * @notice Withdraw the entire investment.
     * @dev Sends back the investor's total invested ETH and resets
     *      their investment record. Uses the checks-effects-interactions
     *      pattern to prevent re-entrancy attacks.
     */
    function withdraw() external {
        // Checks
        Investment storage inv = investments[msg.sender];
        require(inv.exists, "No active investment found");
        require(inv.amountInvested > 0, "No ETH to withdraw");

        // Store amount before resetting (effects before interactions)
        uint256 amountToReturn = inv.amountInvested;
        uint256 gramsToRemove = inv.goldGrams;

        // Effects: Reset investor's record
        inv.amountInvested = 0;
        inv.goldGrams = 0;
        inv.timestamp = 0;
        inv.exists = false;

        // Update global stats
        totalInvestedETH -= amountToReturn;
        totalGoldDistributed -= gramsToRemove;
        totalInvestors -= 1;

        // Interactions: Send ETH back to the investor
        (bool success, ) = payable(msg.sender).call{value: amountToReturn}("");
        require(success, "ETH transfer failed");

        // Emit event
        emit Withdrawn(msg.sender, amountToReturn, block.timestamp);
    }

    // ============================================================
    //  VIEW FUNCTIONS
    // ============================================================

    /**
     * @notice Get investment details for a specific investor.
     * @param investor The wallet address of the investor.
     * @return amountInvested Total ETH invested (in wei).
     * @return goldGrams Total gold grams owned.
     * @return timestamp Timestamp of the last investment.
     */
    function getInvestment(address investor)
        external
        view
        returns (
            uint256 amountInvested,
            uint256 goldGrams,
            uint256 timestamp
        )
    {
        Investment storage inv = investments[investor];
        return (inv.amountInvested, inv.goldGrams, inv.timestamp);
    }

    /**
     * @notice Get the current contract ETH balance.
     * @return The balance of ETH held by the contract (in wei).
     */
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    /**
     * @notice Get platform statistics.
     * @return _totalInvestedETH Total ETH invested across all users.
     * @return _totalGoldDistributed Total gold grams distributed.
     * @return _totalInvestors Number of unique active investors.
     * @return _contractBalance ETH held by the contract.
     */
    function getPlatformStats()
        external
        view
        returns (
            uint256 _totalInvestedETH,
            uint256 _totalGoldDistributed,
            uint256 _totalInvestors,
            uint256 _contractBalance
        )
    {
        return (
            totalInvestedETH,
            totalGoldDistributed,
            totalInvestors,
            address(this).balance
        );
    }

    // ============================================================
    //  OWNER FUNCTIONS
    // ============================================================

    /**
     * @notice Update the mock gold price per gram (owner only).
     * @param newPrice The new gold price in wei.
     */
    function setGoldPrice(uint256 newPrice) external onlyOwner {
        require(newPrice > 0, "Gold price must be greater than 0");
        uint256 oldPrice = goldPricePerGram;
        goldPricePerGram = newPrice;
        emit GoldPriceUpdated(oldPrice, newPrice);
    }

    /**
     * @notice Transfer contract ownership to a new address (owner only).
     * @param newOwner The new owner's address.
     */
    function transferOwnership(address newOwner) external onlyOwner {
        require(newOwner != address(0), "New owner cannot be the zero address");
        owner = newOwner;
    }

    // ============================================================
    //  RECEIVE & FALLBACK
    // ============================================================

    /// @notice Accept plain ETH transfers (treated as investments)
    receive() external payable {
        // If someone sends ETH directly, treat it as an investment
        if (msg.value > 0) {
            uint256 grams = msg.value / goldPricePerGram;
            if (grams > 0) {
                if (!investments[msg.sender].exists) {
                    totalInvestors += 1;
                }
                investments[msg.sender].amountInvested += msg.value;
                investments[msg.sender].goldGrams += grams;
                investments[msg.sender].timestamp = block.timestamp;
                investments[msg.sender].exists = true;
                totalInvestedETH += msg.value;
                totalGoldDistributed += grams;
                emit Invested(msg.sender, msg.value, grams, block.timestamp);
            }
        }
    }

    /// @notice Fallback function
    fallback() external payable {}
}
