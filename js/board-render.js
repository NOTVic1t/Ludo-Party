// board-render.js
// Consumes board-generator.js data and renders it as SVG. Owns pawn
// positioning/animation on screen. No game-rule logic lives here.
import { boundaryPoint } from './board-generator.js';

const PALETTE = ['#3B82F6', '#FBBF24', '#10B981', '#EF4444', '#F97316', '#8B5CF6', '#06B6D4', '#EC4899'];
const HOP_MS = 230;
const CAPTURE_MS = 380;

export function renderBoard(container, boardData, gameState) {
  container.innerHTML = buildBoardSVG(boardData);
  placeAllPawns(container, boardData, gameState);
}

function backdropPathD(halfSize, N) {
  const samples = 160;
  const pts = [];
  for (let i = 0; i < samples; i++) {
    const angle = (360 / samples) * i;
    const p = boundaryPoint(halfSize, angle, N);
    pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`);
  }
  return `M ${pts.join(' L ')} Z`;
}

// Cell "radius" (half-width of the square tile) sized from the REAL
// distance between adjacent ring cells, not a circumference estimate —
// fills most of the available gap for big, clearly-separated tiles while
// guaranteeing no overlap, at any N.
function measureRingCellRadius(ringCells) {
  let minDist = Infinity;
  for (let i = 0; i < ringCells.length; i++) {
    const a = ringCells[i];
    const b = ringCells[(i + 1) % ringCells.length];
    minDist = Math.min(minDist, Math.hypot(a.x - b.x, a.y - b.y));
  }
  return Math.min(20, minDist * 0.4);
}

function buildBoardSVG(boardData) {
  const { N, ringCells, arms, safeCells, cx, cy, hubRadius, ringRadius, yardSize, mainTrackLength } = boardData;
  const ringCellR = measureRingCellRadius(ringCells);

  let svg = `<svg viewBox="0 0 1000 1000" class="ludo-board" xmlns="http://www.w3.org/2000/svg">`;
  svg += `<path d="${backdropPathD(ringRadius + ringCellR + 14, N)}" class="board-backdrop"/>`;
  svg += `<path d="${backdropPathD(ringRadius - ringCellR - 6, N)}" class="board-inner-backdrop"/>`;

  arms.forEach((arm, k) => {
    const entryCell = ringCells[arm.entryIndex];
    svg += `<line x1="${arm.yardCenter.x.toFixed(1)}" y1="${arm.yardCenter.y.toFixed(1)}" x2="${entryCell.x.toFixed(1)}" y2="${entryCell.y.toFixed(1)}" class="guide-line" style="stroke:${PALETTE[k]}"/>`;
  });

  ringCells.forEach((cell) => {
    const isSafe = safeCells.has(cell.index);
    const color = PALETTE[cell.ownerArm];
    svg += `<rect x="${(cell.x - ringCellR).toFixed(1)}" y="${(cell.y - ringCellR).toFixed(1)}" width="${(ringCellR * 2).toFixed(1)}" height="${(ringCellR * 2).toFixed(1)}" rx="${(ringCellR * 0.3).toFixed(1)}" class="ring-cell${isSafe ? ' safe-cell' : ''}" style="--owner-color:${color}" data-cell-index="${cell.index}"/>`;
    if (isSafe) svg += starMark(cell.x, cell.y, ringCellR * 1.15);
  });

  arms.forEach((arm, k) => {
    const entryCell = ringCells[arm.entryIndex];
    const nextCell = ringCells[(arm.entryIndex + 1) % mainTrackLength];
    const angle = (Math.atan2(nextCell.y - entryCell.y, nextCell.x - entryCell.x) * 180) / Math.PI;
    svg += `<g transform="translate(${entryCell.x.toFixed(1)},${entryCell.y.toFixed(1)}) rotate(${angle.toFixed(1)})"><polygon points="-6,-6 9,0 -6,6" fill="${PALETTE[k]}" class="entry-arrow"/></g>`;
  });

  arms.forEach((arm, k) => {
    const color = PALETTE[k];
    arm.stretchCells.forEach((cell) => {
      svg += `<rect x="${(cell.x - 13).toFixed(1)}" y="${(cell.y - 13).toFixed(1)}" width="26" height="26" rx="6" class="stretch-cell" fill="${color}"/>`;
    });
  });

  svg += `<path d="${backdropPathD(hubRadius, N)}" class="hub-ring"/>`;
  arms.forEach((arm, k) => {
    svg += `<circle cx="${arm.hubSlot.x.toFixed(1)}" cy="${arm.hubSlot.y.toFixed(1)}" r="11" class="hub-slot" fill="${PALETTE[k]}"/>`;
  });

  arms.forEach((arm, k) => {
    const color = PALETTE[k];
    const half = yardSize / 2;
    svg += `<g class="yard-group">
      <rect x="${(arm.yardCenter.x - half).toFixed(1)}" y="${(arm.yardCenter.y - half).toFixed(1)}" width="${yardSize}" height="${yardSize}" rx="18" fill="${color}" class="yard-box"/>
      <rect x="${(arm.yardCenter.x - half + 13).toFixed(1)}" y="${(arm.yardCenter.y - half + 13).toFixed(1)}" width="${yardSize - 26}" height="${yardSize - 26}" rx="12" class="yard-inner"/>
    </g>`;
  });

  svg += `</svg>`;
  return svg;
}

function starMark(x, y, r) {
  const points = [];
  for (let i = 0; i < 10; i++) {
    const rad = (Math.PI / 5) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.45;
    points.push(`${(x + rr * Math.cos(rad)).toFixed(1)},${(y + rr * Math.sin(rad)).toFixed(1)}`);
  }
  return `<polygon points="${points.join(' ')}" class="star-mark"/>`;
}

function pawnPosition(boardData, armIndex, pathStep, pawnSlotIdx) {
  const arm = boardData.arms[armIndex];
  if (pathStep === -1) return arm.yardSlots[pawnSlotIdx];
  if (pathStep < boardData.mainTrackLength) {
    const globalIndex = (arm.entryIndex + pathStep) % boardData.mainTrackLength;
    return boardData.ringCells[globalIndex];
  }
  const stretchIdx = pathStep - boardData.mainTrackLength;
  if (stretchIdx < boardData.stretchLen) return arm.stretchCells[stretchIdx];
  return arm.hubSlot;
}

function setPawnTransform(g, pos) {
  g.setAttribute('transform', `translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)})`);
}

function placeAllPawns(container, boardData, gameState) {
  const svg = container.querySelector('svg');
  const svgNS = 'http://www.w3.org/2000/svg';
  gameState.players.forEach((player, pIdx) => {
    player.pawns.forEach((pawn, pawnIdx) => {
      const pos = pawnPosition(boardData, player.armIndex, pawn.pathStep, pawnIdx);
      const g = document.createElementNS(svgNS, 'g');
      g.setAttribute('data-pawn', `${pIdx}-${pawnIdx}`);
      g.setAttribute('class', 'pawn-group');
      g.setAttribute('transform', `translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)})`);
      g.innerHTML = `
        <g class="pawn-hop">
          <circle r="15" class="pawn-shadow" cy="3"/>
          <circle r="15" class="pawn-body" fill="${player.color}"/>
          <circle r="15" class="pawn-outline"/>
          <circle r="5.5" class="pawn-highlight-dot"/>
        </g>
      `;
      svg.appendChild(g);
    });
  });
}

// Builds the sequence of intermediate pathSteps to hop through, forward or
// backward, including the yard <-> board edges (-1). Used for both normal
// moves and the backward skip-penalty.
function buildStepSequence(fromStep, toStep) {
  const steps = [];
  if (toStep === fromStep) return steps;
  if (toStep > fromStep) {
    const start = fromStep === -1 ? 0 : fromStep + 1;
    for (let s = start; s <= toStep; s++) steps.push(s);
  } else {
    for (let s = fromStep - 1; s >= toStep; s--) steps.push(s);
  }
  return steps;
}

function retrigger(el, className) {
  if (!el) return;
  el.classList.remove(className);
  // eslint-disable-next-line no-void
  void el.getBoundingClientRect();
  el.classList.add(className);
}

// Animates a pawn hopping cell-by-cell along its real board path (forward
// for a normal move, backward for the skip-penalty) rather than sliding
// straight from A to B — matches how a physical Ludo pawn is actually moved.
export function animatePawnAlongPath(container, boardData, playerIndex, pawnIndex, armIndex, fromStep, toStep, { onDone } = {}) {
  const g = container.querySelector(`[data-pawn="${playerIndex}-${pawnIndex}"]`);
  if (!g) { if (onDone) onDone(); return; }
  const hopInner = g.querySelector('.pawn-hop');
  const steps = buildStepSequence(fromStep, toStep);

  if (steps.length === 0) { if (onDone) onDone(); return; }

  g.style.transitionDuration = `${HOP_MS}ms`;
  let i = 0;
  function hopNext() {
    if (i >= steps.length) { if (onDone) onDone(); return; }
    const pos = pawnPosition(boardData, armIndex, steps[i], pawnIndex);
    setPawnTransform(g, pos);
    retrigger(hopInner, 'hop-bounce');
    i += 1;
    setTimeout(hopNext, HOP_MS);
  }
  hopNext();
}

// Captured pawns are "sent home" instantly rather than walked back — a
// quick pop/fade back to their yard slot, distinct from a normal hop.
export function animatePawnCapture(container, boardData, playerIndex, pawnIndex, armIndex, { onDone } = {}) {
  const g = container.querySelector(`[data-pawn="${playerIndex}-${pawnIndex}"]`);
  if (!g) { if (onDone) onDone(); return; }
  const hopInner = g.querySelector('.pawn-hop');
  g.style.transitionDuration = `${CAPTURE_MS}ms`;
  retrigger(hopInner, 'capture-poof');
  const pos = pawnPosition(boardData, armIndex, -1, pawnIndex);
  setPawnTransform(g, pos);
  setTimeout(() => { if (onDone) onDone(); }, CAPTURE_MS);
}

// Instant reposition, no animation — kept for cases that don't want a hop
// (e.g. a future "reset board" feature).
export function updatePawnPosition(container, boardData, playerIndex, pawnIndex, armIndex, pathStep) {
  const g = container.querySelector(`[data-pawn="${playerIndex}-${pawnIndex}"]`);
  if (!g) return;
  const prevDuration = g.style.transitionDuration;
  g.style.transitionDuration = '0ms';
  setPawnTransform(g, pawnPosition(boardData, armIndex, pathStep, pawnIndex));
  requestAnimationFrame(() => { g.style.transitionDuration = prevDuration; });
}

export function highlightMovablePawns(container, playerIndex, movablePawnIndices) {
  movablePawnIndices.forEach((pawnIdx) => {
    const g = container.querySelector(`[data-pawn="${playerIndex}-${pawnIdx}"]`);
    if (g) g.classList.add('pawn-movable');
  });
}

export function clearPawnHighlights(container) {
  container.querySelectorAll('.pawn-movable').forEach((g) => g.classList.remove('pawn-movable'));
}
