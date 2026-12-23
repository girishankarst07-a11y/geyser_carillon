// Geyser Carillon — Single-screen HTML5 Canvas foundation
// Logical world size matches the 16:9 basin layout.
const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 720;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// Keep the canvas scaled cleanly to the viewport while preserving 16:9.
function resizeCanvas() {
  const scale = Math.min(window.innerWidth / WORLD_WIDTH, window.innerHeight / WORLD_HEIGHT);
  const cssWidth = Math.floor(WORLD_WIDTH * scale);
  const cssHeight = Math.floor(WORLD_HEIGHT * scale);
  const dpr = window.devicePixelRatio || 1;

  canvas.style.width = `${cssWidth}px`;
  canvas.style.height = `${cssHeight}px`;
  canvas.width = Math.floor(WORLD_WIDTH * dpr);
  canvas.height = Math.floor(WORLD_HEIGHT * dpr);

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

// Simple input state (extend as needed).
const keys = new Set();

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  keys.add(key);

  if (key === "r") {
    resetLevel(state.levelIndex);
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

// Single plain state object for fast, deterministic instant restarts.
function createInitialState(levelIndex = 0) {
  return {
    levelIndex,
    elapsed: 0,
    phase: "playing", // "playing" | "dead" | "cleared"
    player: {
      x: 140,
      y: 620,
      radius: 14,
      speed: 220,
    },
    // Placeholder arrays ready to populate with layout entities:
    walls: [],
    geysers: [],
    rigs: [],
    gates: [],
    ripples: [],
  };
}

let state = createInitialState(0);

function resetLevel(levelIndex = state.levelIndex) {
  state = createInitialState(levelIndex);
}

// --- Game Update ---
function update(dt) {
  state.elapsed += dt;

  if (state.phase !== "playing") {
    return;
  }

  // Basic 4-way player movement (placeholder until walls/collisions are added).
  let dx = 0;
  let dy = 0;
  if (keys.has("w") || keys.has("arrowup")) dy -= 1;
  if (keys.has("s") || keys.has("arrowdown")) dy += 1;
  if (keys.has("a") || keys.has("arrowleft")) dx -= 1;
  if (keys.has("d") || keys.has("arrowright")) dx += 1;

  if (dx !== 0 || dy !== 0) {
    const length = Math.hypot(dx, dy);
    state.player.x += (dx / length) * state.player.speed * dt;
    state.player.y += (dy / length) * state.player.speed * dt;
  }

  // Keep player inside the single-screen world bounds.
  const margin = state.player.radius + 24;
  state.player.x = Math.max(margin, Math.min(WORLD_WIDTH - margin, state.player.x));
  state.player.y = Math.max(margin, Math.min(WORLD_HEIGHT - margin, state.player.y));

  // TODO: Update geysers, carillon rigs, acoustic gates, Listener AI, and ripples.
}

// --- Game Draw ---
function draw() {
  // Void / outer stone backdrop
  ctx.fillStyle = "#0c0d10";
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Inner basin floor placeholder
  ctx.fillStyle = "#22262c";
  ctx.fillRect(24, 24, WORLD_WIDTH - 48, WORLD_HEIGHT - 48);

  // Subtle rim border around walkable space
  ctx.strokeStyle = "#4d4537";
  ctx.lineWidth = 2;
  ctx.strokeRect(24, 24, WORLD_WIDTH - 48, WORLD_HEIGHT - 48);

  // TODO: Draw floor pipes, geysers, acoustic gates, carillon rigs, and ripples.

  // Player lantern glow (dim warm circle)
  const glow = ctx.createRadialGradient(
    state.player.x,
    state.player.y,
    8,
    state.player.x,
    state.player.y,
    130
  );
  glow.addColorStop(0, "rgba(235, 198, 128, 0.28)");
  glow.addColorStop(1, "rgba(235, 198, 128, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(state.player.x, state.player.y, 130, 0, Math.PI * 2);
  ctx.fill();

  // Player placeholder
  ctx.fillStyle = "#e8d2a2";
  ctx.beginPath();
  ctx.arc(state.player.x, state.player.y, state.player.radius, 0, Math.PI * 2);
  ctx.fill();

  // Minimal corner status text (remove or replace with HUD later)
  ctx.fillStyle = "rgba(216, 200, 168, 0.7)";
  ctx.font = "14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("WASD / Arrows: Move   R: Instant Restart", 40, 50);
}

// --- Main Animation Loop ---
let lastTime = performance.now();

function loop(now) {
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;

  // Clamp delta time so tab-switching never causes huge simulation jumps.
  const dt = Math.min(rawDt, 0.05);

  update(dt);
  draw();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
