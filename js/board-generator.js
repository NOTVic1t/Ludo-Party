// board-generator.js
// Procedural N-arm radial Ludo board (N = 4..8 players).
// Pure geometry/topology — returns plain data. No DOM access here.
//
// Model: ONE shared ring of (13 * N) cells (13 matches classic Ludo's
// per-color loop segment). Each arm "owns" a 13-cell slice of the ring
// starting at its entry point. Safe cells sit at each arm's entry (offset 0)
// and at offset 8 — identical spacing to real Ludo. After a pawn completes
// the ring relative to its own entry, it peels into a private 6-cell home
// stretch (a straight radial spoke) that only that color ever occupies.

const CELLS_PER_ARM = 13;
const STRETCH_LEN = 6;
const STAR_OFFSET = 8;

const CX = 500;
const CY = 500;
const HUB_RADIUS = 65;
const STRETCH_INNER_R = 92;
const STRETCH_OUTER_R = 328;
const RING_RADIUS = 365;
const YARD_RADIUS = 438;
const YARD_SIZE = 186;

function toXY(radius, angleDeg) {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: CX + radius * Math.cos(rad),
    y: CY + radius * Math.sin(rad),
  };
}

function buildYardSlots(center) {
  const offset = 46;
  return [
    { x: center.x - offset, y: center.y - offset },
    { x: center.x + offset, y: center.y - offset },
    { x: center.x - offset, y: center.y + offset },
    { x: center.x + offset, y: center.y + offset },
  ];
}

export function generateBoard(playerCount) {
  const N = playerCount;
  if (!Number.isInteger(N) || N < 4 || N > 8) {
    throw new Error(`[Ludo] generateBoard: playerCount must be 4-8, got ${N}`);
  }

  const mainTrackLength = N * CELLS_PER_ARM;
  const totalPathLength = mainTrackLength + STRETCH_LEN;
  const anglePerCell = 360 / mainTrackLength;
  const ringCellAngle = (i) => -90 + anglePerCell * i;

  const ringCells = [];
  for (let i = 0; i < mainTrackLength; i++) {
    const { x, y } = toXY(RING_RADIUS, ringCellAngle(i));
    ringCells.push({ index: i, x, y, ownerArm: Math.floor(i / CELLS_PER_ARM) });
  }

  const safeCells = new Set();
  for (let k = 0; k < N; k++) {
    safeCells.add(k * CELLS_PER_ARM);
    safeCells.add(k * CELLS_PER_ARM + STAR_OFFSET);
  }

  const arms = [];
  for (let k = 0; k < N; k++) {
    const entryIndex = k * CELLS_PER_ARM;
    const centerAngle = ringCellAngle(entryIndex + CELLS_PER_ARM / 2);

    const stretchCells = [];
    for (let j = 0; j < STRETCH_LEN; j++) {
      const t = j / (STRETCH_LEN - 1);
      const r = STRETCH_OUTER_R + (STRETCH_INNER_R - STRETCH_OUTER_R) * t;
      const { x, y } = toXY(r, centerAngle);
      stretchCells.push({ index: j, x, y });
    }

    const yardCenter = toXY(YARD_RADIUS, centerAngle);
    const yardSlots = buildYardSlots(yardCenter);
    const hubSlot = toXY(HUB_RADIUS * 0.55, centerAngle);

    arms.push({ armIndex: k, entryIndex, centerAngle, stretchCells, yardCenter, yardSlots, hubSlot });
  }

  return {
    N,
    mainTrackLength,
    stretchLen: STRETCH_LEN,
    totalPathLength,
    cx: CX,
    cy: CY,
    hubRadius: HUB_RADIUS,
    ringRadius: RING_RADIUS,
    yardSize: YARD_SIZE,
    ringCells,
    safeCells,
    arms,
  };
}

// pathStep: -1 = yard, 0..mainTrackLength-1 = on shared ring,
// mainTrackLength..totalPathLength-1 = in private home stretch (last index = finished)
export function boardCellForPathStep(boardData, armIndex, pathStep) {
  const arm = boardData.arms[armIndex];
  if (pathStep < 0) return { zone: 'yard' };
  if (pathStep < boardData.mainTrackLength) {
    const globalIndex = (arm.entryIndex + pathStep) % boardData.mainTrackLength;
    return { zone: 'ring', globalIndex, ...boardData.ringCells[globalIndex] };
  }
  const stretchIdx = pathStep - boardData.mainTrackLength;
  if (stretchIdx < boardData.stretchLen) {
    return { zone: 'stretch', stretchIdx, ...arm.stretchCells[stretchIdx] };
  }
  return { zone: 'home', ...arm.hubSlot };
}

export function isSafeCellIndex(boardData, globalIndex) {
  return boardData.safeCells.has(globalIndex);
}
