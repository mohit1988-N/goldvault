/* ============================================================
   DECENTRALIZED GOLD INVESTMENT — Web3 Application Logic
   Uses ethers.js to interact with a Solidity smart contract
   deployed on the Ethereum Sepolia Testnet.
   ============================================================ */

// =============================================
// 1. SMART CONTRACT CONFIGURATION
// =============================================
// ⚠️ IMPORTANT: Replace these with your actual deployed contract details

const CONTRACT_ADDRESS = "0xYOUR_CONTRACT_ADDRESS_HERE"; // Deployed on Sepolia

const CONTRACT_ABI = [
  // invest() — payable function to invest ETH and receive gold units
  {
    inputs: [],
    name: "invest",
    outputs: [],
    stateMutability: "payable",
    type: "function",
  },
  // withdraw() — withdraw invested funds from the contract
  {
    inputs: [],
    name: "withdraw",
    outputs: [],
    stateMutability: "nonpayable",
    type: "function",
  },
  // getInvestment(address) — returns investment details for a user
  {
    inputs: [{ internalType: "address", name: "investor", type: "address" }],
    name: "getInvestment",
    outputs: [
      { internalType: "uint256", name: "amountInvested", type: "uint256" },
      { internalType: "uint256", name: "goldGrams", type: "uint256" },
      { internalType: "uint256", name: "timestamp", type: "uint256" },
    ],
    stateMutability: "view",
    type: "function",
  },
  // goldPricePerGram() — returns the mock gold price per gram in wei
  {
    inputs: [],
    name: "goldPricePerGram",
    outputs: [{ internalType: "uint256", name: "", type: "uint256" }],
    stateMutability: "view",
    type: "function",
  },
];

// Sepolia chain ID
const SEPOLIA_CHAIN_ID = 11155111;

// Mock gold price (used if contract read fails) — 0.01 ETH per gram
const MOCK_GOLD_PRICE_ETH = 0.01;

// =============================================
// 2. GLOBAL STATE
// =============================================
let provider = null;   // ethers.js provider (MetaMask)
let signer = null;     // ethers.js signer (connected wallet)
let contract = null;   // ethers.js contract instance
let userAddress = null; // connected wallet address
let isConnected = false;

// =============================================
// 3. DOM UTILITY HELPERS
// =============================================

/** Shortcut for document.getElementById */
function $(id) {
  return document.getElementById(id);
}

/** Truncate Ethereum address for display: 0x1234...abcd */
function truncateAddress(addr) {
  if (!addr) return "";
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

/** Format a Unix timestamp to readable date string */
function formatTimestamp(ts) {
  if (!ts || ts === 0) return "N/A";
  const date = new Date(ts * 1000);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Format ETH value to 6 decimal places */
function formatETH(weiValue) {
  try {
    return parseFloat(ethers.formatEther(weiValue)).toFixed(6);
  } catch {
    return "0.000000";
  }
}

// =============================================
// 4. TOAST NOTIFICATION SYSTEM
// =============================================
let toastContainer = null;

function initToastContainer() {
  if (!toastContainer) {
    toastContainer = document.createElement("div");
    toastContainer.className = "toast-container";
    toastContainer.id = "toast-container";
    document.body.appendChild(toastContainer);
  }
}

/**
 * Show a toast notification.
 * @param {string} message - The message to display.
 * @param {"success"|"error"|"info"|"warning"} type - Type of toast.
 * @param {number} duration - Auto-dismiss time in ms (default 4000).
 */
function showToast(message, type = "info", duration = 4000) {
  initToastContainer();

  const icons = {
    success: "✅",
    error: "❌",
    info: "ℹ️",
    warning: "⚠️",
  };

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type]}</span>
    <span class="toast-message">${message}</span>
    <button class="toast-close" onclick="this.parentElement.classList.add('removing'); setTimeout(() => this.parentElement.remove(), 300);">✕</button>
  `;
  toastContainer.appendChild(toast);

  // Auto-dismiss
  setTimeout(() => {
    if (toast.parentElement) {
      toast.classList.add("removing");
      setTimeout(() => toast.remove(), 300);
    }
  }, duration);
}

// =============================================
// 5. NETWORK CHECK
// =============================================

/**
 * Check if user is on Sepolia testnet.
 * Show a warning banner if wrong network.
 * @returns {boolean}
 */
async function checkNetwork() {
  if (!provider) return false;

  try {
    const network = await provider.getNetwork();
    const chainId = Number(network.chainId);
    const warningBanner = $("network-warning");

    if (chainId !== SEPOLIA_CHAIN_ID) {
      if (warningBanner) warningBanner.classList.add("show");
      showToast(
        "Please switch to Sepolia Testnet (Chain ID: 11155111)",
        "warning",
        6000
      );
      return false;
    } else {
      if (warningBanner) warningBanner.classList.remove("show");
      return true;
    }
  } catch (err) {
    console.error("Network check failed:", err);
    return false;
  }
}

/**
 * Prompt the user to switch to Sepolia via MetaMask.
 */
async function switchToSepolia() {
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: "0xaa36a7" }], // 11155111 in hex
    });
    showToast("Switched to Sepolia Testnet!", "success");
    await checkNetwork();
  } catch (err) {
    if (err.code === 4902) {
      // Sepolia not added to MetaMask — add it
      try {
        await window.ethereum.request({
          method: "wallet_addEthereumChain",
          params: [
            {
              chainId: "0xaa36a7",
              chainName: "Sepolia Testnet",
              nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
              rpcUrls: ["https://rpc.sepolia.org"],
              blockExplorerUrls: ["https://sepolia.etherscan.io"],
            },
          ],
        });
      } catch (addErr) {
        showToast("Failed to add Sepolia network", "error");
      }
    } else {
      showToast("Failed to switch network", "error");
    }
  }
}

// =============================================
// 6. WALLET CONNECTION
// =============================================

/**
 * Connect MetaMask wallet using ethers.js v6.
 * Sets up provider, signer, and contract instance.
 */
async function connectWallet() {
  // MetaMask does NOT inject window.ethereum on file:// protocol
  if (window.location.protocol === "file:") {
    showToast(
      "⚠️ MetaMask doesn't work with file:// URLs. Please run a local server (see instructions below).",
      "error",
      8000
    );
    // Show a helpful alert with instructions
    alert(
      "MetaMask cannot connect on file:// URLs.\n\n" +
      "To fix this, serve your site via HTTP:\n\n" +
      "Option 1 — Run in project folder:\n" +
      "  npx live-server\n\n" +
      "Option 2 — Python:\n" +
      "  python -m http.server 8080\n\n" +
      "Then open: http://localhost:8080"
    );
    return;
  }

  // Check if MetaMask is installed
  if (typeof window.ethereum === "undefined") {
    showToast(
      "MetaMask not detected! Please install the MetaMask browser extension.",
      "error",
      6000
    );
    window.open("https://metamask.io/download/", "_blank");
    return;
  }

  try {
    // Request account access from MetaMask
    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts",
    });

    // Create ethers.js provider and signer
    provider = new ethers.BrowserProvider(window.ethereum);
    signer = await provider.getSigner();
    userAddress = accounts[0];
    isConnected = true;

    // Create contract instance
    contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);

    // Update all connect buttons / wallet display
    updateWalletUI();

    // Check network
    await checkNetwork();

    showToast(
      `Wallet connected: ${truncateAddress(userAddress)}`,
      "success"
    );

    console.log("Connected wallet:", userAddress);
  } catch (err) {
    console.error("Wallet connection failed:", err);
    if (err.code === 4001) {
      showToast("Connection request rejected by user.", "warning");
    } else {
      showToast("Failed to connect wallet. Please try again.", "error");
    }
  }
}

/**
 * Disconnect wallet (reset state). MetaMask doesn't have a true
 * disconnect API, so we just clear our app state.
 */
function disconnectWallet() {
  provider = null;
  signer = null;
  contract = null;
  userAddress = null;
  isConnected = false;
  updateWalletUI();
  showToast("Wallet disconnected.", "info");
}

/**
 * Update all wallet-related UI elements across all pages.
 */
function updateWalletUI() {
  // Nav connect button
  const connectBtns = document.querySelectorAll(".btn-connect-wallet");
  connectBtns.forEach((btn) => {
    if (isConnected) {
      btn.classList.add("connected");
      btn.innerHTML = `
        <span class="wallet-icon">🟢</span>
        <span>${truncateAddress(userAddress)}</span>
      `;
      btn.onclick = disconnectWallet;
    } else {
      btn.classList.remove("connected");
      btn.innerHTML = `
        <span class="wallet-icon">🔗</span>
        <span>Connect Wallet</span>
      `;
      btn.onclick = connectWallet;
    }
  });

  // Hero connect button (if exists)
  const heroBtn = $("hero-connect-btn");
  if (heroBtn) {
    if (isConnected) {
      heroBtn.textContent = `Connected: ${truncateAddress(userAddress)}`;
      heroBtn.classList.add("btn-secondary");
      heroBtn.classList.remove("btn-primary");
    } else {
      heroBtn.textContent = "Connect MetaMask";
      heroBtn.classList.remove("btn-secondary");
      heroBtn.classList.add("btn-primary");
    }
  }

  // Dashboard wallet address display
  const walletDisplay = $("dashboard-wallet");
  if (walletDisplay) {
    walletDisplay.textContent = isConnected ? userAddress : "Not connected";
  }

  // Not-connected overlays
  const ncOverlays = document.querySelectorAll(".not-connected-overlay");
  ncOverlays.forEach((overlay) => {
    overlay.style.display = isConnected ? "none" : "flex";
  });
}

// =============================================
// 7. INVEST FUNCTION
// =============================================

/**
 * Invest ETH by calling the smart contract's invest() function.
 * Sends the specified amount of ETH to the contract.
 */
async function investInGold() {
  // Validate connection
  if (!isConnected) {
    showToast("Please connect your wallet first.", "warning");
    return;
  }

  // Check network
  const onSepolia = await checkNetwork();
  if (!onSepolia) return;

  // Get ETH amount from input
  const inputField = $("invest-amount");
  const ethAmount = inputField ? inputField.value.trim() : "";

  // Validate amount
  if (!ethAmount || isNaN(ethAmount) || parseFloat(ethAmount) <= 0) {
    showToast("Please enter a valid ETH amount greater than 0.", "error");
    return;
  }

  const txStatusEl = $("tx-status");
  const investBtn = $("invest-btn");

  try {
    // Show pending status
    if (txStatusEl) {
      txStatusEl.className = "tx-status pending";
      txStatusEl.innerHTML = `
        <div class="tx-spinner"></div>
        <span>Transaction pending… Please confirm in MetaMask.</span>
      `;
      txStatusEl.style.display = "flex";
    }

    // Disable button
    if (investBtn) {
      investBtn.disabled = true;
      investBtn.innerHTML = '<div class="spinner"></div> Processing...';
    }

    // Convert ETH to Wei
    const weiValue = ethers.parseEther(ethAmount);

    // Call the invest() function with ETH value
    const tx = await contract.invest({ value: weiValue });

    // Update status — waiting for confirmation
    if (txStatusEl) {
      txStatusEl.innerHTML = `
        <div class="tx-spinner"></div>
        <span>Waiting for confirmation… TX: ${truncateAddress(tx.hash)}</span>
      `;
    }

    // Wait for transaction to be mined
    const receipt = await tx.wait();

    // Success!
    if (txStatusEl) {
      txStatusEl.className = "tx-status success";
      txStatusEl.innerHTML = `
        <span>✅</span>
        <span>Investment successful! TX: <a href="https://sepolia.etherscan.io/tx/${receipt.hash}" target="_blank" style="color: inherit; text-decoration: underline;">${truncateAddress(receipt.hash)}</a></span>
      `;
    }

    showToast(`Successfully invested ${ethAmount} ETH! 🎉`, "success");

    // 🎊 Launch confetti celebration!
    if (typeof launchConfetti === "function") launchConfetti();

    // Clear input
    if (inputField) inputField.value = "";
    updateConversion();
  } catch (err) {
    console.error("Investment failed:", err);

    if (txStatusEl) {
      txStatusEl.className = "tx-status error";
      txStatusEl.innerHTML = `
        <span>❌</span>
        <span>${err.code === "ACTION_REJECTED" ? "Transaction was rejected by user." : "Transaction failed. Please try again."}</span>
      `;
    }

    if (err.code === "ACTION_REJECTED") {
      showToast("Transaction rejected by user.", "warning");
    } else {
      showToast("Investment failed. Please try again.", "error");
    }
  } finally {
    // Re-enable button
    if (investBtn) {
      investBtn.disabled = false;
      investBtn.innerHTML = '💰 Invest in Gold';
    }
  }
}

// =============================================
// 8. WITHDRAW FUNCTION
// =============================================

/**
 * Withdraw investment by calling the contract's withdraw() function.
 */
async function withdrawInvestment() {
  if (!isConnected) {
    showToast("Please connect your wallet first.", "warning");
    return;
  }

  const onSepolia = await checkNetwork();
  if (!onSepolia) return;

  const withdrawBtn = $("withdraw-btn");

  try {
    if (withdrawBtn) {
      withdrawBtn.disabled = true;
      withdrawBtn.innerHTML = '<div class="spinner"></div> Processing...';
    }

    showToast("Please confirm the withdrawal in MetaMask...", "info");

    // Call withdraw()
    const tx = await contract.withdraw();

    showToast("Withdrawal pending… Waiting for confirmation.", "info");

    // Wait for confirmation
    const receipt = await tx.wait();

    showToast(
      `Withdrawal successful! TX: ${truncateAddress(receipt.hash)} 🎉`,
      "success",
      6000
    );

    // Refresh dashboard data
    if (typeof loadDashboardData === "function") {
      await loadDashboardData();
    }
  } catch (err) {
    console.error("Withdrawal failed:", err);

    if (err.code === "ACTION_REJECTED") {
      showToast("Withdrawal rejected by user.", "warning");
    } else {
      showToast("Withdrawal failed. You may not have an active investment.", "error");
    }
  } finally {
    if (withdrawBtn) {
      withdrawBtn.disabled = false;
      withdrawBtn.innerHTML = '🏦 Withdraw Investment';
    }
  }
}

// =============================================
// 9. DASHBOARD DATA FETCHING
// =============================================

/**
 * Load investment data from the smart contract and update the dashboard.
 */
async function loadDashboardData() {
  if (!isConnected || !contract) {
    console.log("Not connected — cannot load dashboard data.");
    return;
  }

  try {
    // Call the getInvestment() view function
    const result = await contract.getInvestment(userAddress);

    const amountInvested = result[0]; // uint256 in wei
    const goldGrams = result[1];      // uint256
    const timestamp = result[2];      // uint256 (unix)

    // Update stat cards
    const investedEl = $("stat-invested");
    const goldEl = $("stat-gold");
    const timestampEl = $("stat-timestamp");
    const walletEl = $("stat-wallet");

    if (investedEl) investedEl.textContent = formatETH(amountInvested) + " ETH";
    if (goldEl) goldEl.textContent = goldGrams.toString() + " g";
    if (timestampEl) timestampEl.textContent = formatTimestamp(Number(timestamp));
    if (walletEl) walletEl.textContent = truncateAddress(userAddress);

    // Update detail rows
    const detailInvested = $("detail-invested");
    const detailGold = $("detail-gold");
    const detailTime = $("detail-timestamp");
    const detailWallet = $("detail-wallet");
    const detailNetwork = $("detail-network");

    if (detailInvested) detailInvested.textContent = formatETH(amountInvested) + " ETH";
    if (detailGold) detailGold.textContent = goldGrams.toString() + " grams";
    if (detailTime) detailTime.textContent = formatTimestamp(Number(timestamp));
    if (detailWallet) detailWallet.textContent = truncateAddress(userAddress);
    if (detailNetwork) detailNetwork.textContent = "Sepolia Testnet";

  } catch (err) {
    console.error("Failed to fetch dashboard data:", err);
    showToast("Could not load investment data from contract.", "error");
  }
}

// =============================================
// 10. CONVERSION HELPER (Invest Page)
// =============================================

/**
 * Update the gold conversion display based on the ETH input.
 */
function updateConversion() {
  const input = $("invest-amount");
  const conversionEl = $("conversion-value");
  if (!input || !conversionEl) return;

  const ethVal = parseFloat(input.value) || 0;
  const goldGrams = (ethVal / MOCK_GOLD_PRICE_ETH).toFixed(4);
  conversionEl.textContent = `${goldGrams} grams`;
}

// =============================================
// 11. MOBILE NAVIGATION TOGGLE
// =============================================

function toggleMobileNav() {
  const navLinks = document.querySelector(".nav-links");
  if (navLinks) {
    navLinks.classList.toggle("open");
  }
}

// Close mobile nav when a link is clicked
function closeMobileNav() {
  const navLinks = document.querySelector(".nav-links");
  if (navLinks) navLinks.classList.remove("open");
}

// =============================================
// 12. MetaMask EVENT LISTENERS
// =============================================

function setupMetaMaskListeners() {
  if (typeof window.ethereum === "undefined") return;

  // Account changed
  window.ethereum.on("accountsChanged", async (accounts) => {
    if (accounts.length === 0) {
      // User disconnected from MetaMask
      disconnectWallet();
    } else {
      userAddress = accounts[0];
      signer = await provider.getSigner();
      contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      updateWalletUI();
      showToast(`Account changed: ${truncateAddress(userAddress)}`, "info");

      // Refresh dashboard if on dashboard page
      if ($("stat-invested")) {
        await loadDashboardData();
      }
    }
  });

  // Network / chain changed
  window.ethereum.on("chainChanged", () => {
    // Reload page to reset state
    window.location.reload();
  });
}

// =============================================
// 13. PAGE INITIALIZATION
// =============================================

document.addEventListener("DOMContentLoaded", () => {
  // Setup MetaMask listeners
  setupMetaMaskListeners();

  // Mobile nav toggle
  const navToggle = document.querySelector(".nav-toggle");
  if (navToggle) {
    navToggle.addEventListener("click", toggleMobileNav);
  }

  // Close mobile nav on link click
  document.querySelectorAll(".nav-links a").forEach((link) => {
    link.addEventListener("click", closeMobileNav);
  });

  // Invest page — live conversion update
  const investInput = $("invest-amount");
  if (investInput) {
    investInput.addEventListener("input", updateConversion);
  }

  // Invest button
  const investBtn = $("invest-btn");
  if (investBtn) {
    investBtn.addEventListener("click", investInGold);
  }

  // Withdraw button
  const withdrawBtn = $("withdraw-btn");
  if (withdrawBtn) {
    withdrawBtn.addEventListener("click", withdrawInvestment);
  }

  // Hero connect button
  const heroConnectBtn = $("hero-connect-btn");
  if (heroConnectBtn) {
    heroConnectBtn.addEventListener("click", connectWallet);
  }

  // All connect wallet buttons
  document.querySelectorAll(".btn-connect-wallet").forEach((btn) => {
    btn.addEventListener("click", connectWallet);
  });

  // Switch network button
  const switchNetworkBtn = $("switch-network-btn");
  if (switchNetworkBtn) {
    switchNetworkBtn.addEventListener("click", switchToSepolia);
  }

  // If already connected (e.g., page reload), try to re-connect silently
  autoReconnect();

  // Set active nav link
  setActiveNavLink();
});

/**
 * Attempt to auto-reconnect if the user has previously connected.
 */
async function autoReconnect() {
  // Skip auto-reconnect on file:// protocol (MetaMask won't be available)
  if (window.location.protocol === "file:") return;
  if (typeof window.ethereum === "undefined") return;

  try {
    const accounts = await window.ethereum.request({
      method: "eth_accounts",
    });

    if (accounts.length > 0) {
      provider = new ethers.BrowserProvider(window.ethereum);
      signer = await provider.getSigner();
      userAddress = accounts[0];
      isConnected = true;
      contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, signer);
      updateWalletUI();
      await checkNetwork();

      // If on dashboard page, load data
      if ($("stat-invested")) {
        await loadDashboardData();
      }
    }
  } catch (err) {
    console.error("Auto-reconnect failed:", err);
  }
}

/**
 * Set the active nav link based on the current page URL.
 */
function setActiveNavLink() {
  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".nav-links a").forEach((link) => {
    const href = link.getAttribute("href");
    if (href === currentPage || (currentPage === "" && href === "index.html")) {
      link.classList.add("active");
    } else {
      link.classList.remove("active");
    }
  });
}

// =============================================
// 14. CONFIRM WITHDRAW MODAL
// =============================================

function showWithdrawModal() {
  const modal = $("withdraw-modal");
  if (modal) modal.classList.add("show");
}

function hideWithdrawModal() {
  const modal = $("withdraw-modal");
  if (modal) modal.classList.remove("show");
}

function confirmWithdraw() {
  hideWithdrawModal();
  withdrawInvestment();
}
