// Seeded maze generation: recursive-backtracker corridors, braided loops,
// breadth-first distances, and fair placement of the key, gems and hazards.
// Everything is deterministic for a given seed, so a run can be replayed.

export function makeSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export function shuffledCopy(items, random) {
  const copy = items.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const DIRECTIONS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function carveMazeGrid(width, height, random, braidChance) {
  const grid = Array.from({ length: height }, () => Array(width).fill('#'));
  const stack = [[1, 1]];
  grid[1][1] = '.';
  while (stack.length) {
    const [x, y] = stack[stack.length - 1];
    const options = shuffledCopy(DIRECTIONS, random)
      .map(([dx, dy]) => [x + dx * 2, y + dy * 2, x + dx, y + dy])
      .filter(([nx, ny]) => nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && grid[ny][nx] === '#');
    if (!options.length) { stack.pop(); continue; }
    const [nx, ny, wx, wy] = options[0];
    grid[wy][wx] = '.';
    grid[ny][nx] = '.';
    stack.push([nx, ny]);
  }
  // Braid: knock through some walls so wrong turns loop back instead of
  // always dead-ending — chases and shortcuts need cycles.
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (grid[y][x] !== '#' || random() > braidChance) continue;
      const horizontal = grid[y][x - 1] === '.' && grid[y][x + 1] === '.';
      const vertical = grid[y - 1][x] === '.' && grid[y + 1][x] === '.';
      if (horizontal !== vertical) grid[y][x] = '.';
    }
  }
  return grid;
}

export function isWalkableTile(tile, gatesOpen, hasKey) {
  if (tile === '#') return false;
  if (tile === 'G') return gatesOpen;
  if (tile === 'D') return hasKey;
  return true;
}

export function breadthFirstDistances(grid, startX, startY, passable) {
  const height = grid.length, width = grid[0].length;
  const distance = Array.from({ length: height }, () => Array(width).fill(-1));
  const parent = new Map();
  const queue = [[startX, startY]];
  distance[startY][startX] = 0;
  for (let head = 0; head < queue.length; head++) {
    const [x, y] = queue[head];
    for (const [dx, dy] of DIRECTIONS) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (distance[ny][nx] !== -1 || !passable(grid[ny][nx])) continue;
      distance[ny][nx] = distance[y][x] + 1;
      parent.set(nx + ',' + ny, [x, y]);
      queue.push([nx, ny]);
    }
  }
  return { distance, parent };
}

export function reconstructPath(parent, startX, startY, goalX, goalY) {
  const path = [];
  let cursor = [goalX, goalY];
  while (cursor && !(cursor[0] === startX && cursor[1] === startY)) {
    path.push(cursor);
    cursor = parent.get(cursor[0] + ',' + cursor[1]);
  }
  if (!cursor) return null;
  path.push([startX, startY]);
  return path.reverse();
}

export function findClickPath(grid, fromX, fromY, toX, toY, gatesOpen, hasKey) {
  const { parent, distance } = breadthFirstDistances(
    grid, fromX, fromY, (tile) => isWalkableTile(tile, gatesOpen, hasKey));
  if (distance[toY]?.[toX] < 0) return null;
  return reconstructPath(parent, fromX, fromY, toX, toY);
}

function floorCells(grid) {
  const cells = [];
  for (let y = 1; y < grid.length - 1; y++)
    for (let x = 1; x < grid[0].length - 1; x++)
      if (grid[y][x] === '.') cells.push([x, y]);
  return cells;
}

function deadEndCells(grid) {
  return floorCells(grid).filter(([x, y]) =>
    DIRECTIONS.filter(([dx, dy]) => grid[y + dy][x + dx] !== '#').length === 1);
}

export function buildLevelMaze(level, seed) {
  const random = makeSeededRandom(seed * 7919 + level.index * 104729 + 13);
  const grid = carveMazeGrid(level.width, level.height, random, level.braid);
  const start = [1, 1];
  const open = (tile) => tile !== '#';
  const fromStart = breadthFirstDistances(grid, start[0], start[1], open);

  // Exit: the farthest reachable floor cell from the entrance.
  let exit = start, best = -1;
  for (const [x, y] of floorCells(grid)) {
    if (fromStart.distance[y][x] > best) { best = fromStart.distance[y][x]; exit = [x, y]; }
  }
  const solution = reconstructPath(fromStart.parent, start[0], start[1], exit[0], exit[1]) || [start, exit];
  const par = solution.length - 1;
  const onSolution = new Set(solution.map(([x, y]) => x + ',' + y));

  // A locked door (or switch gate) sits on the solution path; its key or
  // switch is always placed on the entrance side, so it can never soft-lock.
  let door = null, gate = null, switchCell = null, key = null;
  const barrierIndex = Math.floor(solution.length * 0.68);
  const barrier = solution[Math.min(barrierIndex, solution.length - 2)];
  const beforeBarrier = solution.slice(2, Math.max(3, barrierIndex - 2));
  const offPathBefore = floorCells(grid).filter(([x, y]) =>
    !onSolution.has(x + ',' + y) && fromStart.distance[y][x] > 4 &&
    fromStart.distance[y][x] < fromStart.distance[barrier[1]][barrier[0]]);

  if (level.mechanic === 'key-door' || level.mechanic === 'darkness') {
    door = barrier;
    grid[door[1]][door[0]] = 'D';
    const pool = shuffledCopy(offPathBefore.length ? offPathBefore : beforeBarrier, random);
    key = pool[0] || beforeBarrier[0] || [1, 3];
  } else if (level.mechanic === 'switch-gate' || level.mechanic === 'timed-gate') {
    gate = barrier;
    grid[gate[1]][gate[0]] = 'G';
    const pool = shuffledCopy(offPathBefore.length ? offPathBefore : beforeBarrier, random);
    switchCell = pool[0] || beforeBarrier[0] || [1, 3];
    // These levels still hide a key: the exit portal itself stays locked.
    const keyPool = shuffledCopy(floorCells(grid).filter(([x, y]) =>
      fromStart.distance[y][x] > 6 && !(x === switchCell[0] && y === switchCell[1])), random);
    key = keyPool[0] || [3, 1];
  } else {
    const pool = shuffledCopy(offPathBefore.length ? offPathBefore : beforeBarrier, random);
    key = pool[0] || [1, 3];
  }

  // Gems reward detours: dead ends first, then random far floors.
  const taken = new Set([start, exit, key, switchCell].filter(Boolean).map(([x, y]) => x + ',' + y));
  const gemPool = shuffledCopy(
    [...deadEndCells(grid), ...floorCells(grid).filter(([x, y]) => fromStart.distance[y][x] > 8)], random);
  const gems = [];
  for (const [x, y] of gemPool) {
    if (gems.length >= level.gems) break;
    if (taken.has(x + ',' + y) || grid[y][x] !== '.') continue;
    taken.add(x + ',' + y);
    gems.push([x, y]);
  }

  // Biome floor hazards, never on the start, key, switch or exit cells.
  const hazardPool = shuffledCopy(floorCells(grid).filter(([x, y]) =>
    fromStart.distance[y][x] > 5 && !taken.has(x + ',' + y)), random);
  let hazardCursor = 0;
  const paintTiles = (tile, count) => {
    const painted = [];
    while (painted.length < count && hazardCursor < hazardPool.length) {
      const [x, y] = hazardPool[hazardCursor++];
      if (grid[y][x] !== '.') continue;
      grid[y][x] = tile;
      painted.push([x, y]);
    }
    return painted;
  };
  let iceCells = [], lavaCells = [], portals = [];
  if (level.mechanic === 'ice-slide') iceCells = paintTiles('I', level.hazards);
  if (level.mechanic === 'timed-gate') lavaCells = paintTiles('L', level.hazards);
  if (level.mechanic === 'switch-gate' || level.mechanic === 'ice-slide') {
    const far = hazardPool.filter(([x, y]) => grid[y][x] === '.' && fromStart.distance[y][x] > par * 0.35);
    const near = hazardPool.filter(([x, y]) => grid[y][x] === '.' && fromStart.distance[y][x] <= par * 0.35);
    if (far.length && near.length) portals = [near[0], far[far.length - 1]];
  }

  // Sentinels spawn far from the entrance, spread across the maze.
  const spawnPool = shuffledCopy(floorCells(grid).filter(([x, y]) =>
    fromStart.distance[y][x] > par * 0.4 && grid[y][x] === '.'), random);
  const sentinelSpawns = [];
  for (const [x, y] of spawnPool) {
    if (sentinelSpawns.length >= level.sentinels) break;
    if (sentinelSpawns.some(([sx, sy]) => Math.abs(sx - x) + Math.abs(sy - y) < 6)) continue;
    sentinelSpawns.push([x, y]);
  }

  return {
    grid, width: level.width, height: level.height, start, exit, key,
    door, gate, switchCell, gems, iceCells, lavaCells, portals,
    sentinelSpawns, solution, par,
  };
}

export function tileHash(x, y, salt = 0) {
  let h = (x * 374761393 + y * 668265263 + salt * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  h = Math.imul(h, 1274126177) >>> 0;
  return ((h ^ (h >> 16)) >>> 0) / 4294967296;
}
