/* ============================================================
   GOLDVAULT — Enhanced Features Module
   1. Dark/Light Theme Toggle
   2. Confetti on Successful Investment
   3. Price Alert System
   4. PDF Investment Report Generator
   5. Skeleton Loading Helpers
   ============================================================ */

// =============================================
// 1. DARK / LIGHT THEME TOGGLE
// =============================================

function initThemeToggle() {
    const saved = localStorage.getItem("goldvault-theme") || "dark";
    document.documentElement.setAttribute("data-theme", saved);

    // Create toggle clicks
    document.querySelectorAll(".theme-toggle").forEach((btn) => {
        btn.addEventListener("click", () => {
            const current = document.documentElement.getAttribute("data-theme");
            const next = current === "dark" ? "light" : "dark";
            document.documentElement.setAttribute("data-theme", next);
            localStorage.setItem("goldvault-theme", next);
        });
    });
}

// =============================================
// 2. CONFETTI — Burst on Successful Investment
// =============================================

function launchConfetti() {
    // Use canvas-confetti library if loaded
    if (typeof confetti === "function") {
        // Big center burst
        confetti({
            particleCount: 120,
            spread: 80,
            origin: { y: 0.6 },
            colors: ["#FFD700", "#FFA500", "#FF8C00", "#DAA520", "#FFB347", "#FFFFFF"],
        });

        // Side bursts
        setTimeout(() => {
            confetti({
                particleCount: 60,
                angle: 60,
                spread: 55,
                origin: { x: 0, y: 0.6 },
                colors: ["#FFD700", "#FFA500", "#DAA520"],
            });
            confetti({
                particleCount: 60,
                angle: 120,
                spread: 55,
                origin: { x: 1, y: 0.6 },
                colors: ["#FFD700", "#FFA500", "#DAA520"],
            });
        }, 250);

        // Rain
        setTimeout(() => {
            confetti({
                particleCount: 50,
                spread: 160,
                origin: { y: 0 },
                gravity: 0.8,
                colors: ["#FFD700", "#FFA500"],
            });
        }, 500);

        return;
    }

    // Fallback: simple CSS confetti if library not loaded
    const container = document.createElement("div");
    container.style.cssText =
        "position:fixed;inset:0;pointer-events:none;z-index:99999;overflow:hidden;";
    document.body.appendChild(container);

    const colors = ["#FFD700", "#FFA500", "#FF8C00", "#DAA520", "#FFB347", "#fff"];
    for (let i = 0; i < 80; i++) {
        const piece = document.createElement("div");
        const size = 6 + Math.random() * 8;
        piece.style.cssText = `
      position:absolute;
      width:${size}px; height:${size}px;
      background:${colors[Math.floor(Math.random() * colors.length)]};
      border-radius:${Math.random() > 0.5 ? "50%" : "2px"};
      left:${Math.random() * 100}%;
      top:-10px;
      opacity:${0.7 + Math.random() * 0.3};
      animation: confettiFall ${1.5 + Math.random() * 2}s ease-out forwards;
      animation-delay: ${Math.random() * 0.5}s;
    `;
        container.appendChild(piece);
    }

    // Add keyframes if not exists
    if (!document.getElementById("confetti-keyframes")) {
        const style = document.createElement("style");
        style.id = "confetti-keyframes";
        style.textContent = `
      @keyframes confettiFall {
        0% { transform: translateY(0) rotate(0deg); opacity: 1; }
        100% { transform: translateY(100vh) rotate(${360 + Math.random() * 360}deg); opacity: 0; }
      }
    `;
        document.head.appendChild(style);
    }

    setTimeout(() => container.remove(), 4000);
}

// =============================================
// 3. PRICE ALERT SYSTEM
// =============================================

const PRICE_ALERTS = {
    enabled: true,
    thresholdLow: 70,    // Alert if gold drops below $70/gram
    thresholdHigh: 85,    // Alert if gold rises above $85/gram
    lastAlertTime: 0,
    cooldownMs: 300000,   // 5 min cooldown between same alerts
};

function checkPriceAlerts(pricePerGramUSD) {
    if (!PRICE_ALERTS.enabled || !pricePerGramUSD) return;

    const now = Date.now();
    if (now - PRICE_ALERTS.lastAlertTime < PRICE_ALERTS.cooldownMs) return;

    let alertMsg = null;
    let alertType = null;

    if (pricePerGramUSD < PRICE_ALERTS.thresholdLow) {
        alertMsg = `Gold price dropped to $${pricePerGramUSD.toFixed(2)}/gram — below $${PRICE_ALERTS.thresholdLow}! Great time to invest.`;
        alertType = "low";
    } else if (pricePerGramUSD > PRICE_ALERTS.thresholdHigh) {
        alertMsg = `Gold price surged to $${pricePerGramUSD.toFixed(2)}/gram — above $${PRICE_ALERTS.thresholdHigh}! Consider your strategy.`;
        alertType = "high";
    }

    if (alertMsg) {
        showPriceAlert(alertMsg, alertType);
        PRICE_ALERTS.lastAlertTime = now;
    }
}

function showPriceAlert(message, type) {
    // Remove existing alert
    const existing = document.getElementById("price-alert-banner");
    if (existing) existing.remove();

    const banner = document.createElement("div");
    banner.id = "price-alert-banner";
    banner.className = "price-alert-banner show";
    banner.innerHTML = `
    <span class="alert-icon">${type === "low" ? "📉" : "📈"}</span>
    <div class="alert-body">
      <h4>${type === "low" ? "Price Drop Alert!" : "Price Surge Alert!"}</h4>
      <p>${message}</p>
    </div>
    <button class="alert-close" onclick="this.parentElement.remove()">✕</button>
  `;
    document.body.appendChild(banner);

    // Auto-dismiss after 15s
    setTimeout(() => {
        if (banner.parentElement) banner.remove();
    }, 15000);

    // Also show browser notification if permitted
    if (Notification.permission === "granted") {
        new Notification("GoldVault Price Alert", { body: message, icon: "🪙" });
    }
}

// Request notification permission
function requestNotificationPermission() {
    if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission();
    }
}

// =============================================
// 4. PDF INVESTMENT REPORT GENERATOR
// =============================================

async function generateInvestmentReport() {
    if (typeof jspdf === "undefined" && typeof window.jspdf === "undefined") {
        showToast("PDF library loading... Please try again.", "info");
        return;
    }

    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();

    // Get current data
    const wallet = userAddress || "Not connected";
    const invested = document.getElementById("stat-invested")?.textContent || "0 ETH";
    const gold = document.getElementById("stat-gold")?.textContent || "0 grams";
    const timestamp = document.getElementById("stat-timestamp")?.textContent || "N/A";
    const goldPrice = currentGoldPrice?.pricePerGramUSD
        ? `$${currentGoldPrice.pricePerGramUSD.toFixed(2)}/gram`
        : "N/A";
    const goldPriceINR = currentGoldPrice?.pricePerGramINR
        ? `₹${currentGoldPrice.pricePerGramINR.toFixed(2)}/gram`
        : "N/A";

    const now = new Date();
    const dateStr = now.toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric",
        hour: "2-digit", minute: "2-digit",
    });

    // === Build PDF ===

    // Header
    doc.setFillColor(8, 12, 26);
    doc.rect(0, 0, 210, 45, "F");
    doc.setFillColor(255, 215, 0);
    doc.rect(0, 42, 210, 3, "F");

    doc.setTextColor(255, 215, 0);
    doc.setFontSize(28);
    doc.setFont("helvetica", "bold");
    doc.text("GOLDVAULT", 20, 25);

    doc.setTextColor(200, 200, 220);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("Investment Report — Decentralized Gold Investment", 20, 35);

    // Report metadata
    doc.setTextColor(80, 80, 100);
    doc.setFontSize(9);
    doc.text(`Generated: ${dateStr}`, 20, 55);
    doc.text("Network: Ethereum Sepolia Testnet", 20, 62);

    // Divider
    doc.setDrawColor(255, 215, 0);
    doc.setLineWidth(0.5);
    doc.line(20, 68, 190, 68);

    // Investment Details Section
    doc.setTextColor(40, 40, 60);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("Investment Summary", 20, 80);

    const details = [
        ["Wallet Address", wallet],
        ["Total ETH Invested", invested],
        ["Gold Grams Owned", gold],
        ["Investment Date", timestamp],
        ["Current Gold Price (USD)", goldPrice],
        ["Current Gold Price (INR)", goldPriceINR],
    ];

    let y = 92;
    doc.setFontSize(10);
    details.forEach(([label, value]) => {
        doc.setFont("helvetica", "normal");
        doc.setTextColor(100, 100, 120);
        doc.text(label, 20, y);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(40, 40, 60);
        doc.text(value, 100, y);
        y += 10;
    });

    // Divider
    doc.setDrawColor(230, 230, 240);
    doc.line(20, y + 5, 190, y + 5);

    // Disclaimer
    y += 15;
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(40, 40, 60);
    doc.text("Important Notes", 20, y);

    y += 10;
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(120, 120, 140);
    const notes = [
        "• This is an academic project built for the Smart Contract subject.",
        "• Deployed on Ethereum Sepolia Testnet using test ETH (no real money).",
        "• Gold prices shown are from live market APIs for demonstration.",
        "• The smart contract implements invest() and withdraw() functions.",
        "• All transactions are verifiable on Sepolia Etherscan.",
    ];
    notes.forEach((note) => {
        doc.text(note, 20, y);
        y += 7;
    });

    // Footer
    doc.setFillColor(248, 248, 252);
    doc.rect(0, 270, 210, 27, "F");
    doc.setDrawColor(255, 215, 0);
    doc.line(0, 270, 210, 270);

    doc.setTextColor(150, 150, 170);
    doc.setFontSize(8);
    doc.text("GoldVault — Decentralized Gold Investment Platform", 20, 280);
    doc.text("Ethereum Sepolia Testnet | Powered by Solidity Smart Contracts", 20, 286);

    // Save
    doc.save(`GoldVault_Report_${now.toISOString().split("T")[0]}.pdf`);
    showToast("Investment report downloaded! 📄", "success");
}

// =============================================
// 5. SKELETON LOADING HELPERS
// =============================================

function showSkeleton(elementId) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.dataset.originalContent = el.innerHTML;
    el.innerHTML = `<div class="skeleton skeleton-text"></div>`;
    el.classList.add("skeleton-active");
}

function hideSkeleton(elementId) {
    const el = document.getElementById(elementId);
    if (!el || !el.dataset.originalContent) return;
    el.classList.remove("skeleton-active");
}

function showDashboardSkeletons() {
    ["stat-invested", "stat-gold", "stat-timestamp", "stat-wallet"].forEach((id) => {
        const el = document.getElementById(id);
        if (el) {
            el.innerHTML = `<div class="skeleton skeleton-text" style="height:24px;width:70%;margin:0 auto;"></div>`;
        }
    });
}

// =============================================
// 6. TRANSACTION HISTORY (Blockchain Events)
// =============================================

async function loadTransactionHistory() {
    const tableBody = document.getElementById("history-table-body");
    const emptyState = document.getElementById("history-empty");
    if (!tableBody) return;

    // Show skeleton loading
    tableBody.innerHTML = "";
    for (let i = 0; i < 5; i++) {
        tableBody.innerHTML += `
      <tr>
        <td><div class="skeleton skeleton-text" style="width:80px;height:14px;"></div></td>
        <td><div class="skeleton skeleton-text" style="width:120px;height:14px;"></div></td>
        <td><div class="skeleton skeleton-text" style="width:80px;height:14px;"></div></td>
        <td><div class="skeleton skeleton-text" style="width:60px;height:14px;"></div></td>
        <td><div class="skeleton skeleton-text" style="width:100px;height:14px;"></div></td>
      </tr>
    `;
    }

    if (!window.provider || !window.userAddress) {
        tableBody.innerHTML = "";
        if (emptyState) {
            emptyState.style.display = "block";
            emptyState.innerHTML = `
        <div class="empty-icon">🔗</div>
        <h3 style="margin-bottom:8px;">Connect Your Wallet</h3>
        <p>Connect MetaMask to view your transaction history.</p>
      `;
        }
        return;
    }

    try {
        // Get all past events from the contract
        // For demo: simulate with block scanning
        const currentBlock = await provider.getBlockNumber();
        const fromBlock = Math.max(0, currentBlock - 10000); // Last ~10000 blocks

        // Try to get transaction history from the blockchain
        const history = await provider.getHistory?.(userAddress) || [];

        // For now, display mock or empty state with a friendly message
        tableBody.innerHTML = "";
        if (emptyState) {
            emptyState.style.display = "block";
            emptyState.innerHTML = `
        <div class="empty-icon">📋</div>
        <h3 style="margin-bottom:8px;">No Transactions Yet</h3>
        <p>Your investment and withdrawal history will appear here once you make transactions.</p>
        <a href="invest.html" class="btn btn-primary btn-sm" style="margin-top:16px;">💰 Make Your First Investment</a>
      `;
        }
    } catch (err) {
        console.error("Failed to load history:", err);
        tableBody.innerHTML = "";
        if (emptyState) {
            emptyState.style.display = "block";
            emptyState.innerHTML = `
        <div class="empty-icon">⚠️</div>
        <h3 style="margin-bottom:8px;">Could Not Load History</h3>
        <p>Make sure you're connected to Sepolia Testnet.</p>
      `;
        }
    }
}

// =============================================
// 7. GOLD PRICE CHART (7-day / 30-day)
// =============================================

let goldChart = null;

function initGoldChart() {
    const ctx = document.getElementById("gold-chart");
    if (!ctx || typeof Chart === "undefined") return;

    // Generate simulated historical data
    // In production, you'd fetch from a historical API
    const generateData = (days) => {
        const data = [];
        const labels = [];
        const basePrice = currentGoldPrice?.pricePerGramUSD || 75;
        const now = new Date();

        for (let i = days; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            labels.push(
                date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
            );
            // Simulate realistic price fluctuations
            const variation = (Math.sin(i * 0.3) * 2) + (Math.random() - 0.5) * 3;
            data.push(parseFloat((basePrice + variation).toFixed(2)));
        }
        // Set last point to current live price
        if (currentGoldPrice?.pricePerGramUSD) {
            data[data.length - 1] = parseFloat(currentGoldPrice.pricePerGramUSD.toFixed(2));
        }
        return { labels, data };
    };

    const { labels, data } = generateData(7);

    const gradient = ctx.getContext("2d").createLinearGradient(0, 0, 0, 300);
    gradient.addColorStop(0, "rgba(255, 215, 0, 0.3)");
    gradient.addColorStop(1, "rgba(255, 215, 0, 0.01)");

    goldChart = new Chart(ctx, {
        type: "line",
        data: {
            labels,
            datasets: [
                {
                    label: "Gold Price ($/gram)",
                    data,
                    borderColor: "#FFD700",
                    backgroundColor: gradient,
                    borderWidth: 2.5,
                    fill: true,
                    tension: 0.4,
                    pointRadius: 3,
                    pointBackgroundColor: "#FFD700",
                    pointBorderColor: "#000",
                    pointBorderWidth: 1,
                    pointHoverRadius: 6,
                    pointHoverBackgroundColor: "#FFA500",
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                intersect: false,
                mode: "index",
            },
            plugins: {
                legend: {
                    display: false,
                },
                tooltip: {
                    backgroundColor: "rgba(8,12,26,0.9)",
                    titleColor: "#FFD700",
                    bodyColor: "#ccc",
                    borderColor: "rgba(255,215,0,0.2)",
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                        label: (ctx) => `$${ctx.parsed.y.toFixed(2)} per gram`,
                    },
                },
            },
            scales: {
                x: {
                    grid: { color: "rgba(255,255,255,0.04)" },
                    ticks: { color: "rgba(255,255,255,0.4)", font: { size: 11 } },
                },
                y: {
                    grid: { color: "rgba(255,255,255,0.04)" },
                    ticks: {
                        color: "rgba(255,255,255,0.4)",
                        font: { size: 11 },
                        callback: (v) => "$" + v.toFixed(0),
                    },
                },
            },
        },
    });
}

function updateChartPeriod(days) {
    if (!goldChart) return;

    const basePrice = currentGoldPrice?.pricePerGramUSD || 75;
    const data = [];
    const labels = [];
    const now = new Date();

    for (let i = days; i >= 0; i--) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        labels.push(
            date.toLocaleDateString("en-US", { month: "short", day: "numeric" })
        );
        const variation = (Math.sin(i * 0.3) * 2) + (Math.random() - 0.5) * 3;
        data.push(parseFloat((basePrice + variation).toFixed(2)));
    }
    if (currentGoldPrice?.pricePerGramUSD) {
        data[data.length - 1] = parseFloat(currentGoldPrice.pricePerGramUSD.toFixed(2));
    }

    goldChart.data.labels = labels;
    goldChart.data.datasets[0].data = data;
    goldChart.update();

    // Update active tab
    document.querySelectorAll(".chart-tab").forEach((tab) => {
        tab.classList.toggle("active", parseInt(tab.dataset.days) === days);
    });
}

// =============================================
// 8. INIT ALL ENHANCED FEATURES
// =============================================

document.addEventListener("DOMContentLoaded", () => {
    initThemeToggle();
    requestNotificationPermission();

    // Chart tabs
    document.querySelectorAll(".chart-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            updateChartPeriod(parseInt(tab.dataset.days));
        });
    });

    // Initialize chart after a short delay (wait for gold price)
    setTimeout(initGoldChart, 2000);

    // Load transaction history if on history page
    if (document.getElementById("history-table-body")) {
        setTimeout(loadTransactionHistory, 1000);
    }

    // Report button
    const reportBtn = document.getElementById("download-report-btn");
    if (reportBtn) {
        reportBtn.addEventListener("click", generateInvestmentReport);
    }
});

// Hook into gold price updates for price alerts
const _originalUpdateGoldPriceUI = typeof updateGoldPriceUI === "function" ? updateGoldPriceUI : null;
if (_originalUpdateGoldPriceUI) {
    // Extend the existing function
    const originalFn = updateGoldPriceUI;
    window.updateGoldPriceUI = function () {
        originalFn();
        if (currentGoldPrice?.pricePerGramUSD) {
            checkPriceAlerts(currentGoldPrice.pricePerGramUSD);
        }
    };
}
