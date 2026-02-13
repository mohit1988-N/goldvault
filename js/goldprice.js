/* ============================================================
   GOLDVAULT — Real-Time Gold Price Module
   Fetches live gold spot price, auto-refreshes every 60 seconds.
   Multiple API sources with automatic fallback.
   ============================================================ */

// =============================================
// CONFIGURATION
// =============================================
const GOLD_PRICE_CONFIG = {
    refreshInterval: 60000,      // 60 seconds
    gramsPerTroyOz: 31.1035,     // 1 troy oz = 31.1035 grams
    currency: "USD",
    fallbackPricePerOz: 2350.00, // Last-known fallback price
};

// =============================================
// STATE
// =============================================
let currentGoldPrice = {
    pricePerOzUSD: null,
    pricePerGramUSD: null,
    pricePerGramINR: null,
    usdToINR: 83.50,            // Approximate, updated if available
    lastUpdated: null,
    source: null,
    isLive: false,
};

let priceRefreshTimer = null;

// =============================================
// API SOURCES (tried in order, with fallback)
// =============================================

/**
 * Source 1: metals.live — completely free, no API key
 * Returns: [{ gold: pricePerOz }]
 */
async function fetchFromMetalsLive() {
    const res = await fetch("https://api.metals.live/v1/spot/gold");
    if (!res.ok) throw new Error(`metals.live HTTP ${res.status}`);
    const data = await res.json();
    // Response format: array with price objects
    if (Array.isArray(data) && data.length > 0) {
        const price = data[0].gold || data[0].price;
        if (price && price > 0) return { pricePerOz: price, source: "metals.live" };
    }
    throw new Error("Invalid metals.live response");
}

/**
 * Source 2: GoldPrice.org public data endpoint
 * Returns: { items: [{ xauPrice: pricePerOz, ... }] }
 */
async function fetchFromGoldPriceOrg() {
    const res = await fetch("https://data-asg.goldprice.org/dbXRates/USD");
    if (!res.ok) throw new Error(`goldprice.org HTTP ${res.status}`);
    const data = await res.json();
    if (data && data.items && data.items[0]) {
        const price = data.items[0].xauPrice;
        if (price && price > 0) return { pricePerOz: price, source: "goldprice.org" };
    }
    throw new Error("Invalid goldprice.org response");
}

/**
 * Source 3: Exchange rate API for USD→INR conversion
 */
async function fetchUSDtoINR() {
    try {
        const res = await fetch("https://api.exchangerate-api.com/v4/latest/USD");
        if (!res.ok) return;
        const data = await res.json();
        if (data && data.rates && data.rates.INR) {
            currentGoldPrice.usdToINR = data.rates.INR;
        }
    } catch {
        // Silently fail — use default
    }
}

// =============================================
// MAIN FETCH FUNCTION (with fallback chain)
// =============================================

async function fetchGoldPrice() {
    const sources = [fetchFromMetalsLive, fetchFromGoldPriceOrg];

    for (const fetchFn of sources) {
        try {
            const result = await fetchFn();
            if (result && result.pricePerOz > 0) {
                const pricePerGramUSD = result.pricePerOz / GOLD_PRICE_CONFIG.gramsPerTroyOz;

                currentGoldPrice.pricePerOzUSD = result.pricePerOz;
                currentGoldPrice.pricePerGramUSD = pricePerGramUSD;
                currentGoldPrice.pricePerGramINR = pricePerGramUSD * currentGoldPrice.usdToINR;
                currentGoldPrice.lastUpdated = new Date();
                currentGoldPrice.source = result.source;
                currentGoldPrice.isLive = true;

                console.log(
                    `[GoldPrice] Live: $${result.pricePerOz.toFixed(2)}/oz | ` +
                    `$${pricePerGramUSD.toFixed(2)}/g | ` +
                    `₹${currentGoldPrice.pricePerGramINR.toFixed(2)}/g | ` +
                    `Source: ${result.source}`
                );

                updateGoldPriceUI();
                return;
            }
        } catch (err) {
            console.warn(`[GoldPrice] ${fetchFn.name} failed:`, err.message);
        }
    }

    // All sources failed → use fallback
    console.warn("[GoldPrice] All live sources failed. Using fallback price.");
    const fallbackPerGram = GOLD_PRICE_CONFIG.fallbackPricePerOz / GOLD_PRICE_CONFIG.gramsPerTroyOz;
    currentGoldPrice.pricePerOzUSD = GOLD_PRICE_CONFIG.fallbackPricePerOz;
    currentGoldPrice.pricePerGramUSD = fallbackPerGram;
    currentGoldPrice.pricePerGramINR = fallbackPerGram * currentGoldPrice.usdToINR;
    currentGoldPrice.lastUpdated = new Date();
    currentGoldPrice.source = "fallback";
    currentGoldPrice.isLive = false;

    updateGoldPriceUI();
}

// =============================================
// UI UPDATE — Updates all gold price elements on page
// =============================================

function updateGoldPriceUI() {
    const p = currentGoldPrice;

    // --- GOLD PRICE TICKER BAR (all pages) ---
    const tickerPrice = document.getElementById("ticker-price-usd");
    const tickerPriceINR = document.getElementById("ticker-price-inr");
    const tickerPerGram = document.getElementById("ticker-per-gram");
    const tickerTime = document.getElementById("ticker-time");
    const tickerStatus = document.getElementById("ticker-status");

    if (tickerPrice) tickerPrice.textContent = `$${p.pricePerOzUSD ? p.pricePerOzUSD.toFixed(2) : "--"}`;
    if (tickerPriceINR) tickerPriceINR.textContent = `₹${p.pricePerGramINR ? p.pricePerGramINR.toFixed(2) : "--"}`;
    if (tickerPerGram) tickerPerGram.textContent = `$${p.pricePerGramUSD ? p.pricePerGramUSD.toFixed(2) : "--"}`;
    if (tickerTime) {
        tickerTime.textContent = p.lastUpdated
            ? p.lastUpdated.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" })
            : "--:--:--";
    }
    if (tickerStatus) {
        tickerStatus.textContent = p.isLive ? "● LIVE" : "● OFFLINE";
        tickerStatus.className = "ticker-status " + (p.isLive ? "live" : "offline");
    }

    // --- INVEST PAGE: Gold Price Card ---
    const priceCardValue = document.getElementById("live-gold-price");
    const priceCardUnit = document.getElementById("live-gold-unit");
    const priceCardNote = document.getElementById("live-gold-note");

    if (priceCardValue) {
        priceCardValue.textContent = p.pricePerGramUSD
            ? `$${p.pricePerGramUSD.toFixed(2)}`
            : "$--";
    }
    if (priceCardUnit) {
        priceCardUnit.textContent = "per gram (USD)";
    }
    if (priceCardNote) {
        priceCardNote.textContent = p.isLive
            ? `Live price from ${p.source} • Updated ${p.lastUpdated ? p.lastUpdated.toLocaleTimeString() : ""}`
            : "Using cached price • Live API unavailable";
    }

    // --- INVEST PAGE: Gold Price in INR ---
    const priceINR = document.getElementById("live-gold-price-inr");
    if (priceINR) {
        priceINR.textContent = p.pricePerGramINR
            ? `₹${p.pricePerGramINR.toFixed(2)} / gram`
            : "";
    }

    // --- HOME PAGE: Stat card ---
    const homeStatPrice = document.getElementById("home-gold-price");
    if (homeStatPrice) {
        homeStatPrice.textContent = p.pricePerGramUSD
            ? `$${p.pricePerGramUSD.toFixed(2)}`
            : "$--";
    }

    // --- DASHBOARD: Gold price reference ---
    const dashPrice = document.getElementById("dash-gold-price");
    if (dashPrice) {
        dashPrice.textContent = p.pricePerGramUSD
            ? `$${p.pricePerGramUSD.toFixed(2)}/g`
            : "";
    }

    // --- PRICE ALERTS (from enhanced.js) ---
    if (typeof checkPriceAlerts === "function" && p.pricePerGramUSD) {
        checkPriceAlerts(p.pricePerGramUSD);
    }
}

// =============================================
// AUTO-REFRESH: Start / Stop
// =============================================

function startGoldPriceRefresh() {
    // Fetch immediately
    fetchUSDtoINR();
    fetchGoldPrice();

    // Then refresh every 60 seconds
    priceRefreshTimer = setInterval(() => {
        fetchGoldPrice();
    }, GOLD_PRICE_CONFIG.refreshInterval);

    // Also refresh USD→INR every 10 minutes
    setInterval(() => {
        fetchUSDtoINR();
    }, 600000);

    console.log("[GoldPrice] Auto-refresh started (every 60s)");
}

function stopGoldPriceRefresh() {
    if (priceRefreshTimer) {
        clearInterval(priceRefreshTimer);
        priceRefreshTimer = null;
    }
}

// =============================================
// HELPER: Get current price for calculations
// =============================================

function getGoldPricePerGramUSD() {
    return currentGoldPrice.pricePerGramUSD || (GOLD_PRICE_CONFIG.fallbackPricePerOz / GOLD_PRICE_CONFIG.gramsPerTroyOz);
}

function getGoldPricePerGramINR() {
    return currentGoldPrice.pricePerGramINR || (getGoldPricePerGramUSD() * currentGoldPrice.usdToINR);
}

// =============================================
// INIT ON PAGE LOAD
// =============================================

document.addEventListener("DOMContentLoaded", () => {
    startGoldPriceRefresh();
});
