// game-state.js
// Owns the shape of game state and the small set of pure transitions on it.
// No DOM, no rendering.

const COLOR_PALETTE = [
  { name: 'Biru', hex: '#3B82F6' },
  { name: 'Kuning', hex: '#FBBF24' },
  { name: 'Hijau', hex: '#10B981' },
  { name: 'Merah', hex: '#EF4444' },
  { name: 'Oranye', hex: '#F97316' },
  { name: 'Ungu', hex: '#8B5CF6' },
  { name: 'Teal', hex: '#06B6D4' },
  { name: 'Pink', hex: '#EC4899' },
];

export function getColorPalette() {
  return COLOR_PALETTE;
}

export function createGameState(playerConfigs) {
  const players = playerConfigs.map((cfg, armIndex) => ({
    id: `p${armIndex}`,
    name: cfg.name && cfg.name.trim() ? cfg.name.trim() : `Pemain ${armIndex + 1}`,
    armIndex,
    color: COLOR_PALETTE[armIndex].hex,
    colorName: COLOR_PALETTE[armIndex].name,
    pawns: [0, 1, 2, 3].map((i) => ({ id: i, pathStep: -1 })),
    finished: false,
    finishRank: null,
  }));

  return {
    players,
    currentPlayerIndex: 0,
    diceValue: null,
    turnPhase: 'ROLL',
    consecutiveSixes: 0,
    rankings: [],
    gameOver: false,
  };
}

export function currentPlayer(gameState) {
  return gameState.players[gameState.currentPlayerIndex];
}

export function activePlayers(gameState) {
  return gameState.players.filter((p) => !p.finished);
}

export function advanceToNextPlayer(gameState) {
  const total = gameState.players.length;
  let next = gameState.currentPlayerIndex;
  for (let i = 0; i < total; i++) {
    next = (next + 1) % total;
    if (!gameState.players[next].finished) {
      gameState.currentPlayerIndex = next;
      return;
    }
  }
}

export function markPlayerFinished(gameState, playerIndex) {
  const player = gameState.players[playerIndex];
  if (player.finished) return;
  player.finished = true;
  player.finishRank = gameState.rankings.length + 1;
  gameState.rankings.push(player.id);

  const remaining = activePlayers(gameState);
  if (remaining.length <= 1) {
    gameState.gameOver = true;
    if (remaining.length === 1) {
      remaining[0].finished = true;
      remaining[0].finishRank = gameState.rankings.length + 1;
      gameState.rankings.push(remaining[0].id);
    }
  }
}
