// The 2.5D renderer: thick beveled crystal walls with a lit top face, a
// shaded front face and drop shadows; glowing tiled floors; a big cloaked
// hero with a lantern; crystal sentinels with vision cones; and an EXIT
// portal you can spot from across the keep.

import { tileHash } from './maze-generator.js';

export const VIEW = { width: 1280, height: 800, hudHeight: 68, panelX: 960, cell: 48 };

// The WHOLE maze is always on screen: the cell size shrinks to fit the
// largest keep (27x21 -> 34px) and grows for the smallest (19x15 -> 48px),
// with the maze centred in the play area (letterbox offsets). The camera is
// static — expressed in cell coordinates so cellToScreen, click-to-walk and
// particle projection all keep working: camera.x/y are the (negative) cell
// coordinates of the play area's top-left corner.
export function mazeLayout(state) {
  const playHeight = VIEW.height - VIEW.hudHeight;
  const cell = Math.floor(Math.min(
    VIEW.panelX / state.maze.width, playHeight / state.maze.height));
  return {
    cell,
    offsetX: Math.floor((VIEW.panelX - cell * state.maze.width) / 2),
    offsetY: Math.floor((playHeight - cell * state.maze.height) / 2),
  };
}

export function cameraForHero(state) {
  const layout = mazeLayout(state);
  VIEW.cell = layout.cell;
  return {
    x: -layout.offsetX / layout.cell,
    y: -layout.offsetY / layout.cell,
    cell: layout.cell,
    offsetX: layout.offsetX,
    offsetY: layout.offsetY,
  };
}

function cellToScreen(state, camera, cellX, cellY) {
  return [
    (cellX - camera.x) * VIEW.cell,
    VIEW.hudHeight + (cellY - camera.y) * VIEW.cell,
  ];
}

function drawFloorTile(ctx, state, tile, cellX, cellY, px, py, time) {
  const palette = state.level.palette;
  const cell = VIEW.cell;
  ctx.fillStyle = (cellX + cellY) % 2 === 0 ? palette.floorA : palette.floorB;
  ctx.fillRect(px, py, cell, cell);
  // Speckled stone + a faint glowing rune crack on some tiles.
  const hash = tileHash(cellX, cellY, state.level.index);
  // Bright inner wash so corridors read instantly against the dark walls,
  // even at thumbnail size.
  ctx.fillStyle = 'rgba(255,244,214,0.16)';
  ctx.fillRect(px + 2, py + 2, cell - 4, cell - 4);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 3; i++) {
    const sx = px + tileHash(cellX, cellY, i + 11) * (cell - 8) + 4;
    const sy = py + tileHash(cellX, cellY, i + 23) * (cell - 8) + 4;
    ctx.fillRect(sx, sy, 3, 3);
  }
  if (hash > 0.72) {
    ctx.strokeStyle = palette.floorGlow;
    ctx.globalAlpha = 0.28 + 0.14 * Math.sin(time * 2 + hash * 20);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + cell * 0.2, py + cell * (0.3 + hash * 0.3));
    ctx.lineTo(px + cell * 0.5, py + cell * 0.55);
    ctx.lineTo(px + cell * 0.82, py + cell * (0.35 + hash * 0.25));
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.38)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(px + 0.5, py + 0.5, cell - 1, cell - 1);

  if (tile === 'I') drawIceTile(ctx, px, py, cellX, cellY, time);
  if (tile === 'L') drawLavaTile(ctx, px, py, cellX, cellY, time);
}

function drawIceTile(ctx, px, py, cellX, cellY, time) {
  const cell = VIEW.cell;
  const gradient = ctx.createLinearGradient(px, py, px + cell, py + cell);
  gradient.addColorStop(0, '#bdf1ff');
  gradient.addColorStop(0.55, '#6fd3f2');
  gradient.addColorStop(1, '#3d9fd6');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.roundRect(px + 3, py + 3, cell - 6, cell - 6, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.beginPath();
  const shine = (tileHash(cellX, cellY, 7) * 0.5 + 0.2) * cell;
  ctx.moveTo(px + shine, py + 8);
  ctx.lineTo(px + shine + 16, py + cell - 10);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,' + (0.5 + 0.3 * Math.sin(time * 3 + cellX)) + ')';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('❄', px + cell - 22, py + 22);
}

function drawLavaTile(ctx, px, py, cellX, cellY, time) {
  const cell = VIEW.cell;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3.2 + tileHash(cellX, cellY, 3) * 9);
  const gradient = ctx.createRadialGradient(
    px + cell / 2, py + cell / 2, 4, px + cell / 2, py + cell / 2, cell * 0.62);
  gradient.addColorStop(0, pulse > 0.5 ? '#ffe08a' : '#ffb03a');
  gradient.addColorStop(0.55, '#ff6a1f');
  gradient.addColorStop(1, '#8f1d05');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.roundRect(px + 3, py + 3, cell - 6, cell - 6, 10);
  ctx.fill();
  ctx.strokeStyle = '#2a0d04';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = 'rgba(40,10,2,0.75)';
  for (let i = 0; i < 3; i++) {
    const bx = px + 12 + tileHash(cellX, cellY, i + 31) * (cell - 24);
    const by = py + 12 + tileHash(cellX, cellY, i + 41) * (cell - 24);
    ctx.beginPath();
    ctx.arc(bx, by, 4 + pulse * 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWallBlock(ctx, state, cellX, cellY, px, py, time) {
  const palette = state.level.palette;
  const cell = VIEW.cell;
  const grid = state.maze.grid;
  const floorBelow = grid[cellY + 1]?.[cellX] !== '#';
  const floorNear = floorBelow || grid[cellY - 1]?.[cellX] !== '#' ||
    grid[cellY]?.[cellX - 1] !== '#' || grid[cellY]?.[cellX + 1] !== '#';
  const lift = floorNear ? Math.max(8, cell * 0.24) : 4;

  // Drop shadow onto the corridor below.
  if (floorBelow) {
    const shadow = ctx.createLinearGradient(0, py + cell, 0, py + cell + 20);
    shadow.addColorStop(0, 'rgba(0,0,0,0.5)');
    shadow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = shadow;
    ctx.fillRect(px, py + cell, cell, 20);
  }
  // Front face (the shaded side of the block).
  ctx.fillStyle = palette.wallSide;
  ctx.fillRect(px, py + cell - lift, cell, lift);
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(px, py + cell - 4, cell, 4);
  // Top face with a bevel highlight.
  const top = ctx.createLinearGradient(px, py - lift, px + cell, py + cell - lift);
  top.addColorStop(0, palette.wallTop);
  top.addColorStop(1, palette.wallSide);
  ctx.fillStyle = top;
  ctx.beginPath();
  ctx.roundRect(px + 1, py - lift + 1, cell - 2, cell - 2, 7);
  ctx.fill();
  ctx.strokeStyle = palette.wallEdge;
  ctx.globalAlpha = floorNear ? 0.9 : 0.35;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(px + 5, py - lift + cell - 6);
  ctx.lineTo(px + 5, py - lift + 6);
  ctx.lineTo(px + cell - 6, py - lift + 6);
  ctx.stroke();
  ctx.globalAlpha = 1;
  // Crystal studs grow on some wall tops.
  const hash = tileHash(cellX, cellY, 99 + state.level.index);
  if (floorNear && hash > 0.45) {
    const cx = px + cell * (0.3 + hash * 0.4);
    const cy = py - lift + cell * 0.42;
    const size = (7 + hash * 9) * Math.max(0.62, cell / 64);
    ctx.save();
    ctx.shadowColor = palette.crystal;
    ctx.shadowBlur = 12;
    ctx.fillStyle = palette.crystal;
    ctx.beginPath();
    ctx.moveTo(cx, cy - size);
    ctx.lineTo(cx + size * 0.55, cy + size * 0.4);
    ctx.lineTo(cx, cy + size * 0.75);
    ctx.lineTo(cx - size * 0.55, cy + size * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  void time;
}

function drawGoldenKey(ctx, px, py, time) {
  const bob = Math.sin(time * 3.4) * 4;
  ctx.save();
  ctx.translate(px, py + bob);
  const keyScale = Math.max(0.82, Math.min(1.1, VIEW.cell / 46));
  ctx.scale(keyScale, keyScale);
  ctx.rotate(-0.6 + Math.sin(time * 2.2) * 0.12);
  ctx.shadowColor = '#ffd23e';
  ctx.shadowBlur = 22;
  ctx.strokeStyle = '#ffd23e';
  ctx.fillStyle = '#ffe27a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(-14, 0, 11, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillRect(-4, -3.5, 34, 7);
  ctx.fillRect(18, 3, 6, 11);
  ctx.fillRect(28, 3, 6, 14);
  ctx.restore();
  drawFloatingLabel(ctx, px, py - 34 + bob, 'KEY', '#ffd23e');
}

function drawFloatingLabel(ctx, px, py, text, color) {
  ctx.save();
  ctx.font = '900 15px system-ui, sans-serif';
  const width = ctx.measureText(text).width + 16;
  // Keep the whole label inside the play area, even on the maze edges.
  px = Math.max(width / 2 + 4, Math.min(VIEW.panelX - width / 2 - 4, px));
  py = Math.max(VIEW.hudHeight + 16, py);
  ctx.fillStyle = 'rgba(5,2,12,0.78)';
  ctx.beginPath();
  ctx.roundRect(px - width / 2, py - 13, width, 22, 11);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, px, py - 1);
  ctx.restore();
}

function drawGem(ctx, px, py, time, index, color) {
  const bob = Math.sin(time * 3 + index * 1.7) * 3;
  ctx.save();
  ctx.translate(px, py + bob);
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(11, -3);
  ctx.lineTo(0, 16);
  ctx.lineTo(-11, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(6, -4);
  ctx.lineTo(-6, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawExitPortal(ctx, state, px, py, time) {
  const cell = VIEW.cell;
  const locked = !state.hasKey;
  const ringColor = locked ? '#ffb03a' : '#3dff8e';
  // Light beam shooting up so the exit reads from anywhere on screen.
  const beam = ctx.createLinearGradient(0, py - 270, 0, py);
  beam.addColorStop(0, 'rgba(61,255,142,0)');
  beam.addColorStop(1, locked ? 'rgba(255,176,58,0.5)' : 'rgba(61,255,142,0.6)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(px - 20, py);
  ctx.lineTo(px + 20, py);
  ctx.lineTo(px + 46, py - 270);
  ctx.lineTo(px - 46, py - 270);
  ctx.closePath();
  ctx.fill();
  // Ground glow ring, wider than one cell so it pops at thumbnail size.
  ctx.save();
  ctx.strokeStyle = ringColor;
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 4;
  ctx.shadowColor = ringColor;
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.ellipse(px, py + cell * 0.34, cell * 0.72, cell * 0.3, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.translate(px, py);
  ctx.shadowColor = ringColor;
  ctx.shadowBlur = 30;
  for (let ring = 0; ring < 3; ring++) {
    ctx.strokeStyle = ringColor;
    ctx.globalAlpha = 0.95 - ring * 0.25;
    ctx.lineWidth = 7 - ring;
    ctx.beginPath();
    ctx.ellipse(0, 0, cell * (0.56 - ring * 0.11), cell * (0.68 - ring * 0.12),
      Math.sin(time * 2 + ring) * 0.18, time * (1.6 + ring * 0.7), time * (1.6 + ring * 0.7) + Math.PI * 1.55);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const core = ctx.createRadialGradient(0, 0, 2, 0, 0, cell * 0.4);
  core.addColorStop(0, 'rgba(255,255,255,0.95)');
  core.addColorStop(0.5, locked ? 'rgba(255,176,58,0.55)' : 'rgba(61,255,142,0.6)');
  core.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.ellipse(0, 0, cell * 0.54, cell * 0.66, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (locked) {
    ctx.save();
    ctx.font = '28px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔒', px, py + 10);
    ctx.restore();
  }
  drawFloatingLabel(ctx, px, py - cell * 1.02, locked ? 'EXIT · LOCKED' : 'EXIT →', ringColor);
}

function drawDoorOrGate(ctx, state, tile, px, py, time) {
  const cell = VIEW.cell;
  const isDoor = tile === 'D';
  const open = isDoor ? state.hasKey : state.gatesOpen;
  if (open) {
    ctx.fillStyle = 'rgba(61,255,142,0.18)';
    ctx.fillRect(px + 4, py + 4, cell - 8, cell - 8);
    return;
  }
  const bars = isDoor ? '#ffb03a' : '#7ee787';
  ctx.save();
  ctx.fillStyle = isDoor ? '#4a2c10' : '#173d22';
  ctx.beginPath();
  ctx.roundRect(px + 3, py - 8, cell - 6, cell + 6, 8);
  ctx.fill();
  ctx.strokeStyle = bars;
  ctx.lineWidth = 6;
  for (let i = 0; i < 4; i++) {
    const bx = px + cell * (0.2 + i * 0.2);
    ctx.beginPath();
    ctx.moveTo(bx, py - 4);
    ctx.lineTo(bx, py + cell - 4);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,0.5)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(px + 5, py + cell * 0.45);
  ctx.lineTo(px + cell - 5, py + cell * 0.45);
  ctx.stroke();
  ctx.restore();
  drawFloatingLabel(ctx, px + cell / 2, py - 22,
    isDoor ? '🔑 DOOR' : (state.level.mechanic === 'timed-gate' ? '⏱ GATE' : '🌿 GATE'),
    bars);
  void time;
}

function drawSwitchAndPortals(ctx, state, camera, time) {
  const cell = VIEW.cell;
  if (state.maze.switchCell) {
    const [sx, sy] = cellToScreen(state, camera, state.maze.switchCell[0] + 0.5, state.maze.switchCell[1] + 0.5);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.shadowColor = state.gatesOpen ? '#3dff8e' : '#ffd23e';
    ctx.shadowBlur = 18;
    ctx.fillStyle = state.gatesOpen ? '#3dff8e' : '#ffd23e';
    ctx.beginPath();
    ctx.ellipse(0, 6, cell * 0.44, cell * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#173d22';
    ctx.beginPath();
    ctx.ellipse(0, 2, cell * 0.32, cell * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.gatesOpen ? '✓' : '⬇', 0, 8);
    ctx.restore();
    drawFloatingLabel(ctx, sx, sy - 34, 'SWITCH', state.gatesOpen ? '#3dff8e' : '#ffd23e');
  }
  state.maze.portals.forEach(([cellX, cellY], index) => {
    const [px, py] = cellToScreen(state, camera, cellX + 0.5, cellY + 0.5);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(time * (index ? -2.4 : 2.4));
    ctx.shadowColor = '#c77dff';
    ctx.shadowBlur = 24;
    ctx.strokeStyle = index ? '#57d7ff' : '#c77dff';
    ctx.lineWidth = 6;
    for (let arm = 0; arm < 3; arm++) {
      ctx.beginPath();
      ctx.arc(0, 0, cell * 0.44, arm * 2.1, arm * 2.1 + 1.5);
      ctx.stroke();
    }
    ctx.restore();
    drawFloatingLabel(ctx, px, py - cell * 0.85, 'PORTAL', index ? '#57d7ff' : '#c77dff');
  });
}

export function drawHero(ctx, state, px, py, time) {
  const hero = state.hero;
  const moving = Math.hypot(hero.vx, hero.vy) > 0.15;
  const bob = moving ? Math.abs(Math.sin(time * 11)) * 4 : Math.sin(time * 2.4) * 1.6;
  const blink = hero.invulnerable > 0 && Math.floor(time * 14) % 2 === 0;
  // Hero stays >=1.3 cells tall at every maze size, with a bright ground
  // ring so the player spot is unmissable even in the 27x21 keep.
  const heroScale = Math.max(0.98, Math.min(1.28, VIEW.cell / 39));
  ctx.save();
  ctx.translate(px, py);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = '#ffd23e';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.ellipse(0, VIEW.cell * 0.4, VIEW.cell * 0.62, VIEW.cell * 0.26, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.scale(heroScale, heroScale);
  if (blink) ctx.globalAlpha = 0.35;
  // Lantern glow pool.
  const glow = ctx.createRadialGradient(16, 2, 2, 16, 2, 92);
  glow.addColorStop(0, 'rgba(255,205,92,0.4)');
  glow.addColorStop(1, 'rgba(255,205,92,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(16, 2, 92, 0, Math.PI * 2);
  ctx.fill();
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 24, 19, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.translate(0, -bob);
  // Flowing scarf behind the cloak.
  const wave = Math.sin(time * (moving ? 9 : 3.5)) * 5;
  ctx.fillStyle = '#ff4d6d';
  ctx.beginPath();
  ctx.moveTo(-8, -8);
  ctx.quadraticCurveTo(-34 - Math.abs(hero.vx) * 8, -2 + wave, -40, 12 + wave);
  ctx.quadraticCurveTo(-24, 10, -10, 8);
  ctx.closePath();
  ctx.fill();
  // Cloak body.
  const cloak = ctx.createLinearGradient(0, -26, 0, 26);
  cloak.addColorStop(0, '#5b8cff');
  cloak.addColorStop(1, '#2743a6');
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(0, -27);
  ctx.quadraticCurveTo(21, -20, 19, 8);
  ctx.quadraticCurveTo(17, 24, 8, 25);
  ctx.lineTo(-8, 25);
  ctx.quadraticCurveTo(-17, 24, -19, 8);
  ctx.quadraticCurveTo(-21, -20, 0, -27);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.2;
  ctx.stroke();
  // Belt + gem clasp.
  ctx.fillStyle = '#ffd23e';
  ctx.fillRect(-14, 9, 28, 5);
  ctx.fillStyle = '#3dff8e';
  ctx.beginPath();
  ctx.arc(0, -12, 5, 0, Math.PI * 2);
  ctx.fill();
  // Face.
  ctx.fillStyle = '#ffd9b3';
  ctx.beginPath();
  ctx.arc(0, -13, 12.5, 0, Math.PI * 2);
  ctx.fill();
  // Hood rim.
  ctx.strokeStyle = '#2743a6';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, -14, 13.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.stroke();
  const lookX = Math.max(-3, Math.min(3, hero.vx * 1.6));
  const lookY = Math.max(-2, Math.min(2.5, hero.vy * 1.2));
  ctx.fillStyle = '#1b1430';
  ctx.beginPath();
  ctx.arc(-4.5 + lookX, -13 + lookY, 2.2, 0, Math.PI * 2);
  ctx.arc(4.5 + lookX, -13 + lookY, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1b1430';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(lookX, -8 + lookY, 4, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,120,140,0.65)';
  ctx.beginPath();
  ctx.arc(-8.5, -8.5, 3.2, 0, Math.PI * 2);
  ctx.arc(8.5, -8.5, 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Lantern in hand.
  ctx.save();
  ctx.translate(21, 6 + Math.sin(time * 5) * 2);
  ctx.shadowColor = '#ffcf5c';
  ctx.shadowBlur = 20;
  ctx.fillStyle = '#3a2a12';
  ctx.fillRect(-6, -9, 12, 18);
  ctx.fillStyle = '#ffe9a3';
  ctx.fillRect(-4, -6, 8, 12);
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
  drawFloatingLabel(ctx, px, py - Math.max(46, VIEW.cell * 1.05), '▼ YOU', '#ffd23e');
}

export function drawSentinel(ctx, state, sentinel, px, py, time) {
  // Sentinels stay >=1.3 cells tall (boss ~1.8) at every maze size.
  const baseScale = Math.max(0.98, Math.min(1.3, VIEW.cell / 38));
  const scale = sentinel.isBoss ? baseScale * 1.38 : baseScale;
  const bob = Math.sin(sentinel.bobPhase) * 4;
  const chasing = sentinel.mode === 'chase';
  // Vision cone.
  ctx.save();
  ctx.translate(px, py);
  const cone = ctx.createRadialGradient(0, 0, 8, 0, 0, VIEW.cell * 3.4);
  cone.addColorStop(0, chasing ? 'rgba(255,45,85,0.34)' : 'rgba(255,210,62,0.20)');
  cone.addColorStop(1, 'rgba(255,210,62,0)');
  ctx.fillStyle = cone;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, VIEW.cell * 3.4, sentinel.facing - 0.62, sentinel.facing + 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Bright ground ring: danger spot reads instantly at any cell size.
  ctx.save();
  ctx.strokeStyle = chasing ? '#ff2d55' : '#e0aaff';
  ctx.lineWidth = 3.5;
  ctx.shadowColor = chasing ? '#ff2d55' : '#9d4edd';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.ellipse(px, py + VIEW.cell * 0.42, VIEW.cell * 0.62 * (sentinel.isBoss ? 1.3 : 1),
    VIEW.cell * 0.26 * (sentinel.isBoss ? 1.3 : 1), 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(px, py + bob);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 26 - bob, 18, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowColor = chasing ? '#ff2d55' : state.level.palette.crystal;
  ctx.shadowBlur = chasing ? 30 : 18;
  // Crystal shard body.
  const body = ctx.createLinearGradient(0, -30, 0, 26);
  body.addColorStop(0, chasing ? '#ff7a93' : '#e0aaff');
  body.addColorStop(0.55, chasing ? '#c9184a' : '#7b2cbf');
  body.addColorStop(1, '#3c096c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -32);
  ctx.lineTo(17, -8);
  ctx.lineTo(12, 20);
  ctx.lineTo(0, 27);
  ctx.lineTo(-12, 20);
  ctx.lineTo(-17, -8);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Side shards.
  ctx.fillStyle = chasing ? '#ff4d6d' : '#9d4edd';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * 14, -4);
    ctx.lineTo(side * 27, -20 + Math.sin(time * 4 + side) * 3);
    ctx.lineTo(side * 22, 8);
    ctx.closePath();
    ctx.fill();
  }
  if (sentinel.isBoss) {
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(-13, -30);
    ctx.lineTo(-13, -42);
    ctx.lineTo(-6, -34);
    ctx.lineTo(0, -46);
    ctx.lineTo(6, -34);
    ctx.lineTo(13, -42);
    ctx.lineTo(13, -30);
    ctx.closePath();
    ctx.fill();
  }
  // One big eye that tracks the hero.
  const eyeX = Math.cos(sentinel.facing) * 4;
  const eyeY = Math.sin(sentinel.facing) * 3;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, -6, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = chasing ? '#ff2d55' : '#3c096c';
  ctx.beginPath();
  ctx.arc(eyeX, -6 + eyeY, 5.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#12041f';
  ctx.beginPath();
  ctx.arc(eyeX, -6 + eyeY, 2.4, 0, Math.PI * 2);
  ctx.fill();
  // Jagged mouth.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, 12);
  for (let i = 0; i < 4; i++) {
    ctx.lineTo(-4 + i * 4, 16);
    ctx.lineTo(-2 + i * 4, 12);
  }
  ctx.stroke();
  ctx.restore();
  if (chasing) drawFloatingLabel(ctx, px, py - 52 * scale, '!', '#ff2d55');
  if (sentinel.isBoss) drawFloatingLabel(ctx, px, py - 62 * scale, '👑 CROWN SENTINEL', '#ffd23e');
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    ctx.globalAlpha = Math.max(0, particle.life / particle.maxLife);
    ctx.fillStyle = particle.color;
    ctx.beginPath();
    ctx.arc(particle.screenX, particle.screenY, particle.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawMazeWorld(ctx, state, time) {
  const palette = state.level.palette;
  const camera = cameraForHero(state);
  state.camera = camera;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, VIEW.hudHeight, VIEW.panelX, VIEW.height - VIEW.hudHeight);
  ctx.clip();
  ctx.fillStyle = palette.sky;
  ctx.fillRect(0, VIEW.hudHeight, VIEW.panelX, VIEW.height - VIEW.hudHeight);
  // Crisp frame around the whole maze so its full extent reads at a glance.
  ctx.strokeStyle = palette.accent;
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 3;
  ctx.strokeRect(camera.offsetX - 2, VIEW.hudHeight + camera.offsetY - 2,
    VIEW.cell * state.maze.width + 4, VIEW.cell * state.maze.height + 4);
  ctx.globalAlpha = 1;

  // Whole maze, every cell, every frame — no scrolling camera.
  const minCellX = 0;
  const maxCellX = state.maze.width - 1;
  const minCellY = 0;
  const maxCellY = state.maze.height - 1;

  for (let y = minCellY; y <= maxCellY; y++) {
    for (let x = minCellX; x <= maxCellX; x++) {
      const [px, py] = cellToScreen(state, camera, x, y);
      if (state.maze.grid[y][x] !== '#') {
        drawFloorTile(ctx, state, state.maze.grid[y][x], x, y, px, py, time);
      }
    }
  }
  // Golden walked trail.
  ctx.fillStyle = 'rgba(255,210,62,0.35)';
  for (const key of state.trail) {
    const [tx, ty] = key.split(',').map(Number);
    if (tx < minCellX || tx > maxCellX || ty < minCellY || ty > maxCellY) continue;
    const [px, py] = cellToScreen(state, camera, tx + 0.5, ty + 0.5);
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  // Click-path preview dots.
  if (state.clickPath.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const [cx, cy] of state.clickPath) {
      const [px, py] = cellToScreen(state, camera, cx + 0.5, cy + 0.5);
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  state.gemsLeft.forEach(([gx, gy], index) => {
    const [px, py] = cellToScreen(state, camera, gx + 0.5, gy + 0.5);
    drawGem(ctx, px, py, time, index, palette.crystal);
  });
  // Key and EXIT draw after the walls (below) so their labels and glow are
  // never buried behind a tall wall block in the row beneath them.

  for (let y = minCellY; y <= maxCellY; y++) {
    for (let x = minCellX; x <= maxCellX; x++) {
      const tile = state.maze.grid[y][x];
      const [px, py] = cellToScreen(state, camera, x, y);
      if (tile === '#') drawWallBlock(ctx, state, x, y, px, py, time);
      if (tile === 'D' || tile === 'G') drawDoorOrGate(ctx, state, tile, px, py, time);
    }
  }
  // Actors draw after every wall, sorted by row: at whole-maze cell sizes a
  // wall block in the row below would otherwise cut the hero/sentinels off
  // at the waist. Full silhouettes + ground rings read far better.
  const actors = [
    ...state.sentinels.map((sentinel) => ({ kind: 'sentinel', ref: sentinel, y: sentinel.y })),
    { kind: 'hero', ref: state.hero, y: state.hero.y },
  ].sort((a, b) => a.y - b.y);
  for (const actor of actors) {
    const [px, py] = cellToScreen(state, camera, actor.ref.x, actor.ref.y);
    if (actor.kind === 'hero') drawHero(ctx, state, px, py, time);
    else drawSentinel(ctx, state, actor.ref, px, py, time);
  }

  drawSwitchAndPortals(ctx, state, camera, time);
  if (!state.hasKey) {
    const [kx, ky] = cellToScreen(state, camera, state.maze.key[0] + 0.5, state.maze.key[1] + 0.5);
    drawGoldenKey(ctx, kx, ky, time);
  }
  const [exitX, exitY] = cellToScreen(state, camera, state.maze.exit[0] + 0.5, state.maze.exit[1] + 0.5);
  drawExitPortal(ctx, state, exitX, exitY, time);

  drawParticles(ctx, state);

  if (state.level.mechanic === 'darkness') {
    drawLanternDarkness(ctx, state, camera);
    // EXIT label stays on top of the dark, always.
    drawFloatingLabel(ctx, exitX, exitY - VIEW.cell * 1.02,
      state.hasKey ? 'EXIT →' : 'EXIT · LOCKED', state.hasKey ? '#3dff8e' : '#ffb03a');
  }
  // Gentle vignette — light enough that the maze corners stay readable.
  const vignette = ctx.createRadialGradient(480, 430, 380, 480, 430, 780);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.3)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, VIEW.hudHeight, VIEW.panelX, VIEW.height - VIEW.hudHeight);
  ctx.restore();
}

function drawLanternDarkness(ctx, state, camera) {
  const [heroX, heroY] = cellToScreen(state, camera, state.hero.x, state.hero.y);
  const [exitX, exitY] = cellToScreen(state, camera, state.maze.exit[0] + 0.5, state.maze.exit[1] + 0.5);
  ctx.save();
  // Generous lantern: the far maze dims but its corridors and walls still
  // read — the whole keep is visible, the lantern just spotlights the hero.
  const darkness = ctx.createRadialGradient(heroX, heroY, 170, heroX, heroY, 640);
  darkness.addColorStop(0, 'rgba(3,0,14,0)');
  darkness.addColorStop(0.55, 'rgba(3,0,14,0.26)');
  darkness.addColorStop(1, 'rgba(3,0,14,0.58)');
  ctx.fillStyle = darkness;
  ctx.fillRect(0, VIEW.hudHeight, VIEW.panelX, VIEW.height - VIEW.hudHeight);
  // The exit beam still pierces the dark.
  const beamGlow = ctx.createRadialGradient(exitX, exitY, 4, exitX, exitY, 180);
  beamGlow.addColorStop(0, 'rgba(61,255,142,0.55)');
  beamGlow.addColorStop(1, 'rgba(61,255,142,0)');
  ctx.fillStyle = beamGlow;
  ctx.beginPath();
  ctx.arc(exitX, exitY, 180, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
