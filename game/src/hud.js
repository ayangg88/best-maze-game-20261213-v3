// HUD, side panel and screens: huge readable run numbers up top, the quest
// checklist and filling atlas map on the right, and start / pause / win /
// lose overlays that never hide the maze behind a wall of text.

import { VIEW } from './renderer.js';
import { drawMinimap, exploredPercent } from './minimap.js';
import { LEVELS } from './levels-and-biomes.js';

export function formatClock(seconds) {
  const total = Math.floor(seconds);
  return Math.floor(total / 60) + ':' + String(total % 60).padStart(2, '0');
}

function statBlock(ctx, x, label, value, color, width = 118) {
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath();
  ctx.roundRect(x, 9, width, 50, 10);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.62)';
  ctx.font = '800 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(label, x + width / 2, 27);
  ctx.fillStyle = color;
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText(value, x + width / 2, 52);
}

export function drawTopHud(ctx, state) {
  const palette = state.level.palette;
  const gradient = ctx.createLinearGradient(0, 0, VIEW.width, 0);
  gradient.addColorStop(0, '#12081f');
  gradient.addColorStop(0.6, palette.panel);
  gradient.addColorStop(1, '#12081f');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, VIEW.width, VIEW.hudHeight);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, VIEW.hudHeight - 3, VIEW.width, 3);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('◆ PRISM KEEP', 16, 33);
  ctx.fillStyle = palette.accent;
  ctx.font = '800 14px system-ui, sans-serif';
  ctx.fillText('LEVEL ' + (state.level.index + 1) + ' · ' + state.level.name.toUpperCase(), 18, 55);

  statBlock(ctx, 268, '⏱ TIME', formatClock(state.elapsed), '#ffffff');
  statBlock(ctx, 394, '👣 MOVES / PAR', state.moves + ' / ' + state.maze.par,
    state.moves <= state.maze.par ? '#3dff8e' : '#ffd23e', 140);
  statBlock(ctx, 542, '⭐ SCORE', String(state.score), '#ffd23e');
  statBlock(ctx, 668, '💎 GEMS', state.gemsTaken + '/' + state.gemsTotal, palette.crystal, 104);

  // Hearts.
  ctx.font = '27px system-ui, sans-serif';
  ctx.textAlign = 'left';
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = i < state.hearts ? 1 : 0.22;
    ctx.fillText('❤️', 786 + i * 34, 46);
  }
  ctx.globalAlpha = 1;
  // Key state pill.
  ctx.fillStyle = state.hasKey ? 'rgba(61,255,142,0.22)' : 'rgba(255,176,58,0.2)';
  ctx.beginPath();
  ctx.roundRect(896, 14, 150, 40, 20);
  ctx.fill();
  ctx.strokeStyle = state.hasKey ? '#3dff8e' : '#ffb03a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = state.hasKey ? '#3dff8e' : '#ffb03a';
  ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.hasKey ? '🔑 KEY HELD' : '🔑 FIND KEY', 971, 40);

  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText((state.muted ? '🔇 M' : '🔊 M') + ' · ⏸ P · ↻ R', VIEW.width - 14, 40);
}

function questRow(ctx, x, y, done, text, active) {
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = done ? '#3dff8e' : active ? '#ffd23e' : 'rgba(255,255,255,0.45)';
  ctx.fillText(done ? '✓' : active ? '▶' : '○', x, y);
  ctx.font = (active ? '800' : '600') + ' 17px system-ui, sans-serif';
  ctx.fillStyle = done ? 'rgba(255,255,255,0.55)' : '#ffffff';
  ctx.fillText(text, x + 28, y);
}

export function drawSidePanel(ctx, state) {
  const palette = state.level.palette;
  const x = VIEW.panelX;
  const width = VIEW.width - VIEW.panelX;
  ctx.fillStyle = palette.panel;
  ctx.fillRect(x, VIEW.hudHeight, width, VIEW.height - VIEW.hudHeight);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(x, VIEW.hudHeight, 3, VIEW.height - VIEW.hudHeight);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 23px system-ui, sans-serif';
  ctx.fillText(state.level.name, x + 20, VIEW.hudHeight + 36);
  ctx.fillStyle = palette.accent;
  ctx.font = '700 14.5px system-ui, sans-serif';
  wrapText(ctx, state.level.lesson, x + 20, VIEW.hudHeight + 60, width - 40, 19);

  const questY = VIEW.hudHeight + 118;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('QUEST', x + 20, questY);
  const gateQuest = state.level.mechanic === 'switch-gate' || state.level.mechanic === 'timed-gate';
  questRow(ctx, x + 20, questY + 30, state.hasKey, 'Find the golden key', !state.hasKey);
  questRow(ctx, x + 20, questY + 58,
    gateQuest ? state.gatesOpen : state.hasKey,
    gateQuest ? 'Open the gate (switch)' : 'Unlock the ember door',
    state.hasKey && !(gateQuest ? state.gatesOpen : state.hasKey));
  questRow(ctx, x + 20, questY + 86, false, 'Reach the EXIT portal', state.hasKey);
  questRow(ctx, x + 20, questY + 114,
    state.gemsTaken >= state.gemsTotal,
    'Gems ' + state.gemsTaken + '/' + state.gemsTotal + ' · beat par ' + state.maze.par, false);
  if (state.level.mechanic === 'timed-gate' && state.gatesOpen) {
    ctx.fillStyle = '#ffb03a';
    ctx.font = '900 17px system-ui, sans-serif';
    ctx.fillText('⏱ Gate closes in ' + Math.ceil(state.gateTimer) + 's!', x + 20, questY + 142);
  }

  const mapY = questY + 158;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '900 13px system-ui, sans-serif';
  ctx.fillText('ATLAS MAP — FILLS AS YOU EXPLORE', x + 20, mapY);
  drawMinimap(ctx, state, x + 16, mapY + 12, width - 32, 218);
  const percent = exploredPercent(state);
  const barY = mapY + 242;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x + 20, barY, width - 96, 16, 8);
  ctx.fill();
  ctx.fillStyle = palette.accent;
  ctx.beginPath();
  ctx.roundRect(x + 20, barY, Math.max(14, (width - 96) * percent / 100), 16, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px system-ui, sans-serif';
  ctx.fillText(percent + '%', x + width - 66, barY + 15);

  const legendY = barY + 48;
  ctx.font = '600 15.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.88)';
  const legend = [
    '⚪ you    🟢 EXIT    🟡 key',
    '🔴 sentinel — vision cone = danger',
    'WASD / arrows walk · click = pathfind',
    'P pause · R restart · M mute',
  ];
  legend.forEach((line, i) => ctx.fillText(line, x + 20, legendY + i * 24));

  if (state.message) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath();
    ctx.roundRect(x + 16, VIEW.height - 64, width - 32, 48, 12);
    ctx.fill();
    ctx.strokeStyle = palette.accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(state.message, x + width / 2, VIEW.height - 35);
    ctx.textAlign = 'left';
  }
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '', cursorY = y;
  for (const word of words) {
    const trial = line ? line + ' ' + word : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else line = trial;
  }
  if (line) ctx.fillText(line, x, cursorY);
}

function overlayPanel(ctx, width, height) {
  const x = (VIEW.panelX - width) / 2;
  const y = VIEW.hudHeight + (VIEW.height - VIEW.hudHeight - height) / 2;
  ctx.fillStyle = 'rgba(4,2,14,0.62)';
  ctx.fillRect(0, VIEW.hudHeight, VIEW.panelX, VIEW.height - VIEW.hudHeight);
  const gradient = ctx.createLinearGradient(x, y, x, y + height);
  gradient.addColorStop(0, 'rgba(38,20,74,0.97)');
  gradient.addColorStop(1, 'rgba(16,8,38,0.97)');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 24);
  ctx.fill();
  ctx.strokeStyle = '#b78aff';
  ctx.lineWidth = 3;
  ctx.stroke();
  return { x, y };
}

export function drawStartScreen(ctx, state, time) {
  const { x, y } = overlayPanel(ctx, 640, 520);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd23e';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('◆ PRISM KEEP ◆', VIEW.panelX / 2, y + 78);
  ctx.fillStyle = '#e3c8ff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('the shifting crystal maze', VIEW.panelX / 2, y + 112);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('Grab the golden key, dodge the crystal sentinels,', VIEW.panelX / 2, y + 152);
  ctx.fillText('and escape through the glowing EXIT — timed & counted.', VIEW.panelX / 2, y + 178);
  ctx.font = '700 16.5px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('WASD / arrows walk · click a corridor to pathfind · P pause · R restart · M mute', VIEW.panelX / 2, y + 214);

  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '900 14px system-ui, sans-serif';
  ctx.fillText('CHOOSE A KEEP', VIEW.panelX / 2, y + 254);
  state.levelButtons = LEVELS.map((level, i) => {
    const buttonX = x + 36 + i * 118;
    const buttonY = y + 270;
    const selected = state.level.index === i;
    ctx.fillStyle = selected ? level.palette.accent : 'rgba(255,255,255,0.1)';
    ctx.beginPath();
    ctx.roundRect(buttonX, buttonY, 104, 86, 14);
    ctx.fill();
    ctx.strokeStyle = level.palette.accent;
    ctx.lineWidth = selected ? 3.5 : 1.6;
    ctx.stroke();
    ctx.fillStyle = selected ? '#12081f' : '#ffffff';
    ctx.font = '900 30px system-ui, sans-serif';
    ctx.fillText(String(i + 1), buttonX + 52, buttonY + 40);
    ctx.font = '800 12.5px system-ui, sans-serif';
    const words = level.name.split(' ');
    ctx.fillText(words[0], buttonX + 52, buttonY + 60);
    ctx.fillText(words[1] || '', buttonX + 52, buttonY + 76);
    return { x: buttonX, y: buttonY, width: 104, height: 86, levelIndex: i };
  });

  const pulse = 1 + Math.sin(time * 4) * 0.03;
  ctx.save();
  ctx.translate(VIEW.panelX / 2, y + 428);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#3dff8e';
  ctx.beginPath();
  ctx.roundRect(-170, -32, 340, 64, 32);
  ctx.fill();
  ctx.fillStyle = '#06240f';
  ctx.font = '900 27px system-ui, sans-serif';
  ctx.fillText('▶  ENTER THE KEEP', 0, 10);
  ctx.restore();
  state.startButton = { x: VIEW.panelX / 2 - 170, y: y + 396, width: 340, height: 64 };
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText('5 biomes · ice slides · portals · switches · lava · a lantern in the dark', VIEW.panelX / 2, y + 492);
  ctx.textAlign = 'left';
}

export function drawPauseScreen(ctx) {
  const { y } = overlayPanel(ctx, 420, 240);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px system-ui, sans-serif';
  ctx.fillText('⏸ PAUSED', VIEW.panelX / 2, y + 92);
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Press P or Enter to keep exploring', VIEW.panelX / 2, y + 140);
  ctx.fillText('R restarts this keep', VIEW.panelX / 2, y + 172);
  ctx.textAlign = 'left';
}

export function drawWinScreen(ctx, state, time) {
  const { y } = overlayPanel(ctx, 600, 500);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3dff8e';
  ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText('🏆 YOU ESCAPED!', VIEW.panelX / 2, y + 76);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 21px system-ui, sans-serif';
  ctx.fillText(state.level.name + ' cleared', VIEW.panelX / 2, y + 112);
  // Stars pop in one by one.
  for (let i = 0; i < 3; i++) {
    const earned = i < state.winStars;
    const pop = Math.min(1, Math.max(0, (time - state.winAt) * 2.4 - i * 0.45));
    ctx.save();
    ctx.translate(VIEW.panelX / 2 + (i - 1) * 104, y + 178);
    ctx.scale(0.4 + pop * 0.6, 0.4 + pop * 0.6);
    ctx.globalAlpha = earned ? 1 : 0.25;
    ctx.font = '84px system-ui, sans-serif';
    ctx.fillText(earned ? '⭐' : '☆', 0, 30);
    ctx.restore();
  }
  const rows = [
    ['⏱ Time', formatClock(state.elapsed)],
    ['👣 Moves / par', state.moves + ' / ' + state.maze.par],
    ['💎 Gems', state.gemsTaken + ' / ' + state.gemsTotal],
    ['❤️ Hearts left', String(state.hearts)],
    ['🗺 Explored', exploredPercent(state) + '%'],
    ['⭐ SCORE', String(state.score)],
  ];
  rows.forEach(([label, value], i) => {
    const rowY = y + 248 + i * 34;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.beginPath();
    ctx.roundRect(VIEW.panelX / 2 - 190, rowY - 24, 380, 30, 9);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '700 18px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, VIEW.panelX / 2 - 172, rowY);
    ctx.fillStyle = '#ffd23e';
    ctx.font = '900 19px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(value, VIEW.panelX / 2 + 172, rowY);
  });
  const lastLevel = state.level.index >= LEVELS.length - 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3dff8e';
  ctx.beginPath();
  ctx.roundRect(VIEW.panelX / 2 - 200, y + 468 - 34, 400, 56, 28);
  ctx.fill();
  ctx.fillStyle = '#06240f';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.fillText(lastLevel ? '▶  PLAY AGAIN (ENTER)' : '▶  NEXT KEEP (ENTER)', VIEW.panelX / 2, y + 468 + 2);
  state.startButton = { x: VIEW.panelX / 2 - 200, y: y + 434, width: 400, height: 56 };
  ctx.textAlign = 'left';
}

export function drawLoseScreen(ctx, state) {
  const { y } = overlayPanel(ctx, 540, 360);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff4d6d';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText('💔 THE KEEP WINS', VIEW.panelX / 2, y + 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px system-ui, sans-serif';
  ctx.fillText('The sentinels caught you in ' + state.level.name + '.', VIEW.panelX / 2, y + 130);
  ctx.fillText('Time ' + formatClock(state.elapsed) + ' · Moves ' + state.moves +
    ' · Gems ' + state.gemsTaken + '/' + state.gemsTotal, VIEW.panelX / 2, y + 168);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath();
  ctx.roundRect(VIEW.panelX / 2 - 180, y + 216, 360, 60, 30);
  ctx.fill();
  ctx.fillStyle = '#2a1a02';
  ctx.font = '900 25px system-ui, sans-serif';
  ctx.fillText('↻  TRY AGAIN (ENTER)', VIEW.panelX / 2, y + 255);
  state.startButton = { x: VIEW.panelX / 2 - 180, y: y + 216, width: 360, height: 60 };
  ctx.textAlign = 'left';
}
