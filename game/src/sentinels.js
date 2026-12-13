// Crystal sentinels: they patrol the corridors on BFS routes, and when the
// hero crosses their vision cone they give chase. A touch costs a heart.

import { breadthFirstDistances, reconstructPath, isWalkableTile } from './maze-generator.js';

export function createSentinel(spawnCell, level, isBoss = false) {
  return {
    x: spawnCell[0] + 0.5, y: spawnCell[1] + 0.5,
    homeX: spawnCell[0], homeY: spawnCell[1],
    vx: 0, vy: 0, facing: Math.PI / 2,
    path: [], repathTimer: Math.random() * 0.5,
    mode: 'patrol', isBoss,
    speed: level.sentinelSpeed * (isBoss ? 1.18 : 1),
    bobPhase: Math.random() * Math.PI * 2,
  };
}

function routeBetween(state, fromX, fromY, toX, toY) {
  const { parent, distance } = breadthFirstDistances(
    state.maze.grid, fromX, fromY,
    (tile) => isWalkableTile(tile, state.gatesOpen, true));
  if (distance[toY]?.[toX] < 0) return [];
  return (reconstructPath(parent, fromX, fromY, toX, toY) || []).slice(1);
}

export function sentinelSeesHero(state, sentinel) {
  const dx = state.hero.x - sentinel.x, dy = state.hero.y - sentinel.y;
  const distance = Math.hypot(dx, dy);
  if (distance > (sentinel.isBoss ? 6.5 : 5)) return false;
  if (distance < 1.6) return true;
  let angleGap = Math.atan2(dy, dx) - sentinel.facing;
  while (angleGap > Math.PI) angleGap -= Math.PI * 2;
  while (angleGap < -Math.PI) angleGap += Math.PI * 2;
  if (Math.abs(angleGap) > 1.05) return false;
  // Line of sight: sample along the ray, walls block the view.
  const steps = Math.ceil(distance * 4);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const cellX = Math.floor(sentinel.x + dx * t);
    const cellY = Math.floor(sentinel.y + dy * t);
    if (state.maze.grid[cellY]?.[cellX] === '#') return false;
  }
  return true;
}

export function updateSentinel(state, sentinel, dt, random) {
  sentinel.repathTimer -= dt;
  const seesHero = sentinelSeesHero(state, sentinel);
  sentinel.mode = seesHero ? 'chase' : 'patrol';
  if (seesHero && sentinel.repathTimer <= 0) {
    sentinel.path = routeBetween(state,
      Math.floor(sentinel.x), Math.floor(sentinel.y),
      Math.floor(state.hero.x), Math.floor(state.hero.y));
    sentinel.repathTimer = 0.35;
  } else if (!seesHero && (!sentinel.path.length || sentinel.repathTimer <= 0)) {
    const floors = state.floorCells;
    const target = floors[Math.floor(random() * floors.length)];
    sentinel.path = routeBetween(state,
      Math.floor(sentinel.x), Math.floor(sentinel.y), target[0], target[1]);
    sentinel.repathTimer = 2.5 + random() * 2;
  }
  const waypoint = sentinel.path[0];
  if (!waypoint) { sentinel.vx = 0; sentinel.vy = 0; return; }
  const targetX = waypoint[0] + 0.5, targetY = waypoint[1] + 0.5;
  const dx = targetX - sentinel.x, dy = targetY - sentinel.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.08) { sentinel.path.shift(); return; }
  const speedCells = (sentinel.speed / 64) * (seesHero ? 1.35 : 0.8);
  sentinel.vx = (dx / distance) * speedCells;
  sentinel.vy = (dy / distance) * speedCells;
  sentinel.x += sentinel.vx * dt;
  sentinel.y += sentinel.vy * dt;
  sentinel.facing = Math.atan2(sentinel.vy, sentinel.vx);
  sentinel.bobPhase += dt * (seesHero ? 9 : 5);
}

export function sentinelTouchesHero(state, sentinel) {
  const reach = sentinel.isBoss ? 0.72 : 0.58;
  return Math.hypot(state.hero.x - sentinel.x, state.hero.y - sentinel.y) < reach;
}
