// The atlas minimap: the whole keep is a dim silhouette, and every corridor
// the hero walks near lights up bright — the map literally fills as you go.

export function revealAroundHero(state, radius = 3) {
  const heroCellX = Math.floor(state.hero.x);
  const heroCellY = Math.floor(state.hero.y);
  for (let y = heroCellY - radius; y <= heroCellY + radius; y++) {
    for (let x = heroCellX - radius; x <= heroCellX + radius; x++) {
      if (x < 0 || y < 0 || x >= state.maze.width || y >= state.maze.height) continue;
      if (Math.hypot(x - heroCellX, y - heroCellY) <= radius + 0.4) {
        state.explored.add(x + ',' + y);
      }
    }
  }
}

export function exploredPercent(state) {
  let floorTotal = 0, floorSeen = 0;
  for (let y = 0; y < state.maze.height; y++) {
    for (let x = 0; x < state.maze.width; x++) {
      if (state.maze.grid[y][x] === '#') continue;
      floorTotal++;
      if (state.explored.has(x + ',' + y)) floorSeen++;
    }
  }
  return floorTotal ? Math.round((floorSeen / floorTotal) * 100) : 0;
}

export function drawMinimap(ctx, state, x, y, width, height) {
  const palette = state.level.palette;
  const cell = Math.min(width / state.maze.width, height / state.maze.height);
  const mapWidth = cell * state.maze.width;
  const mapHeight = cell * state.maze.height;
  const originX = x + (width - mapWidth) / 2;
  const originY = y + (height - mapHeight) / 2;

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 12);
  ctx.fill();
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.globalAlpha = 1;

  for (let cy = 0; cy < state.maze.height; cy++) {
    for (let cx = 0; cx < state.maze.width; cx++) {
      const tile = state.maze.grid[cy][cx];
      const seen = state.explored.has(cx + ',' + cy);
      const px = originX + cx * cell, py = originY + cy * cell;
      if (tile === '#') {
        ctx.fillStyle = seen ? palette.wallTop : 'rgba(255,255,255,0.10)';
      } else if (seen) {
        ctx.fillStyle = palette.floorGlow;
        ctx.globalAlpha = 0.85;
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.20)';
      }
      ctx.fillRect(px + 0.5, py + 0.5, cell - 1, cell - 1);
      ctx.globalAlpha = 1;
    }
  }

  const dot = (cellX, cellY, color, radius, ring = false) => {
    ctx.beginPath();
    ctx.arc(originX + (cellX + 0.5) * cell, originY + (cellY + 0.5) * cell, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    if (ring) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  };

  // Exit is always marked — finding the way there is the game.
  dot(state.maze.exit[0], state.maze.exit[1], '#3dff8e', Math.max(4, cell * 0.55), true);
  if (!state.hasKey && state.explored.has(state.maze.key[0] + ',' + state.maze.key[1])) {
    dot(state.maze.key[0], state.maze.key[1], '#ffd23e', Math.max(3.5, cell * 0.45), true);
  }
  for (const sentinel of state.sentinels) {
    if (state.explored.has(Math.floor(sentinel.x) + ',' + Math.floor(sentinel.y))) {
      dot(Math.floor(sentinel.x), Math.floor(sentinel.y), '#ff4d6d', Math.max(3, cell * 0.38));
    }
  }
  dot(Math.floor(state.hero.x), Math.floor(state.hero.y), '#ffffff', Math.max(4.5, cell * 0.6), true);
  ctx.restore();
}
