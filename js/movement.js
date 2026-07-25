// movement.js
// Classic Ludo movement rules generalized over the radial board:
// - Yard pawn needs a 6 to enter at path step 0.
// - A pawn may move forward by the dice value only if it does not overshoot
//   the final home-stretch cell.
// - Landing on a non-safe shared-ring cell occupied by an opponent sends
//   that opponent's pawn(s) back to their yard.
// - Same-colour pawns may stack (no blocking rule).
import { boardCellForPathStep, isSafeCellIndex } from './board-generator.js';

export function computeMovablePawns(player, diceValue, boardData) {
  const movable = [];
  player.pawns.forEach((pawn, idx) => {
    if (pawn.pathStep === -1) {
      if (diceValue === 6) movable.push(idx);
      return;
    }
    const newStep = pawn.pathStep + diceValue;
    if (newStep <= boardData.totalPathLength - 1) movable.push(idx);
  });
  return movable;
}

export function executeMove(gameState, playerIndex, pawnIndex, diceValue, boardData) {
  const player = gameState.players[playerIndex];
  const pawn = player.pawns[pawnIndex];

  const prevStep = pawn.pathStep;
  const newStep = prevStep === -1 ? 0 : prevStep + diceValue;
  pawn.pathStep = newStep;

  const result = {
    playerIndex,
    pawnIndex,
    fromStep: prevStep,
    toStep: newStep,
    captured: [],
    reachedSafeZone: false,
    finished: false,
  };

  const cell = boardCellForPathStep(boardData, player.armIndex, newStep);

  if (cell.zone === 'ring') {
    if (isSafeCellIndex(boardData, cell.globalIndex)) {
      result.reachedSafeZone = true;
    } else {
      gameState.players.forEach((otherPlayer, otherIdx) => {
        if (otherIdx === playerIndex) return;
        otherPlayer.pawns.forEach((otherPawn, otherPawnIdx) => {
          if (otherPawn.pathStep === -1) return;
          const otherCell = boardCellForPathStep(boardData, otherPlayer.armIndex, otherPawn.pathStep);
          if (otherCell.zone === 'ring' && otherCell.globalIndex === cell.globalIndex) {
            otherPawn.pathStep = -1;
            result.captured.push({ playerIndex: otherIdx, pawnIndex: otherPawnIdx });
          }
        });
      });
    }
  }

  if (newStep === boardData.totalPathLength - 1) {
    result.finished = true;
  }

  return result;
}

export function isPawnFinished(pawn, boardData) {
  return pawn.pathStep === boardData.totalPathLength - 1;
}

export function playerHasWon(player, boardData) {
  return player.pawns.every((p) => isPawnFinished(p, boardData));
}

export function applySkipPenalty(player, pawnIndex, steps) {
  const pawn = player.pawns[pawnIndex];
  if (pawn.pathStep === -1) return;
  const newStep = pawn.pathStep - steps;
  pawn.pathStep = newStep < 0 ? -1 : newStep;
}
