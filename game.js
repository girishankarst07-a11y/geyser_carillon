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
const mouse = {
  x: 0,
  y: 0,
  inside: false,
  hoveredBellId: null,
};

function toWorldCoords(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * WORLD_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * WORLD_HEIGHT,
  };
}

canvas.addEventListener("mousemove", (event) => {
  const pos = toWorldCoords(event);
  mouse.x = pos.x;
  mouse.y = pos.y;
  mouse.inside = true;
});

canvas.addEventListener("mouseleave", () => {
  mouse.inside = false;
  mouse.hoveredBellId = null;
});

canvas.addEventListener("mousedown", (event) => {
  if (event.button !== 0 || state.phase !== "playing") {
    return;
  }
  const pos = toWorldCoords(event);
  mouse.x = pos.x;
  mouse.y = pos.y;
  tryMouseInteractBell();
});

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  keys.add(key);

  if (key === "r") {
    resetLevel(state.levelIndex);
  } else if ((key === "e" || key === " ") && state.phase === "playing") {
    tryKeyboardInteractBell();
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
      accel: 1850,
      maxSpeed: 245,
      interactRange: 88,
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

// --- Carillon Interaction Helpers ---
function isBellInRange(bell) {
  const dist = Math.hypot(bell.x - state.player.x, bell.y - state.player.y);
  return dist <= state.player.interactRange + bell.radius;
}

function ringBell(bell) {
  bell.rung = true;
  bell.swing = 1.0;

  // Emit expanding sound ripple from the bell.
  state.ripples.push({
    x: bell.x,
    y: bell.y,
    radius: bell.radius,
    maxRadius: 280,
    alpha: 0.9,
  });

  // Advance chord sequence if this is the expected next bell.
  const expectedId = state.chord.sequence[state.chord.index];
  if (!state.chord.complete && bell.id === expectedId) {
    state.chord.index += 1;
    if (state.chord.index >= state.chord.sequence.length) {
      state.chord.complete = true;
    }
  }

  // Open any acoustic gates whose required bells are now rung.
  for (const gate of state.gates) {
    if (!gate.open && gate.requiredBellIds.every((id) => state.bells.some((b) => b.id === id && b.rung))) {
      gate.open = true;
    }
  }

  // Add slight eruption pressure surge.
  state.pressure.current = Math.min(state.pressure.max, state.pressure.current + state.pressure.surgeBoost);
}

function tryMouseInteractBell() {
  if (!mouse.hoveredBellId) {
    return;
  }
  const bell = state.bells.find((b) => b.id === mouse.hoveredBellId);
  if (bell && isBellInRange(bell)) {
    ringBell(bell);
  }
}

function tryKeyboardInteractBell() {
  let nearest = null;
  let nearestDist = Infinity;

  for (const bell of state.bells) {
    const dist = Math.hypot(bell.x - state.player.x, bell.y - state.player.y);
    if (dist <= state.player.interactRange + bell.radius && dist < nearestDist) {
      nearest = bell;
      nearestDist = dist;
    }
  }

  if (nearest) {
    ringBell(nearest);
  }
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

  // Snap tiny residual drift to zero for crisp keyboard stops.
  if (ix === 0 && iy === 0 && Math.hypot(p.vx, p.vy) < 4) {
    p.vx = 0;
    p.vy = 0;
  }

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

  // Track hovered bell rig for mouse interaction.
  mouse.hoveredBellId = null;
  if (mouse.inside) {
    for (const bell of state.bells) {
      const distToMouse = Math.hypot(mouse.x - bell.x, mouse.y - bell.y);
      if (distToMouse <= bell.radius + 14) {
        mouse.hoveredBellId = bell.id;
        break;
      }
    }
  }
  const hoveredBell = state.bells.find((b) => b.id === mouse.hoveredBellId);
  canvas.style.cursor = hoveredBell && isBellInRange(hoveredBell) ? "pointer" : "default";

  // Decay bell swing animations.
  for (const bell of state.bells) {
    if (bell.swing > 0) {
      bell.swing = Math.max(0, bell.swing - dt * 2.2);
    }
  }

  // Expand and fade sound ripples.
  for (let i = state.ripples.length - 1; i >= 0; i -= 1) {
    const r = state.ripples[i];
    r.radius += 240 * dt;
    r.alpha = Math.max(0, 1 - r.radius / r.maxRadius);
    if (r.radius >= r.maxRadius) {
      state.ripples.splice(i, 1);
    }
  }

  // TODO: Update geysers, pressure tier, Listener AI, and room/gate collisions.
}

// --- Game Draw ---
function draw() {
  // Void / outer stone backdrop
  ctx.fillStyle = "#0c0d10";
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Inner basin floor placeholder
  ctx.fillStyle = "#181c22";
  ctx.fillRect(24, 24, WORLD_WIDTH - 48, WORLD_HEIGHT - 48);

  // Walkable rooms
  for (const room of state.rooms) {
    ctx.fillStyle = "#262b33";
    ctx.fillRect(room.x, room.y, room.w, room.h);
    ctx.strokeStyle = "#4d4537";
    ctx.lineWidth = 2;
    ctx.strokeRect(room.x, room.y, room.w, room.h);
  }

  // Acoustic gates
  for (const gate of state.gates) {
    if (gate.open) {
      ctx.strokeStyle = "rgba(180, 150, 96, 0.35)";
      ctx.lineWidth = 2;
      ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);
    } else {
      ctx.fillStyle = "#4a332a";
      ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
      ctx.strokeStyle = "#b87a56";
      ctx.lineWidth = 2;
      ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);
    }
  }

  // Expanding sound ripples
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(235, 198, 128, ${r.alpha * 0.7})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Carillon bells
  for (const bell of state.bells) {
    const inRange = isBellInRange(bell);
    const hovered = mouse.hoveredBellId === bell.id;
    const isNext = !state.chord.complete && state.chord.sequence[state.chord.index] === bell.id;
    const swingOffset = Math.sin(state.elapsed * 22) * bell.swing * 5;

    // Highlight ring when player is within interaction range
    if (inRange) {
      ctx.strokeStyle = hovered
        ? "rgba(255, 224, 148, 0.95)"
        : "rgba(235, 198, 128, 0.55)";
      ctx.lineWidth = hovered ? 3 : 2;
      ctx.beginPath();
      ctx.arc(bell.x, bell.y, bell.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Bell body
    ctx.fillStyle = bell.rung ? "#e8c47a" : isNext ? "#b89658" : "#6c6252";
    ctx.beginPath();
    ctx.arc(bell.x + swingOffset, bell.y, bell.radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#1b1e24";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Bell label
    ctx.fillStyle = "#0c0d10";
    ctx.font = "bold 12px ui-monospace, SFMono-Regular, monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(bell.id, bell.x + swingOffset, bell.y);

    // Compact prompt when hovered and in range
    if (hovered && inRange) {
      ctx.fillStyle = "#f2dfb3";
      ctx.font = "12px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText("Click / E", bell.x, bell.y - bell.radius - 18);
    }
  }
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";

  const p = state.player;

  // Player lantern glow (dim warm circle)
  const glow = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, 130);
  glow.addColorStop(0, "rgba(235, 198, 128, 0.28)");
  glow.addColorStop(1, "rgba(235, 198, 128, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 130, 0, Math.PI * 2);
  ctx.fill();

  // Interaction range ring around the player
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = "rgba(232, 210, 162, 0.32)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.interactRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Player body
  ctx.fillStyle = "#e8d2a2";
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();

  // Facing indicator dot
  ctx.fillStyle = "#1b1e24";
  ctx.beginPath();
  ctx.arc(
    p.x + p.facing.x * (p.radius - 5),
    p.y + p.facing.y * (p.radius - 5),
    3.5,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Minimal corner status text
  ctx.fillStyle = "rgba(216, 200, 168, 0.78)";
  ctx.font = "14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(
    `WASD/Arrows: Move   Click or E/Space: Ring nearby bell   R: Restart   Chord: ${state.chord.index}/${state.chord.sequence.length}`,
    40,
    38
  );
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
