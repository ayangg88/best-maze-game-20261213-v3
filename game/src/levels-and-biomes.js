// The five keeps of Prism Keep. Each biome re-skins the maze and adds one
// mechanic that changes how a route is planned, not just how it looks.

export const LEVELS = [
  {
    index: 0, name: 'Ember Halls', mechanic: 'key-door',
    width: 19, height: 15, braid: 0.10, sentinels: 2, sentinelSpeed: 74,
    gems: 6, hazards: 0,
    lesson: 'Find the golden key — it opens the ember door and the EXIT.',
    palette: {
      sky: '#1a0b16', floorA: '#4a2438', floorB: '#552a3e', floorGlow: '#ff9a3c',
      wallTop: '#8e3b5e', wallSide: '#5c2240', wallEdge: '#ffb37a',
      crystal: '#ffcf6e', accent: '#ff9a3c', panel: '#2a1220',
    },
  },
  {
    index: 1, name: 'Frost Vault', mechanic: 'ice-slide',
    width: 21, height: 15, braid: 0.12, sentinels: 3, sentinelSpeed: 82,
    gems: 7, hazards: 26,
    lesson: 'Ice tiles slide you forward. Ride them — or brake early.',
    palette: {
      sky: '#06121f', floorA: '#17384f', floorB: '#1c425c', floorGlow: '#7fe7ff',
      wallTop: '#3d7ea6', wallSide: '#24506e', wallEdge: '#c9f4ff',
      crystal: '#aef3ff', accent: '#57d7ff', panel: '#0d2233',
    },
  },
  {
    index: 2, name: 'Verdant Ruins', mechanic: 'switch-gate',
    width: 23, height: 17, braid: 0.14, sentinels: 3, sentinelSpeed: 90,
    gems: 8, hazards: 0,
    lesson: 'Step on the moss switch to drop the vine gate. Portals shortcut.',
    palette: {
      sky: '#071a10', floorA: '#1e4028', floorB: '#24492e', floorGlow: '#b6ff7a',
      wallTop: '#3f7d46', wallSide: '#27522f', wallEdge: '#d8ffb0',
      crystal: '#c6ff8a', accent: '#7ee787', panel: '#10281a',
    },
  },
  {
    index: 3, name: 'Magma Depths', mechanic: 'timed-gate',
    width: 25, height: 19, braid: 0.15, sentinels: 4, sentinelSpeed: 98,
    gems: 9, hazards: 18,
    lesson: 'Lava cracks burn. The magma gate only stays open 12 seconds.',
    palette: {
      sky: '#170806', floorA: '#3d1a12', floorB: '#472016', floorGlow: '#ff5a2a',
      wallTop: '#7a3520', wallSide: '#4d2013', wallEdge: '#ffb03a',
      crystal: '#ffd23e', accent: '#ff7a2a', panel: '#2a120b',
    },
  },
  {
    index: 4, name: 'Void Crown', mechanic: 'darkness',
    width: 27, height: 21, braid: 0.16, sentinels: 4, sentinelSpeed: 112,
    gems: 10, hazards: 0,
    lesson: 'Your lantern is the only light. The Crown Sentinel guards the EXIT.',
    palette: {
      sky: '#05030f', floorA: '#241a4a', floorB: '#2a2054', floorGlow: '#b78aff',
      wallTop: '#5b439e', wallSide: '#38276b', wallEdge: '#e3c8ff',
      crystal: '#e0aaff', accent: '#b78aff', panel: '#170f33',
    },
  },
];

export function levelForIndex(index) {
  return LEVELS[Math.max(0, Math.min(LEVELS.length - 1, index))];
}

export function starRatingForRun(moves, par, gemsTaken, gemsTotal, heartsLeft) {
  let stars = 1;
  if (moves <= Math.round(par * 1.7) && heartsLeft >= 2) stars = 2;
  if (moves <= Math.round(par * 1.25) && gemsTaken >= Math.ceil(gemsTotal * 0.7) && heartsLeft === 3) stars = 3;
  return stars;
}

export function scoreForRun(base, gemsTaken, seconds, moves, par, heartsLeft) {
  const timeBonus = Math.max(0, 900 - seconds * 4);
  const routeBonus = Math.max(0, (par * 2 - moves) * 6);
  return base + gemsTaken * 150 + timeBonus + routeBonus + heartsLeft * 200;
}
