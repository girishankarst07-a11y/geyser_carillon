// Geyser Carillon — Single-screen HTML5 Canvas foundation
// Logical world size matches the 16:9 basin layout.
const WORLD_WIDTH = 1280;
const WORLD_HEIGHT = 720;

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// --- Optional Web Audio Cues (toggle with M) ---
const NOTE_FREQS = {
  low: 130.81,   // C3
  mid: 164.81,   // E3
  high: 196.0,   // G3
  octave: 261.63, // C4
};

const audio = {
  ctx: null,
  enabled: true,
  lastTier: "recovery",
};

function ensureAudioContext() {
  if (!audio.enabled) return null;
  if (!audio.ctx && (window.AudioContext || window.webkitAudioContext)) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    audio.ctx = new AudioCtx();
  }
  if (audio.ctx && audio.ctx.state === "suspended") {
    audio.ctx.resume().catch(() => {});
  }
  return audio.ctx;
}

function playTone(freq, duration = 0.65, type = "triangle", gainPeak = 0.14) {
  const ctxAudio = ensureAudioContext();
  if (!ctxAudio) return;

  const now = ctxAudio.currentTime;
  const osc = ctxAudio.createOscillator();
  const gain = ctxAudio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctxAudio.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

function playBellCue(note, isCorrect) {
  const base = NOTE_FREQS[note] || 164.81;
  if (isCorrect) {
    playTone(base, 0.9, "triangle", 0.14);
    playTone(base * 2, 0.5, "sine", 0.05);
  } else {
    playTone(base * 0.94, 0.32, "sawtooth", 0.07);
    playTone(base * 1.41, 0.25, "square", 0.03);
  }
}

function playGateUnlockCue() {
  playTone(196.0, 0.7, "triangle", 0.1);
  playTone(261.63, 0.85, "sine", 0.09);
}

function playPhaseCue(tier) {
  if (tier === "warning") {
    playTone(72, 0.45, "sine", 0.09);
  } else if (tier === "eruption") {
    playTone(48, 0.95, "sawtooth", 0.09);
  }
}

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

const NOTE_LABELS = {
  low: "C3",
  mid: "E3",
  high: "G3",
  octave: "C4",
};

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
    event.preventDefault();
  }
  keys.add(key);

  if (key === "r" || (state.phase === "lost" && (key === "enter" || key === " "))) {
    resetLevel(state.levelIndex);
  } else if (key === "m") {
    audio.enabled = !audio.enabled;
    setFeedback(audio.enabled ? "Sound cues: ON" : "Sound cues: MUTED", "ok", 1.2);
  } else if (key === "f" && state.phase === "playing") {
    toggleCurrentRoomFriction();
  } else if (key === "enter" && state.levelCleared) {
    if (state.levelIndex < LEVELS.length - 1) {
      resetLevel(state.levelIndex + 1);
    } else if (state.phase === "won") {
      resetLevel(0);
    }
  } else if ((key === "e" || key === " ") && state.phase === "playing") {
    tryKeyboardInteractBell();
  } else if (["1", "2", "3", "4"].includes(key) && state.phase === "playing") {
    const idx = Number(key) - 1;
    const bell = state.bells[idx];
    if (bell) {
      state.selectedBellId = bell.id;
      if (isBellInRange(bell)) {
        ringBell(bell);
      } else {
        setFeedback(`${bell.id} (${NOTE_LABELS[bell.note] || bell.note}) out of range`, "warn");
      }
    }
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});

// --- Level Definitions (shared shape so every level uses the same systems) ---
const LEVELS = [
  {
    id: 1,
    name: "Calm Starter Basin",
    spawn: { x: 180, y: 360 },
    rooms: [
      { id: "starter", x: 60, y: 90, w: 560, h: 540, label: "Starter Hall (Practice Move & F)", friction: "high" },
      { id: "sanctuary", x: 652, y: 90, w: 568, h: 540, label: "Glide Gallery (Friction Practice)", friction: "zero" },
    ],
    geysers: [
      // Gentle, safe ambient vents tucked away from the direct route to the gate.
      { id: "G1", x: 220, y: 170, coreRadius: 24, steamRadius: 84, cycle: 6.0, offset: 0.0, state: "idle", timer: 0 },
      { id: "G2", x: 1020, y: 500, coreRadius: 24, steamRadius: 84, cycle: 6.5, offset: 2.0, state: "idle", timer: 0 },
    ],
    bells: [
      // One carillon rig directly along the sightline from spawn to the acoustic gate.
      { id: "R1", note: "low", x: 460, y: 360, radius: 18, rung: false, swing: 0, gateId: "GATE_A" },
    ],
    chordSequence: ["R1"],
    gates: [
      { id: "GATE_A", x: 620, y: 316, w: 32, h: 88, open: false, requiredBellIds: ["R1"], chordSequence: ["R1"] },
    ],
    exit: { x: 1080, y: 360, radius: 34 },
    pressure: {
      baseRate: 0.0,
      surgeBoost: 0,
      max: 100,
    },
  },
  {
    id: 2,
    name: "Flooded Choir",
    spawn: { x: 140, y: 540 },
    rooms: [
      { id: "west", x: 48, y: 90, w: 280, h: 540, label: "West Landing", friction: "high" },
      { id: "north", x: 360, y: 90, w: 540, h: 255, label: "North Basin (Glide)", friction: "zero" },
      { id: "south", x: 360, y: 375, w: 540, h: 255, label: "South Basin (Grip)", friction: "high" },
      { id: "bridge", x: 580, y: 335, w: 100, h: 50, label: "", friction: "high" },
      { id: "east", x: 932, y: 90, w: 300, h: 540, label: "East Choir Vault", friction: "zero" },
    ],
    geysers: [
      { id: "G1", x: 190, y: 260, coreRadius: 26, steamRadius: 88, cycle: 4.0, offset: 0.0, state: "idle", timer: 0 },
      { id: "G2", x: 480, y: 210, coreRadius: 28, steamRadius: 94, cycle: 3.8, offset: 0.9, state: "idle", timer: 0 },
      { id: "G3", x: 780, y: 220, coreRadius: 28, steamRadius: 94, cycle: 4.2, offset: 1.8, state: "idle", timer: 0 },
      { id: "G4", x: 490, y: 505, coreRadius: 28, steamRadius: 92, cycle: 3.6, offset: 2.5, state: "idle", timer: 0 },
      { id: "G5", x: 780, y: 505, coreRadius: 28, steamRadius: 92, cycle: 4.0, offset: 3.1, state: "idle", timer: 0 },
    ],
    bells: [
      { id: "R1", note: "low", x: 220, y: 505, radius: 18, rung: false, swing: 0, gateId: "GATE_B" },
      { id: "R2", note: "mid", x: 615, y: 205, radius: 18, rung: false, swing: 0, gateId: "GATE_A" },
      { id: "R3", note: "high", x: 615, y: 495, radius: 18, rung: false, swing: 0, gateId: "GATE_C" },
      { id: "R4", note: "octave", x: 1080, y: 230, radius: 18, rung: false, swing: 0, gateId: "GATE_C" },
    ],
    chordSequence: ["R1", "R2", "R3", "R4"],
    gates: [
      { id: "GATE_B", x: 328, y: 460, w: 32, h: 88, open: false, requiredBellIds: ["R1"], chordSequence: ["R1"] },
      { id: "GATE_A", x: 328, y: 160, w: 32, h: 88, open: false, requiredBellIds: ["R2"], chordSequence: ["R1", "R2"] },
      { id: "GATE_C", x: 900, y: 170, w: 32, h: 88, open: false, requiredBellIds: ["R3"], chordSequence: ["R2", "R3"] },
    ],
    exit: { x: 1080, y: 520, radius: 34 },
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

    // Surface friction states (per-room: high-friction grip or zero-friction glide)
    friction: {
      mode: "high", // "high" | "zero"
      highDrag: 14.0,
      zeroDrag: 0.9,
      highAccel: 2200,
      zeroAccel: 760,
    },

    // Deep-cloned level layout & interactive entities
    rooms: def.rooms.map((r) => ({ ...r })),
    geysers: def.geysers.map((g) => ({ ...g })),
    bells: def.bells.map((b) => ({ ...b })),
    gates: def.gates.map((g) => ({
      ...g,
      progress: 0,
      requiredBellIds: [...g.requiredBellIds],
      chordSequence: [...g.chordSequence],
    })),

    // Carillon chord progression
    chord: {
      sequence: [...def.chordSequence],
      index: 0,
      complete: false,
    },

    // Exit resonance seal
    exit: def.exit ? { ...def.exit } : null,

    // Eruption pressure gauge (timed cycle on Level 2+, calm on Level 1)
    pressure: {
      current: 0,
      max: def.pressure.max,
      baseRate: def.pressure.baseRate,
      surgeBoost: def.pressure.surgeBoost,
      cycleTimer: 0,
      cycleEnabled: def.pressure.baseRate > 0,
      tier: "recovery", // "recovery" | "rising" | "warning" | "eruption"
      phaseRemaining: 0,
    },

    // Carillon strike tracking
    selectedBellId: null,
    lastNote: null,
    strikeHistory: [],
    feedback: null, // { text, kind: "ok" | "warn", timer }
    hasMoved: false,
    hasToggledFriction: false,

    // Active interaction proximity markers
    nearbyBellId: null,
    nearbyGateId: null,

    // Active visual effects
    ripples: [],
    floatingNotes: [],
  };
}

let state = createInitialState(0);

function resetLevel(levelIndex = state.levelIndex) {
  state = createInitialState(levelIndex);
  mouse.hoveredBellId = null;
  audio.lastTier = "recovery";
}

// Helper to get active drag factor from current room friction mode.
function getCurrentDrag() {
  return state.friction.mode === "zero"
    ? state.friction.zeroDrag
    : state.friction.highDrag;
}

function toggleCurrentRoomFriction() {
  const activeRoom = state.rooms.find((r) => pointInRect(state.player.x, state.player.y, r));
  if (!activeRoom) {
    return;
  }

  activeRoom.friction = activeRoom.friction === "zero" ? "high" : "zero";
  state.friction.mode = activeRoom.friction;
  state.hasToggledFriction = true;

  const isZero = activeRoom.friction === "zero";
  setFeedback(
    `${activeRoom.label} → ${isZero ? "ZERO FRICTION (glide)" : "HIGH FRICTION (grip)"}`,
    isZero ? "ok" : "warn",
    1.8
  );

  // Brief pulse ripple around player to confirm immediate surface switch.
  state.ripples.push({
    x: state.player.x,
    y: state.player.y,
    radius: state.player.radius,
    maxRadius: 120,
    color: isZero ? "140, 218, 245" : "232, 196, 122",
    alpha: 0.75,
  });
}

// --- Carillon & Gate Interaction Helpers ---
function isBellInRange(bell) {
  const dist = Math.hypot(bell.x - state.player.x, bell.y - state.player.y);
  return dist <= state.player.interactRange + bell.radius;
}

function isGateInRange(gate) {
  const closestX = Math.max(gate.x, Math.min(state.player.x, gate.x + gate.w));
  const closestY = Math.max(gate.y, Math.min(state.player.y, gate.y + gate.h));
  const dist = Math.hypot(state.player.x - closestX, state.player.y - closestY);
  return dist <= state.player.interactRange * 0.75;
}

// --- Walkable Area & Solid Collision Helpers ---
function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function isRoomBlockedByEruption(room) {
  return (
    state.pressure.cycleEnabled &&
    state.pressure.tier === "eruption" &&
    room.id === "bridge"
  );
}

function isPointWalkable(x, y) {
  // Inside any walkable room floor (unless temporarily sealed by an eruption)
  for (const room of state.rooms) {
    if (!isRoomBlockedByEruption(room) && pointInRect(x, y, room)) {
      return true;
    }
  }
  // Inside any open acoustic gate doorway
  for (const gate of state.gates) {
    if (gate.open && pointInRect(x, y, gate)) {
      return true;
    }
  }
  return false;
}

function resolveSolidCollisions(p) {
  // Push player out of solid carillon bell bases
  for (const bell of state.bells) {
    const dx = p.x - bell.x;
    const dy = p.y - bell.y;
    const dist = Math.hypot(dx, dy);
    const minDist = p.radius + bell.radius;

    if (dist < minDist) {
      if (dist > 0.001) {
        const push = minDist - dist;
        p.x += (dx / dist) * push;
        p.y += (dy / dist) * push;
      } else {
        p.x += minDist;
      }
    }
  }
}

function setFeedback(text, kind = "ok", duration = 1.6) {
  state.feedback = { text, kind, timer: duration };
}

function ringBell(bell) {
  if (!isBellInRange(bell)) {
    setFeedback(`${bell.id} out of range`, "warn");
    return;
  }

  state.selectedBellId = bell.id;
  bell.rung = true;
  bell.swing = 1.0;

  const noteLabel = NOTE_LABELS[bell.note] || bell.note;
  const expectedId = state.chord.sequence[state.chord.index];
  const isCorrect = !state.chord.complete && bell.id === expectedId;

  // Record note played & recent strike history (keep last 5 strikes).
  state.lastNote = { bellId: bell.id, note: bell.note, label: noteLabel, correct: isCorrect };
  state.strikeHistory.unshift({
    bellId: bell.id,
    note: bell.note,
    label: noteLabel,
    correct: isCorrect,
    time: state.elapsed,
  });
  if (state.strikeHistory.length > 5) {
    state.strikeHistory.pop();
  }

  setFeedback(
    isCorrect ? `✓ ${bell.id} (${noteLabel})` : `✕ Wrong note: ${bell.id} (${noteLabel})`,
    isCorrect ? "ok" : "warn"
  );
  playBellCue(bell.note, isCorrect);

  // Brief floating note popup above the struck bell.
  state.floatingNotes.push({
    x: bell.x,
    y: bell.y - bell.radius - 14,
    text: isCorrect ? `✓ ${noteLabel}` : `✕ ${noteLabel}`,
    color: isCorrect ? "#ffe094" : "#f0947a",
    timer: 0.9,
    maxTimer: 0.9,
  });

  // Emit expanding sound ripple from the bell (gold = correct, coral = wrong).
  state.ripples.push({
    x: bell.x,
    y: bell.y,
    radius: bell.radius,
    maxRadius: isCorrect ? 280 : 190,
    color: isCorrect ? "235, 198, 128" : "240, 148, 122",
    alpha: 0.9,
  });

  // Advance chord sequence if this is the expected next bell.
  if (isCorrect) {
    state.chord.index += 1;
    if (state.chord.index >= state.chord.sequence.length) {
      state.chord.complete = true;
    }
  }

function getGateSequenceProgress(history, sequence) {
  if (!sequence || sequence.length === 0 || history.length === 0) {
    return 0;
  }
  const maxCheck = Math.min(history.length, sequence.length);
  for (let len = maxCheck; len >= 1; len -= 1) {
    let matched = true;
    for (let i = 0; i < len; i += 1) {
      if (history[i].bellId !== sequence[len - 1 - i]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return len;
    }
  }
  return 0;
}

  // Update each acoustic gate's locked / chord-in-progress / unlocked state.
  for (const gate of state.gates) {
    if (gate.open) {
      gate.progress = gate.chordSequence.length;
      continue;
    }
    gate.progress = getGateSequenceProgress(state.strikeHistory, gate.chordSequence);
    if (gate.progress >= gate.chordSequence.length) {
      gate.open = true;
      playGateUnlockCue();
      setFeedback(`${gate.id} unlocked (${gate.chordSequence.join(" › ")})`, "ok", 2.2);
    }
  }

  // Connect gate completion to unlocking the exit resonance seal.
  if (state.gates.length > 0 && state.gates.every((g) => g.open) && !state.levelCleared) {
    state.levelCleared = true;
    setFeedback("Acoustic gate open! Reach the golden exit seal.", "ok", 3.5);
  }

  // Add slight eruption pressure surge.
  state.pressure.current = Math.min(state.pressure.max, state.pressure.current + state.pressure.surgeBoost);
}

function tryMouseInteractBell() {
  if (!mouse.hoveredBellId) {
    return;
  }
  const bell = state.bells.find((b) => b.id === mouse.hoveredBellId);
  if (!bell) {
    return;
  }
  state.selectedBellId = bell.id;
  if (isBellInRange(bell)) {
    ringBell(bell);
  } else {
    setFeedback(`${bell.id} (${NOTE_LABELS[bell.note] || bell.note}) out of range`, "warn");
  }
}

function tryKeyboardInteractBell() {
  // Prefer the currently selected bell if it is in range.
  if (state.selectedBellId) {
    const selected = state.bells.find((b) => b.id === state.selectedBellId);
    if (selected && isBellInRange(selected)) {
      ringBell(selected);
      return;
    }
  }

  // Otherwise strike the nearest bell within interaction range.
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
  } else {
    setFeedback("No bell in range", "warn");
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
  const activeRoom = state.rooms.find((r) => pointInRect(p.x, p.y, r));
  if (activeRoom && activeRoom.friction) {
    state.friction.mode = activeRoom.friction;
  }

  const isZeroFriction = state.friction.mode === "zero";
  const activeAccel = isZeroFriction ? state.friction.zeroAccel : state.friction.highAccel;

  if (ix !== 0 || iy !== 0) {
    state.hasMoved = true;
    const length = Math.hypot(ix, iy);
    const nx = ix / length;
    const ny = iy / length;

    // Slight counter-steer assist on zero-friction floors to keep slides controllable.
    const dot = nx * p.vx + ny * p.vy;
    const counterBoost = isZeroFriction && dot < 0 ? 1.45 : 1.0;

    p.vx += nx * activeAccel * counterBoost * dt;
    p.vy += ny * activeAccel * counterBoost * dt;
    p.facing.x = nx;
    p.facing.y = ny;
  }

  // Apply friction damping based on current floor state.
  const damping = Math.exp(-getCurrentDrag() * dt);
  p.vx *= damping;
  p.vy *= damping;

  // Snap tiny residual drift to zero (higher threshold on high-friction stone).
  const stopThreshold = isZeroFriction ? 2 : 8;
  if (ix === 0 && iy === 0 && Math.hypot(p.vx, p.vy) < stopThreshold) {
    p.vx = 0;
    p.vy = 0;
  }

  // Clamp to max speed.
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > p.maxSpeed) {
    p.vx = (p.vx / speed) * p.maxSpeed;
    p.vy = (p.vy / speed) * p.maxSpeed;
  }

  // Move along X and Y separately so the player slides smoothly along walls.
  const nextX = p.x + p.vx * dt;
  if (isPointWalkable(nextX, p.y)) {
    p.x = nextX;
  } else {
    p.vx = 0;
  }

  const nextY = p.y + p.vy * dt;
  if (isPointWalkable(p.x, nextY)) {
    p.y = nextY;
  } else {
    p.vy = 0;
  }

  // Push player out of solid carillon bell bases, then keep within world bounds.
  resolveSolidCollisions(p);

  const margin = p.radius + 24;
  p.x = Math.max(margin, Math.min(WORLD_WIDTH - margin, p.x));
  p.y = Math.max(HUD_HEIGHT + p.radius, Math.min(WORLD_HEIGHT - margin, p.y));

  // Track nearest interactable carillon bell and gate for proximity detection.
  state.nearbyBellId = null;
  let closestBellDist = Infinity;
  for (const bell of state.bells) {
    const dist = Math.hypot(bell.x - p.x, bell.y - p.y);
    if (dist <= p.interactRange + bell.radius && dist < closestBellDist) {
      state.nearbyBellId = bell.id;
      closestBellDist = dist;
    }
  }

  state.nearbyGateId = null;
  let closestGateDist = Infinity;
  for (const gate of state.gates) {
    if (isGateInRange(gate)) {
      const cx = gate.x + gate.w / 2;
      const cy = gate.y + gate.h / 2;
      const dist = Math.hypot(cx - p.x, cy - p.y);
      if (dist < closestGateDist) {
        state.nearbyGateId = gate.id;
        closestGateDist = dist;
      }
    }
  }

  // Check if player reached the unlocked exit seal.
  if (state.levelCleared && state.exit) {
    const distToExit = Math.hypot(p.x - state.exit.x, p.y - state.exit.y);
    if (distToExit <= p.radius + state.exit.radius) {
      state.phase = "won";
      state.ripples.push({
        x: state.exit.x,
        y: state.exit.y,
        radius: state.exit.radius,
        maxRadius: 360,
        color: "245, 214, 128",
        alpha: 0.95,
      });
    }
  }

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

  // Decay feedback banner timer.
  if (state.feedback) {
    state.feedback.timer -= dt;
    if (state.feedback.timer <= 0) {
      state.feedback = null;
    }
  }

  // Rise and fade floating note popups.
  for (let i = state.floatingNotes.length - 1; i >= 0; i -= 1) {
    const fn = state.floatingNotes[i];
    fn.y -= 32 * dt;
    fn.timer -= dt;
    if (fn.timer <= 0) {
      state.floatingNotes.splice(i, 1);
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

  // Timed eruption pressure cycle (enabled on Level 2+).
  const pr = state.pressure;
  if (pr.cycleEnabled) {
    const RECOVERY_END = 3.5;
    const RISING_END = 10.0;
    const WARNING_END = 13.0;
    const ERUPTION_END = 16.0;

    pr.cycleTimer = (pr.cycleTimer + dt) % ERUPTION_END;

    if (pr.cycleTimer < RECOVERY_END) {
      pr.tier = "recovery";
      pr.phaseRemaining = RECOVERY_END - pr.cycleTimer;
      pr.current = (1 - pr.cycleTimer / RECOVERY_END) * 20;
    } else if (pr.cycleTimer < RISING_END) {
      pr.tier = "rising";
      pr.phaseRemaining = RISING_END - pr.cycleTimer;
      pr.current = 20 + ((pr.cycleTimer - RECOVERY_END) / (RISING_END - RECOVERY_END)) * 55;
    } else if (pr.cycleTimer < WARNING_END) {
      pr.tier = "warning";
      pr.phaseRemaining = WARNING_END - pr.cycleTimer;
      pr.current = 75 + ((pr.cycleTimer - RISING_END) / (WARNING_END - RISING_END)) * 25;
    } else {
      pr.tier = "eruption";
      pr.phaseRemaining = ERUPTION_END - pr.cycleTimer;
      pr.current = pr.max;

      // Scald loss if player stands inside any active geyser core or sealed bridge during eruption.
      for (const g of state.geysers) {
        const dist = Math.hypot(p.x - g.x, p.y - g.y);
        if (dist < g.coreRadius + p.radius * 0.45) {
          state.phase = "lost";
          state.loseReason = "scalded";
          playPhaseCue("eruption");
          return;
        }
      }
      const bridge = state.rooms.find((r) => r.id === "bridge");
      if (bridge && pointInRect(p.x, p.y, bridge)) {
        state.phase = "lost";
        state.loseReason = "scalded";
        playPhaseCue("eruption");
        return;
      }
    }

    if (pr.tier !== audio.lastTier) {
      audio.lastTier = pr.tier;
      playPhaseCue(pr.tier);
    }
  } else {
    pr.tier = "recovery";
    pr.current = 0;
    pr.phaseRemaining = 0;
  }

  // TODO: Update Listener AI and scald check during eruption phase.
}

// --- Game Draw ---
const HUD_HEIGHT = 56;

function drawGeyser(g) {
  const tier = state.pressure.cycleEnabled ? state.pressure.tier : "recovery";
  const isRising = tier === "rising";
  const isWarning = tier === "warning";
  const isErupting = tier === "eruption";
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * (isWarning ? 14 : isErupting ? 22 : 3) + g.offset);

  // Outer steam cover ring (safe zone silhouette; denser during warning/eruption)
  ctx.fillStyle = isErupting
    ? "rgba(195, 224, 238, 0.24)"
    : isWarning
      ? "rgba(235, 168, 120, 0.14)"
      : "rgba(130, 168, 186, 0.08)";
  ctx.beginPath();
  ctx.arc(g.x, g.y, g.steamRadius, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.setLineDash(isErupting ? [] : [4, 6]);
  ctx.strokeStyle = isErupting
    ? "rgba(220, 240, 250, 0.65)"
    : isWarning
      ? `rgba(255, 148, 96, ${0.35 + pulse * 0.45})`
      : isRising
        ? "rgba(235, 188, 112, 0.36)"
        : "rgba(148, 184, 202, 0.28)";
  ctx.lineWidth = isWarning || isErupting ? 2.5 : 1.5;
  ctx.beginPath();
  ctx.arc(g.x, g.y, g.steamRadius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Inner vent pit
  ctx.fillStyle = isErupting ? "#fff0cc" : "#12151a";
  ctx.beginPath();
  ctx.arc(g.x, g.y, g.coreRadius, 0, Math.PI * 2);
  ctx.fill();

  // Geothermal ember / eruption blast glow
  const heat = ctx.createRadialGradient(g.x, g.y, 2, g.x, g.y, isErupting ? g.coreRadius + 18 : g.coreRadius);
  if (isErupting) {
    heat.addColorStop(0, "rgba(255, 255, 240, 0.95)");
    heat.addColorStop(0.55, "rgba(255, 168, 72, 0.72)");
    heat.addColorStop(1, "rgba(255, 96, 40, 0)");
  } else if (isWarning) {
    heat.addColorStop(0, `rgba(255, 130, 62, ${0.55 + pulse * 0.35})`);
    heat.addColorStop(1, "rgba(255, 80, 32, 0)");
  } else if (isRising) {
    heat.addColorStop(0, `rgba(255, 184, 88, ${0.38 + pulse * 0.18})`);
    heat.addColorStop(1, "rgba(255, 140, 56, 0)");
  } else {
    heat.addColorStop(0, `rgba(140, 190, 212, ${0.18 + pulse * 0.12})`);
    heat.addColorStop(1, "rgba(100, 150, 180, 0)");
  }
  ctx.fillStyle = heat;
  ctx.beginPath();
  ctx.arc(g.x, g.y, isErupting ? g.coreRadius + 18 : g.coreRadius, 0, Math.PI * 2);
  ctx.fill();

  // Iron grate rim + crossbars
  ctx.strokeStyle = isErupting ? "#fff2c2" : isWarning ? "#ff8f5c" : isRising ? "#b88a50" : "#5c5347";
  ctx.lineWidth = isWarning || isErupting ? 3 : 2.5;
  ctx.beginPath();
  ctx.arc(g.x, g.y, g.coreRadius, 0, Math.PI * 2);
  ctx.stroke();

  if (!isErupting) {
    ctx.strokeStyle = "#3c3630";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.x - g.coreRadius + 4, g.y);
    ctx.lineTo(g.x + g.coreRadius - 4, g.y);
    ctx.moveTo(g.x, g.y - g.coreRadius + 4);
    ctx.lineTo(g.x, g.y + g.coreRadius - 4);
    ctx.stroke();
  }

  // Small marker label
  ctx.fillStyle = isErupting ? "#ffe6a6" : isWarning ? "#ffab80" : "rgba(182, 206, 218, 0.72)";
  ctx.font = "11px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "center";
  ctx.fillText(isErupting ? `${g.id} BLAST` : g.id, g.x, g.y + g.coreRadius + 14);
  ctx.textAlign = "left";
}

function drawRoomFloor(room) {
  const isZero = room.friction === "zero";

  // Base walkable stone (warm rough stone for high friction, cool glassy slate for zero)
  ctx.fillStyle = isZero ? "#1b2c36" : "#2b2926";
  ctx.fillRect(room.x, room.y, room.w, room.h);

  // Subtle tile / surface pattern cues
  ctx.strokeStyle = isZero ? "rgba(130, 210, 238, 0.08)" : "rgba(255, 224, 180, 0.045)";
  ctx.lineWidth = 1;
  const tile = 48;
  ctx.beginPath();
  for (let x = room.x + tile; x < room.x + room.w; x += tile) {
    ctx.moveTo(x, room.y);
    ctx.lineTo(x, room.y + room.h);
  }
  for (let y = room.y + tile; y < room.y + room.h; y += tile) {
    ctx.moveTo(room.x, y);
    ctx.lineTo(room.x + room.w, y);
  }
  ctx.stroke();

  // Diagonal ice/condensate sheen bands on zero-friction rooms
  if (isZero) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(room.x, room.y, room.w, room.h);
    ctx.clip();
    ctx.strokeStyle = "rgba(162, 224, 245, 0.10)";
    ctx.lineWidth = 14;
    ctx.beginPath();
    for (let sx = room.x - room.h; sx < room.x + room.w + room.h; sx += 96) {
      ctx.moveTo(sx, room.y);
      ctx.lineTo(sx + room.h * 0.55, room.y + room.h);
    }
    ctx.stroke();
    ctx.restore();
  }

  // Crisp stone boundary bevel (cool cyan vs warm bronze)
  ctx.strokeStyle = isZero ? "#5a9eb8" : "#6b5a44";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(room.x, room.y, room.w, room.h);

  // Room nameplate + friction badge
  if (room.label) {
    ctx.fillStyle = isZero ? "rgba(162, 224, 245, 0.55)" : "rgba(216, 194, 152, 0.42)";
    ctx.font = "bold 11px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(
      `${room.label.toUpperCase()}  [${isZero ? "ZERO FRICTION" : "HIGH FRICTION"}]`,
      room.x + 12,
      room.y + 20
    );
  }
}

function drawChimePipes() {
  for (const bell of state.bells) {
    const gate = state.gates.find((g) => g.id === bell.gateId);
    if (!gate) continue;

    const gx = gate.x + gate.w / 2;
    const gy = gate.y + gate.h / 2;

    ctx.strokeStyle = bell.rung ? "rgba(235, 194, 112, 0.72)" : "rgba(116, 98, 70, 0.42)";
    ctx.lineWidth = bell.rung ? 4 : 2.5;
    ctx.beginPath();
    ctx.moveTo(bell.x, bell.y);
    ctx.lineTo(bell.x, gy);
    ctx.lineTo(gx, gy);
    ctx.stroke();
  }
}

function drawGate(gate) {
  const isNearby = state.nearbyGateId === gate.id;
  const total = gate.chordSequence.length;
  const inProgress = !gate.open && gate.progress > 0;
  const cx = gate.x + gate.w / 2;

  if (gate.open) {
    // State 3: Unlocked — recessed open floor track
    ctx.fillStyle = "rgba(232, 196, 122, 0.14)";
    ctx.fillRect(gate.x, gate.y, gate.w, gate.h);
    ctx.strokeStyle = isNearby
      ? "rgba(245, 214, 148, 0.9)"
      : "rgba(232, 196, 122, 0.5)";
    ctx.lineWidth = 2;
    ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);
  } else {
    // State 1 (Locked) vs State 2 (Chord-in-progress)
    ctx.fillStyle = inProgress ? "#4a3c24" : "#3a2923";
    ctx.fillRect(gate.x, gate.y, gate.w, gate.h);

    ctx.strokeStyle = inProgress
      ? "#ffd97d"
      : isNearby
        ? "#ffd2a6"
        : "#c9855c";
    ctx.lineWidth = inProgress || isNearby ? 3 : 2;
    ctx.strokeRect(gate.x, gate.y, gate.w, gate.h);

    // Vertical acoustic bars
    ctx.strokeStyle = inProgress ? "#ffe6a6" : "#e0a57c";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = gate.x + 8; x < gate.x + gate.w - 4; x += 8) {
      ctx.moveTo(x, gate.y + 6);
      ctx.lineTo(x, gate.y + gate.h - 6);
    }
    ctx.stroke();

    // Small chord-progress pips centered below the gate
    const dotSpacing = 10;
    const startX = cx - ((total - 1) * dotSpacing) / 2;
    for (let i = 0; i < total; i += 1) {
      ctx.fillStyle = i < gate.progress ? "#ffd97d" : "rgba(200, 175, 140, 0.28)";
      ctx.beginPath();
      ctx.arc(startX + i * dotSpacing, gate.y + gate.h + 10, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compact lock cue when nearby or actively progressing
    if (isNearby || inProgress) {
      ctx.fillStyle = inProgress ? "#ffe6a6" : "#f2cfb3";
      ctx.font = "11px ui-monospace, SFMono-Regular, monospace";
      ctx.textAlign = "center";
      ctx.fillText(
        inProgress
          ? `Playing ${gate.progress}/${total}: ${gate.chordSequence.join(" › ")}`
          : `Locked: ${gate.chordSequence.join(" › ")}`,
        cx,
        gate.y - 8
      );
      ctx.textAlign = "left";
    }
  }
}

function drawBell(bell) {
  const inRange = isBellInRange(bell);
  const hovered = mouse.hoveredBellId === bell.id;
  const isNext = !state.chord.complete && state.chord.sequence[state.chord.index] === bell.id;
  const swingOffset = Math.sin(state.elapsed * 22) * bell.swing * 5;
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 5);

  // Tuned pipe height scale by note pitch
  const pipeScale =
    bell.note === "low" ? 1.0 :
    bell.note === "mid" ? 0.82 :
    bell.note === "high" ? 0.66 : 0.54;

  // --- Interaction Range / Next-Target Halo ---
  if (isNext && !bell.rung) {
    ctx.strokeStyle = `rgba(245, 208, 126, ${0.28 + pulse * 0.45})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bell.x, bell.y, bell.radius + 14 + pulse * 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (inRange) {
    ctx.fillStyle = hovered
      ? "rgba(255, 224, 148, 0.14)"
      : "rgba(235, 198, 128, 0.08)";
    ctx.beginPath();
    ctx.arc(bell.x, bell.y, bell.radius + 16, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = hovered
      ? "rgba(255, 224, 148, 0.95)"
      : "rgba(235, 198, 128, 0.65)";
    ctx.lineWidth = hovered ? 3 : 2;
    ctx.beginPath();
    ctx.arc(bell.x, bell.y, bell.radius + 16, 0, Math.PI * 2);
    ctx.stroke();
  }

  // --- Steam Vents flanking the rig base ---
  const ventY = bell.y + 4;
  for (const dir of [-1, 1]) {
    const vx = bell.x + dir * (bell.radius + 8);
    // Brass vent nozzle
    ctx.fillStyle = "#3c352d";
    ctx.fillRect(vx - 4, ventY - 4, 8, 8);
    ctx.strokeStyle = bell.rung ? "#e8c47a" : "#786954";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx - 4, ventY - 4, 8, 8);

    // Animated rising steam wisps
    const wispBoost = bell.swing > 0 ? 1.8 : 1.0;
    const drift = ((state.elapsed * 26 + (dir === 1 ? 0.5 : 0)) % 18);
    const alpha = (1 - drift / 18) * (bell.rung ? 0.55 : 0.32) * wispBoost;
    ctx.fillStyle = `rgba(182, 212, 228, ${Math.min(0.8, alpha)})`;
    ctx.beginPath();
    ctx.arc(vx + Math.sin(state.elapsed * 4 + dir) * 2, ventY - 6 - drift, 3 + drift * 0.12, 0, Math.PI * 2);
    ctx.fill();
  }

  // --- Rig Mounting Bar ---
  ctx.fillStyle = "#4b4135";
  ctx.fillRect(bell.x - 22, bell.y - bell.radius - 12, 44, 7);
  ctx.strokeStyle = "#8a7554";
  ctx.lineWidth = 1;
  ctx.strokeRect(bell.x - 22, bell.y - bell.radius - 12, 44, 7);

  // --- 3 Tuned Carillon Bells / Pipes ---
  const bellColor = bell.rung ? "#e8c47a" : isNext ? "#c9a257" : "#6c6252";
  const offsets = [-12, 0, 12];
  const heights = [18 * pipeScale, 24 * pipeScale, 15 * pipeScale];

  for (let i = 0; i < offsets.length; i += 1) {
    const bx = bell.x + offsets[i] + swingOffset * (i === 1 ? 1 : 0.7);
    const bh = heights[i];
    const by = bell.y - bell.radius - 5;

    ctx.fillStyle = bellColor;
    ctx.fillRect(bx - 4, by, 8, bh);
    ctx.strokeStyle = "#181a1f";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(bx - 4, by, 8, bh);
  }

  // --- Main Bell Core / Resonance Drum ---
  ctx.fillStyle = bellColor;
  ctx.beginPath();
  ctx.arc(bell.x + swingOffset * 0.6, bell.y + 2, bell.radius * 0.72, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#181a1f";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Bell ID label
  ctx.fillStyle = "#0c0d10";
  ctx.font = "bold 11px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(bell.id, bell.x + swingOffset * 0.6, bell.y + 2);

  // --- Strike Control (pull-rope & striker ring) ---
  const ropeTopY = bell.y + bell.radius * 0.72;
  const ropeBottomY = bell.y + bell.radius + 11;
  ctx.strokeStyle = inRange ? "#f5deb0" : "#b8a37e";
  ctx.lineWidth = inRange ? 2 : 1.5;
  ctx.beginPath();
  ctx.moveTo(bell.x + swingOffset * 0.6, ropeTopY);
  ctx.lineTo(bell.x + swingOffset * 1.2, ropeBottomY);
  ctx.stroke();

  // Striker handle ring
  ctx.fillStyle = inRange ? "#ffd98a" : "#786954";
  ctx.beginPath();
  ctx.arc(bell.x + swingOffset * 1.2, ropeBottomY + 2, inRange ? 4.5 : 3.5, 0, Math.PI * 2);
  ctx.fill();

  // Compact interact prompt when close enough
  if (inRange) {
    ctx.fillStyle = hovered ? "#ffe6ad" : "#f2dfb3";
    ctx.font = "bold 11px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(hovered ? "Click / E — Strike" : "In Range (E)", bell.x, bell.y - bell.radius - 24);
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function drawPlayer() {
  const p = state.player;

  // Player lantern glow (dim warm circle)
  const glow = ctx.createRadialGradient(p.x, p.y, 8, p.x, p.y, 138);
  glow.addColorStop(0, "rgba(235, 198, 128, 0.3)");
  glow.addColorStop(1, "rgba(235, 198, 128, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 138, 0, Math.PI * 2);
  ctx.fill();

  // Interaction range ring around the player
  ctx.save();
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = "rgba(232, 210, 162, 0.36)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.interactRange, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Soft shadow underneath player
  ctx.fillStyle = "rgba(0, 0, 0, 0.35)";
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 8, p.radius, p.radius * 0.65, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cloak / shoulders
  ctx.fillStyle = "#3f5361";
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#d8c8a8";
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hood / head
  ctx.fillStyle = "#e8d2a2";
  ctx.beginPath();
  ctx.arc(p.x, p.y - 2, p.radius * 0.52, 0, Math.PI * 2);
  ctx.fill();

  // Held lantern dot pointing in facing direction
  const lx = p.x + p.facing.x * (p.radius + 4);
  const ly = p.y + p.facing.y * (p.radius + 4);
  ctx.fillStyle = "#ffd98a";
  ctx.beginPath();
  ctx.arc(lx, ly, 4, 0, Math.PI * 2);
  ctx.fill();
}

function getLevel1Instruction() {
  if (state.levelIndex !== 0) {
    return null;
  }

  const r1 = state.bells[0];
  const gateA = state.gates[0];
  const inSanctuary = state.player.x > 652;

  if (!state.hasMoved && r1 && !r1.rung) {
    return "Step 1/5 — Use WASD or Arrow keys to move.";
  }
  if (r1 && !r1.rung && !isBellInRange(r1)) {
    return "Step 2/5 — Approach carillon R1 until its outer ring lights up.";
  }
  if (r1 && !r1.rung && isBellInRange(r1)) {
    return "Step 3/5 — Strike R1 (Click, E, Space, or 1) to play the chord.";
  }
  if (gateA && gateA.open && !state.hasToggledFriction && !inSanctuary) {
    return "Step 4/5 — Press F to toggle room friction, or head to the open gate.";
  }
  if (gateA && gateA.open && !inSanctuary) {
    return "Step 5/5 — Walk east through GATE_A into the Glide Gallery.";
  }
  if (inSanctuary) {
    return "All set! Try F to feel glide vs grip, then press Enter for Level 2.";
  }
  return null;
}

function drawLevel1Instruction() {
  const text = getLevel1Instruction();
  if (!text) {
    return;
  }

  ctx.font = "bold 13px ui-monospace, SFMono-Regular, monospace";
  const padX = 18;
  const textWidth = ctx.measureText(text).width;
  const boxW = textWidth + padX * 2;
  const boxH = 34;
  const boxX = (WORLD_WIDTH - boxW) / 2;
  const boxY = WORLD_HEIGHT - 64;

  ctx.fillStyle = "rgba(12, 13, 16, 0.88)";
  ctx.fillRect(boxX, boxY, boxW, boxH);
  ctx.strokeStyle = "rgba(232, 196, 122, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.strokeRect(boxX, boxY, boxW, boxH);

  ctx.fillStyle = "#f2dfb3";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, WORLD_WIDTH / 2, boxY + boxH / 2);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function drawExit() {
  const exit = state.exit;
  if (!exit) return;

  const unlocked = state.levelCleared;
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * 4.5);

  // Soft outer glow when unlocked
  if (unlocked) {
    const glow = ctx.createRadialGradient(exit.x, exit.y, 6, exit.x, exit.y, exit.radius + 32);
    glow.addColorStop(0, `rgba(245, 214, 128, ${0.32 + pulse * 0.2})`);
    glow.addColorStop(1, "rgba(245, 214, 128, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(exit.x, exit.y, exit.radius + 32, 0, Math.PI * 2);
    ctx.fill();
  }

  // Floor seal medallion
  ctx.fillStyle = unlocked ? "rgba(232, 196, 122, 0.24)" : "rgba(70, 62, 50, 0.25)";
  ctx.beginPath();
  ctx.arc(exit.x, exit.y, exit.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = unlocked ? "#ffd97d" : "#6c6252";
  ctx.lineWidth = unlocked ? 3 : 2;
  ctx.beginPath();
  ctx.arc(exit.x, exit.y, exit.radius, 0, Math.PI * 2);
  ctx.stroke();

  // Inner concentric ring
  ctx.strokeStyle = unlocked ? "rgba(255, 232, 170, 0.7)" : "rgba(120, 108, 92, 0.45)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(exit.x, exit.y, exit.radius * 0.62, 0, Math.PI * 2);
  ctx.stroke();

  // Label
  ctx.fillStyle = unlocked ? "#ffe8a6" : "rgba(182, 168, 142, 0.55)";
  ctx.font = "bold 11px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(unlocked ? "EXIT" : "SEALED", exit.x, exit.y);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function drawEruptionRouteCues() {
  if (!state.pressure.cycleEnabled) return;
  const tier = state.pressure.tier;
  if (tier !== "warning" && tier !== "eruption") return;

  const bridge = state.rooms.find((r) => r.id === "bridge");
  if (!bridge) return;

  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * (tier === "eruption" ? 18 : 12));
  const cx = bridge.x + bridge.w / 2;
  const cy = bridge.y + bridge.h / 2;

  // Threatened / blocked central bridge overlay
  ctx.fillStyle =
    tier === "eruption"
      ? "rgba(255, 138, 72, 0.72)"
      : `rgba(255, 152, 84, ${0.18 + pulse * 0.22})`;
  ctx.fillRect(bridge.x, bridge.y, bridge.w, bridge.h);

  ctx.strokeStyle = tier === "eruption" ? "#fff0c2" : "#ff8f5c";
  ctx.lineWidth = tier === "eruption" ? 3 : 2;
  ctx.strokeRect(bridge.x, bridge.y, bridge.w, bridge.h);

  ctx.fillStyle = tier === "eruption" ? "#0c0d10" : "#ffd6b8";
  ctx.font = "bold 10px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(
    tier === "eruption" ? "BLOCKED" : "SEALING",
    cx,
    cy
  );

  // Subtle green-tinted safe-alternative indicators on open perimeter gates
  for (const gate of state.gates) {
    if (gate.open) {
      ctx.strokeStyle = "rgba(128, 224, 168, 0.75)";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(gate.x - 2, gate.y - 2, gate.w + 4, gate.h + 4);
      ctx.fillStyle = "rgba(162, 240, 192, 0.9)";
      ctx.font = "bold 10px ui-monospace, SFMono-Regular, monospace";
      ctx.fillText("SAFE", gate.x + gate.w / 2, gate.y - 8);
    }
  }

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
}

function drawLoseOverlay() {
  if (state.phase !== "lost") return;

  ctx.fillStyle = "rgba(12, 8, 8, 0.76)";
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  const cardW = 420;
  const cardH = 180;
  const cardX = (WORLD_WIDTH - cardW) / 2;
  const cardY = (WORLD_HEIGHT - cardH) / 2;

  ctx.fillStyle = "#1c1616";
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = "#f08a6c";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ff9a76";
  ctx.font = "bold 28px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(
    state.loseReason === "scalded" ? "SCALDED" : "LOST",
    WORLD_WIDTH / 2,
    cardY + 62
  );

  ctx.fillStyle = "rgba(232, 212, 196, 0.85)";
  ctx.font = "14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("Caught in an active eruption route", WORLD_WIDTH / 2, cardY + 98);

  ctx.fillStyle = "#ffd6c2";
  ctx.font = "bold 14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("R / Enter / Space  —  Instant Restart", WORLD_WIDTH / 2, cardY + 142);
  ctx.textAlign = "left";
}

function drawWinOverlay() {
  if (state.phase !== "won") return;

  const hasNext = state.levelIndex < LEVELS.length - 1;

  // Dim backdrop
  ctx.fillStyle = "rgba(10, 12, 15, 0.72)";
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

  // Card
  const cardW = 460;
  const cardH = 210;
  const cardX = (WORLD_WIDTH - cardW) / 2;
  const cardY = (WORLD_HEIGHT - cardH) / 2;

  ctx.fillStyle = "#181c22";
  ctx.fillRect(cardX, cardY, cardW, cardH);
  ctx.strokeStyle = "#e8c47a";
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cardX, cardY, cardW, cardH);

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffd97d";
  ctx.font = "bold 26px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(
    hasNext ? `LEVEL ${state.levelId} CLEARED` : "BASIN CLEARED",
    WORLD_WIDTH / 2,
    cardY + 58
  );

  ctx.fillStyle = "rgba(216, 200, 168, 0.85)";
  ctx.font = "14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(
    `Time: ${state.elapsed.toFixed(1)}s  ·  Strikes: ${state.strikeHistory.length}`,
    WORLD_WIDTH / 2,
    cardY + 96
  );

  ctx.fillStyle = "#f2dfb3";
  ctx.font = "bold 14px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(
    hasNext ? "ENTER  —  Continue to Level 2" : "ENTER  —  Play Again",
    WORLD_WIDTH / 2,
    cardY + 142
  );

  ctx.fillStyle = "rgba(182, 168, 142, 0.8)";
  ctx.font = "13px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText("R  —  Instant Restart", WORLD_WIDTH / 2, cardY + 172);
  ctx.textAlign = "left";
}

function drawAmbientSteam() {
  const tier = state.pressure.cycleEnabled ? state.pressure.tier : "recovery";
  const count = tier === "eruption" ? 12 : tier === "warning" ? 8 : 5;
  const speed = tier === "eruption" ? 42 : 18;
  const alphaBase = tier === "eruption" ? 0.08 : tier === "warning" ? 0.055 : 0.035;

  for (let i = 0; i < count; i += 1) {
    const x = ((i * 197 + state.elapsed * speed * (i % 2 === 0 ? 1 : -0.7)) % (WORLD_WIDTH + 200)) - 100;
    const y = HUD_HEIGHT + 60 + ((i * 131 + Math.sin(state.elapsed * 0.6 + i) * 35) % (WORLD_HEIGHT - HUD_HEIGHT - 100));
    const radius = 64 + (i % 3) * 28;
    const grad = ctx.createRadialGradient(x, y, 8, x, y, radius);
    grad.addColorStop(0, `rgba(182, 208, 224, ${alphaBase})`);
    grad.addColorStop(1, "rgba(182, 208, 224, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawVignette() {
  const tier = state.pressure.cycleEnabled ? state.pressure.tier : "recovery";
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsed * (tier === "warning" ? 8 : 2.2));
  const edgeAlpha =
    tier === "eruption"
      ? 0.52
      : tier === "warning"
        ? 0.42 + pulse * 0.08
        : 0.36;

  const vignette = ctx.createRadialGradient(
    WORLD_WIDTH / 2,
    WORLD_HEIGHT / 2 + 16,
    260,
    WORLD_WIDTH / 2,
    WORLD_HEIGHT / 2 + 16,
    760
  );
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, `rgba(6, 7, 10, ${edgeAlpha})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, HUD_HEIGHT - 8, WORLD_WIDTH, WORLD_HEIGHT - (HUD_HEIGHT - 8));
}

function draw() {
  const isErupting = state.pressure.cycleEnabled && state.pressure.tier === "eruption";
  const isWarning = state.pressure.cycleEnabled && state.pressure.tier === "warning";
  const shakeMag = isErupting ? 2.5 : isWarning ? 0.8 : 0;
  const shakeX = shakeMag ? (Math.random() - 0.5) * shakeMag * 2 : 0;
  const shakeY = shakeMag ? (Math.random() - 0.5) * shakeMag * 2 : 0;

  ctx.save();
  ctx.translate(shakeX, shakeY);

  // Void / outer basalt backdrop
  ctx.fillStyle = "#0c0d10";
  ctx.fillRect(-6, -6, WORLD_WIDTH + 12, WORLD_HEIGHT + 12);

  // Inner geothermal basin pit (below reserved HUD strip)
  ctx.fillStyle = "#15191f";
  ctx.fillRect(24, HUD_HEIGHT, WORLD_WIDTH - 48, WORLD_HEIGHT - HUD_HEIGHT - 20);

  // Walkable rooms & carved tile seams
  for (const room of state.rooms) {
    drawRoomFloor(room);
  }

  // Dynamic route warning / blocked bridge & safe-gate cues (Level 2+)
  drawEruptionRouteCues();

  // Diegetic brass pipes linking bells to gates
  drawChimePipes();

  // Geysers (outer steam ring + inner iron grate)
  for (const geyser of state.geysers) {
    drawGeyser(geyser);
  }

  // Acoustic gates
  for (const gate of state.gates) {
    drawGate(gate);
  }

  // Exit resonance seal
  drawExit();

  // Expanding sound ripples
  for (const r of state.ripples) {
    const rgb = r.color || "235, 198, 128";
    ctx.strokeStyle = `rgba(${rgb}, ${r.alpha * 0.72})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Carillon bells
  for (const bell of state.bells) {
    drawBell(bell);
  }

  // Floating note feedback above struck bells
  ctx.font = "bold 13px ui-monospace, SFMono-Regular, monospace";
  ctx.textAlign = "center";
  for (const fn of state.floatingNotes) {
    ctx.globalAlpha = Math.max(0, fn.timer / fn.maxTimer);
    ctx.fillStyle = fn.color;
    ctx.fillText(fn.text, fn.x, fn.y);
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = "left";

  // Player & lantern
  drawPlayer();

  // Drifting ambient steam & restrained edge vignette (keeps center crisp)
  drawAmbientSteam();
  drawVignette();

  ctx.restore();

  // Contextual starter instructions (Level 1 only)
  drawLevel1Instruction();

  // Reserved top HUD bar background (clean separation from the playable basin)
  ctx.fillStyle = "rgba(12, 13, 16, 0.92)";
  ctx.fillRect(0, 0, WORLD_WIDTH, HUD_HEIGHT - 8);
  ctx.strokeStyle = "#3a352d";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, HUD_HEIGHT - 8);
  ctx.lineTo(WORLD_WIDTH, HUD_HEIGHT - 8);
  ctx.stroke();

  // Structured HUD bar
  const noteText = state.lastNote
    ? `${state.lastNote.bellId} (${state.lastNote.label})`
    : "—";
  const historyText = state.strikeHistory.length
    ? state.strikeHistory.map((s) => s.label).join(" › ")
    : "—";
  const openGates = state.gates.filter((g) => g.open).length;
  const chordPips = state.chord.sequence
    .map((_, i) => (i < state.chord.index ? "●" : "○"))
    .join(" ");
  const isZero = state.friction.mode === "zero";
  const frictionLabel = isZero ? "ZERO" : "HIGH";
  const objectiveText = state.levelCleared
    ? "OBJECTIVE: Reach the EXIT seal"
    : state.levelIndex === 0
      ? "OBJECTIVE: Ring R1 to unlock GATE_A"
      : `OBJECTIVE: Unlock acoustic gates (${openGates}/${state.gates.length})`;

  ctx.fillStyle = "rgba(232, 214, 176, 0.92)";
  ctx.font = "bold 13px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(
    `LVL ${state.levelId}: ${state.levelName.toUpperCase()}  |  GATES ${openGates}/${state.gates.length}  |  CHORD ${chordPips}  |  NOTE: ${noteText}`,
    24,
    22
  );

  // Colored room friction pill
  ctx.fillStyle = isZero ? "#8cdaf5" : "#e8c47a";
  ctx.font = "bold 12px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(`FRICTION: ${frictionLabel}`, 760, 22);

  // Sound state badge
  ctx.fillStyle = audio.enabled ? "rgba(216, 200, 168, 0.65)" : "rgba(240, 148, 122, 0.78)";
  ctx.font = "11px ui-monospace, SFMono-Regular, monospace";
  ctx.fillText(audio.enabled ? "[M] SFX ON" : "[M] MUTED", 920, 22);

  // Secondary line: live feedback when active, otherwise clear dynamic objective
  if (state.feedback) {
    ctx.fillStyle = state.feedback.kind === "warn" ? "#f0a084" : "#e8d29a";
    ctx.font = "11px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(state.feedback.text, 24, 40);
  } else {
    ctx.fillStyle = "rgba(216, 200, 168, 0.72)";
    ctx.font = "11px ui-monospace, SFMono-Regular, monospace";
    ctx.fillText(`${objectiveText}   ·   RECENT: ${historyText}   ·   R Restart`, 24, 40);
  }

  // Right-side timed pressure gauge (Level 2+)
  if (state.pressure.cycleEnabled) {
    const barW = 150;
    const barH = 10;
    const barX = WORLD_WIDTH - barW - 24;
    const barY = 14;
    const ratio = Math.max(0, Math.min(1, state.pressure.current / state.pressure.max));
    const color =
      state.pressure.tier === "eruption" ? "#fff0b3" :
      state.pressure.tier === "warning" ? "#ff8454" :
      state.pressure.tier === "rising" ? "#e8b45a" : "#6ca4bc";

    ctx.fillStyle = "#262b33";
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = color;
    ctx.fillRect(barX, barY, barW * ratio, barH);
    ctx.strokeStyle = "#5c5242";
    ctx.lineWidth = 1;
    ctx.strokeRect(barX, barY, barW, barH);

    ctx.fillStyle = color;
    ctx.font = "bold 11px ui-monospace, SFMono-Regular, monospace";
    ctx.textAlign = "right";
    ctx.fillText(
      `${state.pressure.tier.toUpperCase()}  ${state.pressure.phaseRemaining.toFixed(1)}s`,
      WORLD_WIDTH - 24,
      39
    );
    ctx.textAlign = "left";
  }

  // Win / lose state overlays
  drawWinOverlay();
  drawLoseOverlay();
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
