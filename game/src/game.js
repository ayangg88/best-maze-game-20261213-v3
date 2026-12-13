// PRISM KEEP — the shifting crystal maze.
// Game state and the main loop: smooth hero movement with wall collision,
// ice sliding, lava burns, keys and doors, switches and timed gates,
// portals, sentinel chases, hearts, a timed + counted run, and the
// deterministic ?shot= staging states used for the screenshots.

import { buildLevelMaze, findClickPath, isWalkableTile, makeSeededRandom } from './maze-generator.js';
import { LEVELS, levelForIndex, starRatingForRun, scoreForRun } from './levels-and-biomes.js';
import { createSentinel, updateSentinel, sentinelTouchesHero } from './sentinels.js';
import { cameraForHero, drawMazeWorld, VIEW } from './renderer.js';
import { drawTopHud, drawSidePanel, drawStartScreen, drawPauseScreen, drawWinScreen, drawLoseScreen } from './hud.js';
import { revealAroundHero } from './minimap.js';
import { createInput, pointInButton } from './input.js';
import { PrismAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusLine = document.getElementById('status');
const audio = new PrismAudio();
const query = new URLSearchParams(location.search);
const seed = Number(query.get('seed')) || 7;
const shotMode = query.get('shot');

const state = {
  mode: 'start', // start | playing | paused | win | lose
  level: LEVELS[0],
  maze: null,
  hero: { x: 1.5, y: 1.5, vx: 0, vy: 0, invulnerable: 0, lastCell: '1,1' },
  sentinels: [],
  floorCells: [],
  gemsLeft: [],
  gemsTaken: 0,
  gemsTotal: 0,
  hearts: 3,
  hasKey: false,
  gatesOpen: false,
  gateTimer: 0,
  elapsed: 0,
  moves: 0,
  score: 0,
  explored: new Set(),
  trail: new Set(),
  clickPath: [],
  particles: [],
  message: '',
  messageTimer: 0,
  muted: false,
  camera: { x: 0, y: 0 },
  levelButtons: [],
  startButton: null,
  winStars: 0,
  winAt: 0,
  portalCooldown: 0,
  stepTimer: 0,
  random: makeSeededRandom(seed * 31 + 7),
};

function announce(text) {
  statusLine.textContent = text;
}

function showMessage(text) {
  state.message = text;
  state.messageTimer = 3.2;
}

function burstParticles(cellX, cellY, color, count = 16) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 40 + Math.random() * 130;
    state.particles.push({
      worldX: cellX, worldY: cellY,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 40,
      life: 0.7, maxLife: 0.7, size: 2.5 + Math.random() * 3.5, color,
      screenX: 0, screenY: 0,
    });
  }
}

function loadLevel(levelIndex) {
  state.level = levelForIndex(levelIndex);
  state.maze = buildLevelMaze(state.level, seed + levelIndex * 101);
  // Static whole-maze camera: sets VIEW.cell for this maze size and the
  // letterbox offsets click-to-walk maps through, before the first frame.
  state.camera = cameraForHero(state);
  state.hero = {
    x: state.maze.start[0] + 0.5, y: state.maze.start[1] + 0.5,
    vx: 0, vy: 0, invulnerable: 0, lastCell: state.maze.start.join(','),
  };
  state.floorCells = [];
  for (let y = 0; y < state.maze.height; y++)
    for (let x = 0; x < state.maze.width; x++)
      if (state.maze.grid[y][x] !== '#') state.floorCells.push([x, y]);
  state.sentinels = state.maze.sentinelSpawns.map((spawn, i) =>
    createSentinel(spawn, state.level,
      state.level.mechanic === 'darkness' && i === 0));
  if (state.level.mechanic === 'darkness' && state.sentinels.length) {
    // The Crown Sentinel starts near the exit it guards.
    const boss = state.sentinels[0];
    const nearExit = state.floorCells
      .filter(([x, y]) => Math.abs(x - state.maze.exit[0]) + Math.abs(y - state.maze.exit[1]) <= 3)
      .sort((a, b) => (Math.abs(b[0] - state.maze.exit[0]) + Math.abs(b[1] - state.maze.exit[1])) -
        (Math.abs(a[0] - state.maze.exit[0]) + Math.abs(a[1] - state.maze.exit[1])))[0];
    if (nearExit) { boss.x = nearExit[0] + 0.5; boss.y = nearExit[1] + 0.5; }
  }
  state.gemsLeft = state.maze.gems.slice();
  state.gemsTaken = 0;
  state.gemsTotal = state.maze.gems.length;
  state.hearts = 3;
  state.hasKey = false;
  state.gatesOpen = false;
  state.gateTimer = 0;
  state.elapsed = 0;
  state.moves = 0;
  state.score = 0;
  state.explored = new Set();
  state.trail = new Set([state.maze.start.join(',')]);
  state.clickPath = [];
  state.particles = [];
  state.portalCooldown = 0;
  revealAroundHero(state);
  announce('Level ' + (state.level.index + 1) + ': ' + state.level.name + '. ' + state.level.lesson);
}

function startRun(levelIndex = state.level.index) {
  loadLevel(levelIndex);
  state.mode = 'playing';
  showMessage('Find the golden key! 🔑');
  audio.ensureContext();
  audio.playClick();
}

function tileAt(cellX, cellY) {
  return state.maze.grid[cellY]?.[cellX] ?? '#';
}

function heroCollides(x, y) {
  const radius = 0.3;
  for (const [cornerX, cornerY] of [
    [x - radius, y - radius], [x + radius, y - radius],
    [x - radius, y + radius], [x + radius, y + radius],
  ]) {
    const tile = tileAt(Math.floor(cornerX), Math.floor(cornerY));
    if (!isWalkableTile(tile, state.gatesOpen, state.hasKey)) return true;
  }
  return false;
}

function moveHero(dt, steer) {
  const hero = state.hero;
  const tile = tileAt(Math.floor(hero.x), Math.floor(hero.y));
  const onIce = tile === 'I';
  const topSpeed = 3.6; // cells per second
  if (steer.x || steer.y) {
    const grip = onIce ? 2.2 : 14;
    hero.vx += (steer.x * topSpeed - hero.vx) * Math.min(1, grip * dt);
    hero.vy += (steer.y * topSpeed - hero.vy) * Math.min(1, grip * dt);
  } else if (state.clickPath.length) {
    const [wayX, wayY] = state.clickPath[0];
    const dx = wayX + 0.5 - hero.x, dy = wayY + 0.5 - hero.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 0.09) state.clickPath.shift();
    else {
      hero.vx = (dx / distance) * topSpeed * 0.92;
      hero.vy = (dy / distance) * topSpeed * 0.92;
    }
  } else {
    const friction = onIce ? 0.55 : 10;
    hero.vx -= hero.vx * Math.min(1, friction * dt);
    hero.vy -= hero.vy * Math.min(1, friction * dt);
    if (Math.abs(hero.vx) < 0.02) hero.vx = 0;
    if (Math.abs(hero.vy) < 0.02) hero.vy = 0;
  }
  if (onIce && Math.hypot(hero.vx, hero.vy) > 1.4 && Math.random() < 0.5) {
    burstParticles(hero.x, hero.y + 0.3, '#bdf1ff', 1);
  }
  const nextX = hero.x + hero.vx * dt;
  if (!heroCollides(nextX, hero.y)) hero.x = nextX; else hero.vx = 0;
  const nextY = hero.y + hero.vy * dt;
  if (!heroCollides(hero.x, nextY)) hero.y = nextY; else hero.vy = 0;

  const cellKey = Math.floor(hero.x) + ',' + Math.floor(hero.y);
  if (cellKey !== hero.lastCell) {
    hero.lastCell = cellKey;
    state.moves++;
    state.trail.add(cellKey);
    revealAroundHero(state);
    state.stepTimer -= 1;
    if (state.stepTimer <= 0) { audio.playStep(); state.stepTimer = 2; }
    onEnterCell(Math.floor(hero.x), Math.floor(hero.y));
  }
}

function hurtHero(fromX, fromY, reason) {
  const hero = state.hero;
  if (hero.invulnerable > 0 || state.mode !== 'playing') return;
  state.hearts--;
  hero.invulnerable = 1.6;
  const dx = hero.x - fromX, dy = hero.y - fromY;
  const length = Math.hypot(dx, dy) || 1;
  hero.vx = (dx / length) * 5;
  hero.vy = (dy / length) * 5;
  state.clickPath = [];
  burstParticles(hero.x, hero.y, '#ff4d6d', 20);
  audio.playHurt();
  showMessage(reason);
  announce(reason + ' Hearts left: ' + state.hearts);
  if (state.hearts <= 0) {
    state.mode = 'lose';
    audio.playLose();
  }
}

function onEnterCell(cellX, cellY) {
  const tile = tileAt(cellX, cellY);
  // Gem pickup.
  const gemIndex = state.gemsLeft.findIndex(([gx, gy]) => gx === cellX && gy === cellY);
  if (gemIndex >= 0) {
    state.gemsLeft.splice(gemIndex, 1);
    state.gemsTaken++;
    state.score += 150;
    burstParticles(cellX + 0.5, cellY + 0.5, state.level.palette.crystal, 14);
    audio.playGem();
    showMessage('💎 Gem! ' + state.gemsTaken + '/' + state.gemsTotal);
  }
  // Golden key.
  if (!state.hasKey && cellX === state.maze.key[0] && cellY === state.maze.key[1]) {
    state.hasKey = true;
    state.score += 300;
    burstParticles(cellX + 0.5, cellY + 0.5, '#ffd23e', 26);
    audio.playKey();
    showMessage('🔑 Key held — the EXIT is open!');
    announce('Golden key collected. Reach the exit portal.');
  }
  // Switch opens the gate (timed in the Magma Depths).
  if (state.maze.switchCell && cellX === state.maze.switchCell[0] && cellY === state.maze.switchCell[1]
      && !state.gatesOpen) {
    state.gatesOpen = true;
    state.gateTimer = state.level.mechanic === 'timed-gate' ? 12 : 0;
    state.score += 200;
    burstParticles(cellX + 0.5, cellY + 0.5, '#3dff8e', 18);
    audio.playSwitch();
    audio.playDoor();
    showMessage(state.level.mechanic === 'timed-gate'
      ? '⏱ Magma gate open — 12 seconds!' : '🌿 Vine gate dropped!');
  }
  // Portals swap the hero between the two rings.
  if (state.portalCooldown <= 0 && state.maze.portals.length === 2) {
    const portalIndex = state.maze.portals.findIndex(([px, py]) => px === cellX && py === cellY);
    if (portalIndex >= 0) {
      const [destX, destY] = state.maze.portals[1 - portalIndex];
      burstParticles(state.hero.x, state.hero.y, '#c77dff', 22);
      state.hero.x = destX + 0.5;
      state.hero.y = destY + 0.5;
      state.hero.vx = 0;
      state.hero.vy = 0;
      state.clickPath = [];
      state.portalCooldown = 1.2;
      revealAroundHero(state);
      burstParticles(state.hero.x, state.hero.y, '#57d7ff', 22);
      audio.playPortal();
      showMessage('🌀 Portal shortcut!');
    }
  }
  if (tile === 'L') {
    hurtHero(cellX + 0.5, cellY + 0.5, '🌋 Lava burn! -1 heart');
  }
  // Exit portal.
  if (cellX === state.maze.exit[0] && cellY === state.maze.exit[1]) {
    if (state.hasKey) winLevel();
    else showMessage('🔒 Locked — find the golden key first!');
  }
}

function winLevel() {
  state.mode = 'win';
  state.winAt = performance.now() / 1000;
  state.winStars = starRatingForRun(state.moves, state.maze.par,
    state.gemsTaken, state.gemsTotal, state.hearts);
  state.score = scoreForRun(state.score + 500, state.gemsTaken,
    Math.floor(state.elapsed), state.moves, state.maze.par, state.hearts);
  burstParticles(state.hero.x, state.hero.y, '#3dff8e', 40);
  burstParticles(state.hero.x, state.hero.y, '#ffd23e', 30);
  audio.playWin();
  announce('You escaped ' + state.level.name + ' with ' + state.winStars + ' stars. Score ' + state.score);
}

function updatePlaying(dt) {
  state.elapsed += dt;
  if (state.hero.invulnerable > 0) state.hero.invulnerable -= dt;
  if (state.portalCooldown > 0) state.portalCooldown -= dt;
  if (state.level.mechanic === 'timed-gate' && state.gatesOpen) {
    state.gateTimer -= dt;
    if (state.gateTimer <= 0) {
      state.gatesOpen = false;
      showMessage('⏱ The magma gate slammed shut!');
      audio.playDoor();
    }
  }
  moveHero(dt, input.steeringVector());
  for (const sentinel of state.sentinels) {
    const wasChasing = sentinel.mode === 'chase';
    updateSentinel(state, sentinel, dt, state.random);
    if (!wasChasing && sentinel.mode === 'chase') audio.playAlarm();
    if (sentinelTouchesHero(state, sentinel)) {
      hurtHero(sentinel.x, sentinel.y,
        sentinel.isBoss ? '👑 The Crown Sentinel struck! -1 heart' : '👁 Sentinel hit! -1 heart');
    }
  }
}

function updateParticles(dt) {
  for (const particle of state.particles) {
    particle.life -= dt;
    particle.worldX += particle.vx * dt / VIEW.cell;
    particle.worldY += particle.vy * dt / VIEW.cell;
    particle.vy += 260 * dt;
    particle.screenX = (particle.worldX - state.camera.x) * VIEW.cell;
    particle.screenY = VIEW.hudHeight + (particle.worldY - state.camera.y) * VIEW.cell;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  // Ambient drifting motes keep every biome alive.
  if (Math.random() < 0.25) {
    state.particles.push({
      worldX: Math.random() * state.maze.width,
      worldY: Math.random() * state.maze.height,
      vx: (Math.random() - 0.5) * 18, vy: -12 - Math.random() * 18,
      life: 2.6, maxLife: 2.6, size: 1.6 + Math.random() * 2,
      color: state.level.palette.accent, screenX: 0, screenY: 0,
    });
  }
}

const input = createInput(canvas, {
  onSteer() {
    if (state.mode === 'playing') state.clickPath = [];
  },
  onPause() {
    if (state.mode === 'playing') state.mode = 'paused';
    else if (state.mode === 'paused') state.mode = 'playing';
  },
  onRestart() {
    if (state.mode !== 'start') startRun(state.level.index);
  },
  onMute() {
    state.muted = audio.toggleMute();
    showMessage(state.muted ? '🔇 Sound off' : '🔊 Sound on');
  },
  onConfirm() {
    audio.ensureContext();
    if (state.mode === 'start') startRun(state.level.index);
    else if (state.mode === 'paused') state.mode = 'playing';
    else if (state.mode === 'win') {
      startRun(state.level.index >= LEVELS.length - 1 ? 0 : state.level.index + 1);
    } else if (state.mode === 'lose') startRun(state.level.index);
  },
  onPointer(x, y) {
    audio.ensureContext();
    if (state.mode === 'start') {
      const levelButton = state.levelButtons.find((button) => pointInButton(button, x, y));
      if (levelButton) {
        loadLevel(levelButton.levelIndex);
        audio.playClick();
        return;
      }
      if (pointInButton(state.startButton, x, y)) startRun(state.level.index);
      return;
    }
    if (state.mode === 'win' || state.mode === 'lose') {
      if (pointInButton(state.startButton, x, y)) {
        startRun(state.mode === 'win' && state.level.index < LEVELS.length - 1
          ? state.level.index + 1 : state.mode === 'win' ? 0 : state.level.index);
      }
      return;
    }
    if (state.mode !== 'playing' || x >= VIEW.panelX || y < VIEW.hudHeight) return;
    // state.camera holds the letterbox offsets (in cells) and VIEW.cell the
    // fitted cell size, so this maps a click to the exact maze cell shown.
    const cellX = Math.floor(state.camera.x + x / VIEW.cell);
    const cellY = Math.floor(state.camera.y + (y - VIEW.hudHeight) / VIEW.cell);
    if (cellX < 0 || cellY < 0 || cellX >= state.maze.width || cellY >= state.maze.height) return;
    const path = findClickPath(state.maze.grid,
      Math.floor(state.hero.x), Math.floor(state.hero.y), cellX, cellY,
      state.gatesOpen, state.hasKey);
    if (path && path.length > 1) {
      state.clickPath = path.slice(1);
      audio.playClick();
    } else {
      showMessage('🚧 No path there yet — key or gate first!');
    }
  },
});

// ---- Deterministic screenshot staging (?shot=cover|frost|void|win) ----

function revealAlongSolution(fraction, radius = 2) {
  const solution = state.maze.solution;
  const count = Math.floor(solution.length * fraction);
  for (let i = 0; i < count; i++) {
    const [cx, cy] = solution[i];
    for (let y = cy - radius; y <= cy + radius; y++)
      for (let x = cx - radius; x <= cx + radius; x++)
        if (x >= 0 && y >= 0 && x < state.maze.width && y < state.maze.height) {
          state.explored.add(x + ',' + y);
        }
    state.trail.add(cx + ',' + cy);
  }
}

function placeHeroOnSolution(fraction) {
  const solution = state.maze.solution;
  const [cx, cy] = solution[Math.min(solution.length - 2, Math.floor(solution.length * fraction))];
  state.hero.x = cx + 0.5;
  state.hero.y = cy + 0.5;
  state.hero.vx = 1.6;
  state.hero.vy = 0.4;
  state.hero.lastCell = cx + ',' + cy;
  revealAroundHero(state);
  return [cx, cy];
}

function placeSentinelNear(heroCell, dx, dy, chasing = true, index = 0) {
  const sentinel = state.sentinels[index];
  if (!sentinel) return;
  // Find the nearest floor cell to the requested offset.
  let best = null, bestScore = Infinity;
  for (const [x, y] of state.floorCells) {
    const score = Math.abs(x - (heroCell[0] + dx)) + Math.abs(y - (heroCell[1] + dy));
    if (score < bestScore) { bestScore = score; best = [x, y]; }
  }
  sentinel.x = best[0] + 0.5;
  sentinel.y = best[1] + 0.5;
  sentinel.facing = Math.atan2(state.hero.y - sentinel.y, state.hero.x - sentinel.x);
  sentinel.mode = chasing ? 'chase' : 'patrol';
}

function stageShot(name) {
  if (name === 'cover') {
    loadLevel(0);
    state.mode = 'playing';
    // Hero mid-maze with a sentinel chasing: the whole keep is on screen, so
    // key, door, EXIT portal and both sentinels all share the cover frame.
    const heroCell = placeHeroOnSolution(0.52);
    revealAlongSolution(0.75);
    // Keep the key visible near the hero for the cover read.
    const keySpot = state.floorCells
      .filter(([x, y]) => Math.abs(x - heroCell[0]) + Math.abs(y - heroCell[1]) === 3)
      .sort((a, b) => b[0] - a[0])[0];
    if (keySpot) state.maze.key = keySpot;
    state.explored.add(state.maze.key.join(','));
    placeSentinelNear(heroCell, -3, 2);
    if (state.sentinels[1]) placeSentinelNear(heroCell, 4, -3, false, 1);
    state.elapsed = 47;
    state.moves = 38;
    state.score = 750;
    state.gemsTaken = 3;
    state.gemsLeft = state.gemsLeft.slice(3);
    showMessage('👁 A sentinel spotted you — run!');
    state.messageTimer = 99;
  } else if (name === 'frost') {
    loadLevel(1);
    state.mode = 'playing';
    // Hero mid-slide on the ice cell nearest the maze centre, so the hero,
    // portal ring and a chasing sentinel all sit inside the frame.
    const iceCell = state.maze.iceCells.slice().sort((a, b) =>
      (Math.abs(a[0] - state.maze.width / 2) + Math.abs(a[1] - state.maze.height / 2)) -
      (Math.abs(b[0] - state.maze.width / 2) + Math.abs(b[1] - state.maze.height / 2)))[0] || [5, 5];
    state.hero.x = iceCell[0] + 0.5;
    state.hero.y = iceCell[1] + 0.5;
    state.hero.vx = 3.2;
    state.hero.vy = 0.6;
    if (state.maze.portals.length) {
      const near = state.floorCells
        .filter(([x, y]) => Math.abs(x - iceCell[0]) + Math.abs(y - iceCell[1]) === 4)
        .sort((a, b) => b[0] - a[0])[0];
      if (near) state.maze.portals[0] = near;
    }
    revealAlongSolution(0.55);
    revealAroundHero(state, 4);
    state.hasKey = true;
    placeSentinelNear(iceCell, -4, -2);
    state.elapsed = 83;
    state.moves = 61;
    state.score = 1420;
    state.gemsTaken = 4;
    state.gemsLeft = state.gemsLeft.slice(4);
    showMessage('❄ Sliding on ice — portal ahead!');
    state.messageTimer = 99;
    burstParticles(state.hero.x, state.hero.y + 0.3, '#bdf1ff', 18);
  } else if (name === 'void') {
    loadLevel(4);
    state.mode = 'playing';
    const heroCell = placeHeroOnSolution(0.86);
    revealAlongSolution(1, 4);
    state.hasKey = true;
    // Boss sentinel looming in the lantern light.
    const boss = state.sentinels.find((s) => s.isBoss) || state.sentinels[0];
    if (boss) {
      const spot = state.floorCells
        .filter(([x, y]) => Math.abs(x - heroCell[0]) + Math.abs(y - heroCell[1]) === 3)
        .sort((a, b) => b[0] - a[0])[0];
      if (spot) { boss.x = spot[0] + 0.5; boss.y = spot[1] + 0.5; }
      boss.facing = Math.atan2(state.hero.y - boss.y, state.hero.x - boss.x);
      boss.mode = 'chase';
    }
    // Other sentinels patrol far away; the boss owns this frame.
    state.sentinels.forEach((sentinel, i) => {
      if (!sentinel.isBoss) placeSentinelNear(heroCell, -8 + i * 3, -6, false, i);
    });
    state.elapsed = 154;
    state.moves = state.maze.par + 17;
    state.score = 2960;
    state.gemsTaken = 7;
    state.gemsLeft = state.gemsLeft.slice(7);
    state.hearts = 2;
    showMessage('👑 Crown Sentinel ahead!');
    state.messageTimer = 99;
  } else if (name === 'win') {
    loadLevel(2);
    state.mode = 'playing';
    const heroCell = placeHeroOnSolution(0.97);
    void heroCell;
    revealAlongSolution(0.95);
    state.hasKey = true;
    state.gatesOpen = true;
    state.elapsed = 96;
    state.moves = Math.round(state.maze.par * 1.18);
    state.gemsTaken = 7;
    state.gemsLeft = state.gemsLeft.slice(7);
    state.score = 1100;
    winLevel();
    state.winAt = performance.now() / 1000 - 2; // stars fully popped
    showMessage('🏆 Verdant Ruins cleared!');
    state.messageTimer = 99;
  } else {
    loadLevel(0);
    state.mode = 'start';
  }
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  canvas.style.width = Math.floor(VIEW.width * scale) + 'px';
  canvas.style.height = Math.floor(VIEW.height * scale) + 'px';
  canvas.style.margin = Math.floor((window.innerHeight - VIEW.height * scale) / 2) + 'px auto';
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

if (shotMode) stageShot(shotMode);
else {
  loadLevel(0);
  state.mode = 'start';
}

let lastTimestamp = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  const time = now / 1000;
  if (state.mode === 'playing' && !shotMode) updatePlaying(dt);
  if (state.messageTimer > 0 && !shotMode) {
    state.messageTimer -= dt;
    if (state.messageTimer <= 0) state.message = '';
  }
  updateParticles(shotMode ? 0.016 : dt);
  ctx.fillStyle = '#070510';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawMazeWorld(ctx, state, time);
  drawTopHud(ctx, state);
  drawSidePanel(ctx, state);
  if (state.mode === 'start') drawStartScreen(ctx, state, time);
  else if (state.mode === 'paused') drawPauseScreen(ctx);
  else if (state.mode === 'win') drawWinScreen(ctx, state, time);
  else if (state.mode === 'lose') drawLoseScreen(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
