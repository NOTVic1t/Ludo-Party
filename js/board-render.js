// board-render.js
// Consumes board-generator.js data and renders it as SVG. Owns pawn
// positioning/animation on screen. No game-rule logic lives here.

const PALETTE = ['#3B82F6', '#FBBF24', '#10B981', '#EF4444', '#F97316', '#8B5CF6', '#06B6D4', '#EC4899'];

export function renderBoard(container, boardData, gameState) {
  container.innerHTML = buildBoardSVG(boardData);
  placeAllPawns(container, boardData, gameState);
}

function buildBoardSVG(boardData) {
  const { ringCells, arms, safeCells, cx, cy, hubRadius, ringRadius, yardSize, mainTrackLength } = boardData;
  const cellArc = (2 * Math.PI * ringRadius) / mainTrackLength;
  const ringCellR = Math.max(7, Math.min(15, cellArc * 0.34));

  let svg = `<svg viewBox="0 0 1000 1000" class="ludo-board" xmlns="http://www.w3.org/2000/svg">`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${ringRadius + ringCellR + 8}" class="board-backdrop"/>`;
  svg += `<circle cx="${cx}" cy="${cy}" r="${ringRadius - ringCellR - 4}" class="board-inner-backdrop"/>`;

  arms.forEach((arm, k) => {
    const entryCell = ringCells[arm.entryIndex];
    svg += `<line x1="${arm.yardCenter.x.toFixed(1)}" y1="${arm.yardCenter.y.toFixed(1)}" x2="${entryCell.x.toFixed(1)}" y2="${entryCell.y.toFixed(1)}" class="guide-line" style="stroke:${PALETTE[k]}"/>`;
  });

  ringCells.forEach((cell) => {
    const isSafe = safeCells.has(cell.index);
    const color = PALETTE[cell.ownerArm];
    svg += `<circle cx="${cell.x.toFixed(1)}" cy="${cell.y.toFixed(1)}" r="${ringCellR.toFixed(1)}" class="ring-cell${isSafe ? ' safe-cell' : ''}" style="--owner-color:${color}" data-cell-index="${cell.index}"/>`;
    if (isSafe) svg += starMark(cell.x, cell.y, ringCellR * 1.05);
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
      svg += `<rect x="${(cell.x - 13).toFixed(1)}" y="${(cell.y - 13).toFixed(1)}" width="26" height="26" rx="7" class="stretch-cell" fill="${color}"/>`;
    });
  });

  svg += `<circle cx="${cx}" cy="${cy}" r="${hubRadius}" class="hub-ring"/>`;
  arms.forEach((arm, k) => {
    svg += `<circle cx="${arm.hubSlot.x.toFixed(1)}" cy="${arm.hubSlot.y.toFixed(1)}" r="11" class="hub-slot" fill="${PALETTE[k]}"/>`;
  });

  arms.forEach((arm, k) => {
    const color = PALETTE[k];
    const half = yardSize / 2;
    svg += `<g class="yard-group">
      <rect x="${(arm.yardCenter.x - half).toFixed(1)}" y="${(arm.yardCenter.y - half).toFixed(1)}" width="${yardSize}" height="${yardSize}" rx="24" fill="${color}" class="yard-box"/>
      <rect x="${(arm.yardCenter.x - half + 16).toFixed(1)}" y="${(arm.yardCenter.y - half + 16).toFixed(1)}" width="${yardSize - 32}" height="${yardSize - 32}" rx="16" class="yard-inner"/>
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
        <circle r="15" class="pawn-shadow" cy="3"/>
        <circle r="15" class="pawn-body" fill="${player.color}"/>
        <circle r="15" class="pawn-outline"/>
        <circle r="5.5" class="pawn-highlight-dot"/>
      `;
      svg.appendChild(g);
    });
  });
}

export function updatePawnPosition(container, boardData, playerIndex, pawnIndex, armIndex, pathStep) {
  const g = container.querySelector(`[data-pawn="${playerIndex}-${pawnIndex}"]`);
  if (!g) return;
  const pos = pawnPosition(boardData, armIndex, pathStep, pawnIndex);
  g.setAttribute('transform', `translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)})`);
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
