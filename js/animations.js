/* ============================================================
   GOLDVAULT — Splash Intro Animation & Gold Coin Particles
   ============================================================
   1. Intro: "GOLD" pulled by chain from left, "VAULT" from right
   2. They slam together in the center with a shockwave burst
   3. Gold coins rain from the mouse cursor on hover/move
   ============================================================ */

// =============================================
// 1. INTRO SPLASH ANIMATION CONTROLLER
// =============================================

document.addEventListener("DOMContentLoaded", () => {
    const intro = document.getElementById("intro-splash");

    // If no intro splash (other pages), start coin particles immediately
    if (!intro) {
        initCoinParticles();
        return;
    }

    const mainContent = document.getElementById("main-content");

    // Timeline:
    // 0.0s — Intro visible, chains start pulling
    // 0.3s — Chain links start appearing
    // 1.5s — "GOLD" and "VAULT" arrive at center
    // 2.0s — Shockwave burst + glow flash
    // 2.5s — Logo fades in below
    // 3.5s — Intro fades out, main site revealed

    // After intro finishes, remove overlay and start coin particles
    setTimeout(() => {
        intro.classList.add("intro-done");
    }, 3500);

    setTimeout(() => {
        intro.style.display = "none";
        if (mainContent) mainContent.style.opacity = "1";
        // Initialize coin particle system after intro
        initCoinParticles();
    }, 4200);
});

// =============================================
// 2. GOLD COIN PARTICLE SYSTEM (Mouse Interaction)
//    Optimized — uses simple drawn shapes, no emoji,
//    no shadowBlur, throttled input, low particle cap
// =============================================

function initCoinParticles() {
    const canvas = document.createElement("canvas");
    canvas.id = "coin-particle-canvas";
    canvas.style.cssText = `
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
    z-index: 9998;
  `;
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    let particles = [];
    let lastSpawnTime = 0;

    // Gold color palette for particles
    const goldColors = [
        "#FFD700", "#FFA500", "#FFB347",
        "#FFDF00", "#DAA520", "#F0C040"
    ];

    // Resize canvas to match device pixel ratio for sharp rendering
    function resizeCanvas() {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    }
    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    // --- Lightweight Particle ---
    class GoldParticle {
        constructor(x, y, burst) {
            this.x = x + (Math.random() - 0.5) * 24;
            this.y = y + (Math.random() - 0.5) * 12;
            this.vx = burst ? (Math.random() - 0.5) * 6 : (Math.random() - 0.5) * 2;
            this.vy = burst ? -(Math.random() * 4 + 1) : Math.random() * 1.5 + 0.5;
            this.gravity = 0.15;
            this.radius = 3 + Math.random() * 5;
            this.opacity = 0.9 + Math.random() * 0.1;
            this.fadeSpeed = 0.02 + Math.random() * 0.015;
            this.color = goldColors[Math.floor(Math.random() * goldColors.length)];
            // Simple type: 0 = circle, 1 = star/diamond
            this.type = Math.random() > 0.6 ? 1 : 0;
        }

        update() {
            this.vy += this.gravity;
            this.x += this.vx;
            this.y += this.vy;
            this.opacity -= this.fadeSpeed;
            this.radius *= 0.995; // Slowly shrink
        }

        draw(ctx) {
            if (this.opacity <= 0) return;
            ctx.globalAlpha = Math.max(0, this.opacity);
            ctx.fillStyle = this.color;

            if (this.type === 0) {
                // Simple filled circle — very fast
                ctx.beginPath();
                ctx.arc(this.x, this.y, this.radius, 0, 6.2832);
                ctx.fill();
            } else {
                // Small diamond/star shape
                const r = this.radius;
                ctx.beginPath();
                ctx.moveTo(this.x, this.y - r);
                ctx.lineTo(this.x + r * 0.6, this.y);
                ctx.lineTo(this.x, this.y + r);
                ctx.lineTo(this.x - r * 0.6, this.y);
                ctx.closePath();
                ctx.fill();
            }
        }

        isDead() {
            return this.opacity <= 0 || this.y > canvas.height + 20;
        }
    }

    // --- Throttled mouse move (spawn every 50ms max) ---
    document.addEventListener("mousemove", (e) => {
        const now = Date.now();
        if (now - lastSpawnTime < 50) return; // Throttle: max 20 events/sec
        lastSpawnTime = now;

        if (particles.length < 50) { // Hard cap at 50 particles
            particles.push(new GoldParticle(e.clientX, e.clientY, false));
        }
    });

    // Click burst — spawn a few particles upward
    document.addEventListener("click", (e) => {
        if (e.target.tagName === "BUTTON" || e.target.tagName === "A" || e.target.tagName === "INPUT") return;

        for (let i = 0; i < 8; i++) {
            if (particles.length < 70) {
                particles.push(new GoldParticle(e.clientX, e.clientY, true));
            }
        }
    });

    // --- Animation loop ---
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // Update and draw
        particles = particles.filter((p) => {
            p.update();
            p.draw(ctx);
            return !p.isDead();
        });

        ctx.globalAlpha = 1; // Reset

        requestAnimationFrame(animate);
    }

    animate();
}



// =============================================
// 3. CHAIN LINK ANIMATION (CSS driven, JS helpers)
// =============================================

// Generate random sparkle particles inside the intro
document.addEventListener("DOMContentLoaded", () => {
    const sparkleContainer = document.getElementById("intro-sparkles");
    if (!sparkleContainer) return;

    for (let i = 0; i < 30; i++) {
        const sparkle = document.createElement("div");
        sparkle.className = "intro-sparkle";
        sparkle.style.left = Math.random() * 100 + "%";
        sparkle.style.top = Math.random() * 100 + "%";
        sparkle.style.animationDelay = (Math.random() * 2) + "s";
        sparkle.style.animationDuration = (1 + Math.random() * 2) + "s";
        sparkle.style.fontSize = (8 + Math.random() * 16) + "px";
        sparkle.textContent = ["✨", "⭐", "🌟", "💫"][Math.floor(Math.random() * 4)];
        sparkleContainer.appendChild(sparkle);
    }
});
