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

// --- Level Definitions (shared shape so every level uses the same systems) ---
const LEVELS = [
  {
    id: 1,
    name: "West Alcove",
    spawn: { x: 140, y: 620 },
    rooms: [
      { id: "west", x: 48, y: 48, w: 320, h: 624, label: "West Alcove" },
      { id: "center", x: 400, y: 48, w: 500, h: 624, label: "Central Basin" },
      { id: "east", x: 932, y: 48, w: 300, h: 624, label: "East Vault" },
    ],
    geysers: [
      { id: "G1", x: 220, y: 410, coreRadius: 28, steamRadius: 92, cycle: 4.5, offset: 0.0, state: "idle", timer: 0 },
      { id: "G2", x: 540, y: 220, coreRadius: 28, steamRadius: 96, cycle: 5.0, offset: 1.5, state: "idle", timer: 0 },
      { id: "G3", x: 780, y: 520, coreRadius: 28, steamRadius: 96, cycle: 4.8, offset: 2.8, state: "idle", timer: 0 },
    ],
    bells: [
      { id: "R1", note: "low", x: 180, y: 490, radius: 18, rung: false, swing: 0, gateId: "GATE_B" },
      { id: "R2", note: "mid", x: 190, y: 150, radius: 18, rung: false, swing: 0, gateId: "GATE_A" },
      { id: "R3", note: "high", x: 1080, y: 160, radius: 18, rung: false, swing: 0, gateId: "GATE_C" },
    ],
    chordSequence: ["R1", "R2", "R3"],
    gates: [
      { id: "GATE_A", x: 368, y: 150, w: 32, h: 88, open: false, requiredBellIds: ["R2"] },
      { id: "GATE_B", x: 368, y: 410, w: 32, h: 88, open: false, requiredBellIds: ["R1"] },
      { id: "GATE_C", x: 900, y: 316, w: 32, h: 88, open: false, requiredBellIds: ["R3"] },
    ],
    pressure: {
      baseRate: 2.2,
      surgeBoost: 12,
      max: 100,
    },
  },
  {
    id: 2,
    name: "Flooded Choir",
    spawn: { x: 140, y: 620 },
    rooms: [
      { id: "west", x: 48, y: 48, w: 320, h: 624, label: "West Alcove" },
      { id: "center", x: 400, y: 48, w: 500, h: 624, label: "Central Basin" },
      { id: "east", x: 932, y: 48, w: 300, h: 624, label: "East Vault" },
    ],
    geysers: [
      { id: "G1", x: 220, y: 410, coreRadius: 30, steamRadius: 96, cycle: 3.8, offset: 0.0, state: "idle", timer: 0 },
      { id: "G2", x: 540, y: 210, coreRadius: 30, steamRadius: 100, cycle: 4.0, offset: 0.9, state: "idle", timer: 0 },
      { id: "G3", x: 800, y: 230, coreRadius: 30, steamRadius: 100, cycle: 4.2, offset: 1.8, state: "idle", timer: 0 },
      { id: "G4", x: 540, y: 530, coreRadius: 30, steamRadius: 96, cycle: 3.6, offset: 2.5, state: "idle", timer: 0 },
      { id: "G5", x: 780, y: 550, coreRadius: 30, steamRadius: 96, cycle: 4.0, offset: 3.1, state: "idle", timer: 0 },
    ],
    bells: [
      { id: "R1", note: "low", x: 180, y: 500, radius: 18, rung: false, swing: 0, gateId: "GATE_B" },
      { id: "R2", note: "mid", x: 210, y: 150, radius: 18, rung: false, swing: 0, gateId: "GATE_A" },
      { id: "R3", note: "high", x: 650, y: 360, radius: 18, rung: false, swing: 0, gateId: "GATE_C" },
      { id: "R4", note: "octave", x: 1080, y: 160, radius: 18, rung: false, swing: 0, gateId: "GATE_C" },
    ],
    chordSequence: ["R1", "R2", "R3", "R4"],
    gates: [
      { id: "GATE_A", x: 368, y: 150, w: 32, h: 88, open: false, requiredBellIds: ["R2"] },
      { id: "GATE_B", x: 368, y: 410, w: 32, h: 88, open: false, requiredBellIds: ["R1"] },
      { id: "GATE_C", x: 900, y: 316, w: 32, h: 88, open: false, requiredBellIds: ["R3", "R4"] },
    ],
    pressure: {
      baseRate: 3.4,
      surgeBoost: 15,
      max: 100,
    },
  },
];

// Single plain state object for fast, deterministic instant restarts.
function createInitialState(levelIndex = 0) {
  const safeIndex = Math.max(0, Math.min(LEVELS.length - 1, levelIndex));
  const def = LEVELS[safeIndex];

  return {
    // Current level & run timing
    levelIndex: safeIndex,
    levelId: def.id,
    levelName: def.name,
    elapsed: 0,

    // Win / lose status
    phase: "playing", // "playing" | "won" | "lost"
    loseReason: null, // null | "scalded" | "caught" | "pressure"
    levelCleared: false,

    // Player position & movement
    player: {
      x: def.spawn.x,
      y: def.spawn.y,
      vx: 0,
      vy: 0,
      radius: 14,
      accel: 1200,
      maxSpeed: 230,
      facing: { x: 0, y: -1 },
    },

    // Surface friction states (dry stone, wet condensation, slick steam mist)
    friction: {
      mode: "dry", // "dry" | "wet" | "steam"
      dryDrag: 10.0,
      wetDrag: 4.5,
      steamDrag: 2.8,
    },

    // Deep-cloned level layout & interactive entities
    rooms: def.rooms.map((r) => ({ ...r })),
    geysers: def.geysers.map((g) => ({ ...g })),
    bells: def.bells.map((b) => ({ ...b })),
    gates: def.gates.map((g) => ({
      ...g,
      requiredBellIds: [...g.requiredBellIds],
    })),

    // Carillon chord progression
    chord: {
      sequence: [...def.chordSequence],
      index: 0,
      complete: false,
    },

    // Eruption pressure gauge (drives geyser tempo & tension)
    pressure: {
      current: 0,
      max: def.pressure.max,
      baseRate: def.pressure.baseRate,
      surgeBoost: def.pressure.surgeBoost,
      tier: "calm", // "calm" | "rising" | "critical"
    },

    // Active visual effects
    ripples: [],
  };
}

let state = createInitialState(0);

function resetLevel(levelIndex = state.levelIndex) {
  state = createInitialState(levelIndex);
}

// Helper to get active drag factor from current friction mode.
function getCurrentDrag() {
  const { mode, dryDrag, wetDrag, steamDrag } = state.friction;
  if (mode === "steam") return steamDrag;
  if (mode === "wet") return wetDrag;
  return dryDrag;
}

// --- Game Update ---
function update(dt) {
  state.elapsed += dt;

  if (state.phase !== "playing") {
    return;
  }

  // Velocity-based 4-way movement with surface friction.
  let ix = 0;
  let iy = 0;
  if (keys.has("w") || keys.has("arrowup")) iy -= 1;
  if (keys.has("s") || keys.has("arrowdown")) iy += 1;
  if (keys.has("a") || keys.has("arrowleft")) ix -= 1;
  if (keys.has("d") || keys.has("arrowright")) ix += 1;

  const p = state.player;
  if (ix !== 0 || iy !== 0) {
    const length = Math.hypot(ix, iy);
    const nx = ix / length;
    const ny = iy / length;
    p.vx += nx * p.accel * dt;
    p.vy += ny * p.accel * dt;
    p.facing.x = nx;
    p.facing.y = ny;
  }

  // Apply friction damping based on current floor state.
  const damping = Math.exp(-getCurrentDrag() * dt);
  p.vx *= damping;
  p.vy *= damping;

  // Clamp to max speed.
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > p.maxSpeed) {
    p.vx = (p.vx / speed) * p.maxSpeed;
    p.vy = (p.vy / speed) * p.maxSpeed;
  }

  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // Keep player inside the single-screen world bounds.
  const margin = p.radius + 24;
  p.x = Math.max(margin, Math.min(WORLD_WIDTH - margin, p.x));
  p.y = Math.max(margin, Math.min(WORLD_HEIGHT - margin, p.y));

  // TODO: Update geysers, carillon bells, chord progress, acoustic gates, pressure, and ripples.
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
