// main.js
// Orchestrates screens, wires DOM events, and drives the turn state machine.
// Game-rule logic lives in movement.js/game-state.js; this file just calls it.
import { generateBoard } from './board-generator.js';
import { renderBoard, animatePawnAlongPath, animatePawnCapture, highlightMovablePawns, clearPawnHighlights } from './board-render.js';
import { createGameState, currentPlayer, advanceToNextPlayer, markPlayerFinished, getColorPalette } from './game-state.js';
import { computeMovablePawns, executeMove, isPawnFinished, applySkipPenalty } from './movement.js';
import { rollDie, animateDiceTo, resetDiceVisual } from './dice.js';
import { shouldTrigger, drawCard } from './challenge-engine.js';
import { initSettingsPanel, getCurrentSettings } from './settings.js';

const state = { boardData: null, gameState: null };
let pendingSelection = null; // { movable, value, settings } while awaiting manual pawn pick

const screens = {
  setup: document.getElementById('screen-setup'),
  game: document.getElementById('screen-game'),
  gameover: document.getElementById('screen-gameover'),
};

function showScreen(name) {
  Object.values(screens).forEach((el) => el.classList.remove('active'));
  screens[name].classList.add('active');
}

function escapeAttr(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML.replace(/"/g, '&quot;');
}

function boardWrapper() {
  return document.getElementById('board-wrapper');
}

// ---------- Setup screen ----------

function buildSetupPlayerRows(n) {
  const palette = getColorPalette();
  const container = document.getElementById('player-rows');
  const existingValues = Array.from(container.querySelectorAll('input[data-player-name]')).map((i) => i.value);
  container.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const row = document.createElement('div');
    row.className = 'player-row';
    row.innerHTML = `
      <span class="player-swatch" style="background:${palette[i].hex}"></span>
      <input type="text" data-player-name maxlength="18" placeholder="Pemain ${i + 1}" value="${existingValues[i] ? escapeAttr(existingValues[i]) : ''}">
      <span class="player-color-name">${palette[i].name}</span>
    `;
    container.appendChild(row);
  }
}

function startGame() {
  const n = Number(document.getElementById('player-count').value);
  const names = Array.from(document.querySelectorAll('input[data-player-name]')).map((i) => i.value);
  const playerConfigs = names.slice(0, n).map((name) => ({ name }));

  state.boardData = generateBoard(n);
  state.gameState = createGameState(playerConfigs);
  pendingSelection = null;

  renderBoard(boardWrapper(), state.boardData, state.gameState);
  attachPawnClickHandlers();
  refreshTurnUI();
  resetDiceVisual(document.getElementById('dice-cube'));
  clearStatusLog();
  setStatus(`Giliran ${currentPlayer(state.gameState).name}. Klik dadu atau tekan Space buat roll.`);
  setRollEnabled(true);

  showScreen('game');
}

function attachPawnClickHandlers() {
  boardWrapper().querySelectorAll('[data-pawn]').forEach((el) => {
    el.addEventListener('click', () => {
      const [pIdx, pawnIdx] = el.dataset.pawn.split('-').map(Number);
      onPawnClicked(pIdx, pawnIdx);
    });
  });
}

// ---------- Turn state machine ----------

function handleRollClick() {
  if (!state.gameState || state.gameState.turnPhase !== 'ROLL') return;
  state.gameState.turnPhase = 'BUSY';
  setRollEnabled(false);
  const value = rollDie();
  const cube = document.getElementById('dice-cube');
  animateDiceTo(cube, value, { onDone: () => onDiceResolved(value) });
}

function onDiceResolved(value) {
  state.gameState.diceValue = value;
  const player = currentPlayer(state.gameState);
  const movable = computeMovablePawns(player, value, state.boardData);
  const settings = getCurrentSettings();

  if (movable.length === 0) {
    setStatus(`${player.name} roll ${value}, gak ada pawn yang bisa jalan.`);
    finalizeTurnStep(value, false);
    return;
  }

  if (movable.length === 1) {
    resolveMoveFor(player, movable[0], value, settings);
    return;
  }

  pendingSelection = { movable, value, settings };
  highlightMovablePawns(boardWrapper(), state.gameState.currentPlayerIndex, movable);
  setStatus(`${player.name} roll ${value}. Pilih pawn yang mau jalan.`);
}

function onPawnClicked(playerIndex, pawnIndex) {
  if (!pendingSelection) return;
  if (playerIndex !== state.gameState.currentPlayerIndex) return;
  if (!pendingSelection.movable.includes(pawnIndex)) return;

  const { value, settings } = pendingSelection;
  const player = currentPlayer(state.gameState);
  clearPawnHighlights(boardWrapper());
  pendingSelection = null;
  resolveMoveFor(player, pawnIndex, value, settings);
}

function resolveMoveFor(player, pawnIndex, value, settings) {
  const playerIndex = state.gameState.currentPlayerIndex;
  const result = executeMove(state.gameState, playerIndex, pawnIndex, value, state.boardData);

  animatePawnAlongPath(boardWrapper(), state.boardData, playerIndex, pawnIndex, player.armIndex, result.fromStep, result.toStep, {
    onDone: () => afterMoveAnimated(player, pawnIndex, value, settings, result),
  });
}

// Runs once the pawn has visibly hopped to its destination: any captured
// pawns pop back to their yards next, then status/challenge/turn-advance —
// keeps the board never "jumping" while game state races ahead of it.
function afterMoveAnimated(player, pawnIndex, value, settings, result) {
  const playerIndex = state.gameState.currentPlayerIndex;

  const captureAnims = result.captured.map((cap) => new Promise((resolve) => {
    const capPlayer = state.gameState.players[cap.playerIndex];
    animatePawnCapture(boardWrapper(), state.boardData, cap.playerIndex, cap.pawnIndex, capPlayer.armIndex, { onDone: resolve });
  }));

  const proceed = () => {
    let statusMsg = `${player.name} jalanin pawn ${pawnIndex + 1} (+${value}).`;
    if (result.captured.length > 0) {
      const names = result.captured.map((c) => state.gameState.players[c.playerIndex].name).join(', ');
      statusMsg += ` Capture: ${names}!`;
    }
    if (result.finished) statusMsg += ' Pawn sampai home!';
    setStatus(statusMsg);

    if (result.finished && player.pawns.every((p) => isPawnFinished(p, state.boardData))) {
      markPlayerFinished(state.gameState, playerIndex);
      setStatus(`${player.name} FINISH di posisi ke-${player.finishRank}!`);
    }

    renderPlayerPanel();

    let eventType = null;
    if (result.captured.length > 0) eventType = 'capture';
    else if (result.reachedSafeZone) eventType = 'safeZone';

    const rollSixTrigger = value === 6 && shouldTrigger('rollSix', settings);
    const randomTrigger = shouldTrigger('random', settings);
    const willChallenge = (eventType && shouldTrigger(eventType, settings)) || rollSixTrigger || randomTrigger;

    if (state.gameState.gameOver) {
      setTimeout(showGameOver, willChallenge ? 300 : 700);
      return;
    }

    if (willChallenge) {
      openChallengeModal({ player, pawnIndex, settings });
    } else {
      finalizeTurnStep(value);
    }
  };

  if (captureAnims.length > 0) {
    Promise.all(captureAnims).then(proceed);
  } else {
    proceed();
  }
}

function finalizeTurnStep(value) {
  if (state.gameState.gameOver) {
    showGameOver();
    return;
  }

  if (value === 6 && state.gameState.consecutiveSixes < 2) {
    state.gameState.consecutiveSixes += 1;
    state.gameState.turnPhase = 'ROLL';
    setRollEnabled(true);
    refreshTurnUI();
    return;
  }

  if (value === 6 && state.gameState.consecutiveSixes >= 2) {
    setStatus(`${currentPlayer(state.gameState).name} dapat 6 tiga kali berturut-turut, giliran hangus!`);
  }

  state.gameState.consecutiveSixes = 0;
  advanceToNextPlayer(state.gameState);
  state.gameState.turnPhase = 'ROLL';
  refreshTurnUI();
  setRollEnabled(true);
}

// ---------- Challenge modal ----------

function openChallengeModal({ player, pawnIndex, settings }) {
  const modal = document.getElementById('modal-challenge');
  modal.classList.remove('hidden');
  modal.innerHTML = `
    <div class="modal-box challenge-box">
      <h2 style="color:${player.color}">${escapeAttr(player.name)}, waktunya tantangan!</h2>
      <p class="challenge-sub">Pilih salah satu:</p>
      <div class="challenge-choice-row">
        <button type="button" class="btn-primary btn-lg" data-choice="truth">Truth</button>
        <button type="button" class="btn-primary btn-lg" data-choice="dare">Dare</button>
      </div>
    </div>
  `;
  modal.querySelectorAll('[data-choice]').forEach((btn) => {
    btn.addEventListener('click', () => showDrawnCard(modal, btn.dataset.choice, player, pawnIndex, settings));
  });
}

function showDrawnCard(modal, type, player, pawnIndex, settings) {
  const card = drawCard(type);
  const text = card ? card.text : 'Belum ada challenge di kategori ini. Tambahin dulu di Settings ya.';
  modal.innerHTML = `
    <div class="modal-box challenge-box">
      <span class="challenge-tag ${type}">${type === 'truth' ? 'TRUTH' : 'DARE'}</span>
      <p class="challenge-prompt">${escapeAttr(text)}</p>
      <div class="challenge-choice-row">
        <button type="button" class="btn-primary" data-result="done">Selesai</button>
        <button type="button" class="btn-secondary" data-result="skip">Skip</button>
      </div>
    </div>
  `;
  modal.querySelector('[data-result="done"]').addEventListener('click', () => closeChallengeModal(false, player, pawnIndex, settings));
  modal.querySelector('[data-result="skip"]').addEventListener('click', () => closeChallengeModal(true, player, pawnIndex, settings));
}

function closeChallengeModal(wasSkipped, player, pawnIndex, settings) {
  const modal = document.getElementById('modal-challenge');
  modal.classList.add('hidden');
  modal.innerHTML = '';

  if (wasSkipped) {
    const fromStep = player.pawns[pawnIndex].pathStep;
    applySkipPenalty(player, pawnIndex, settings.skipPenaltySteps);
    const toStep = player.pawns[pawnIndex].pathStep;
    setStatus(`${player.name} skip challenge, pawn mundur ${settings.skipPenaltySteps} langkah.`);
    renderPlayerPanel();
    animatePawnAlongPath(boardWrapper(), state.boardData, state.gameState.currentPlayerIndex, pawnIndex, player.armIndex, fromStep, toStep, {
      onDone: () => finalizeTurnStep(state.gameState.diceValue),
    });
    return;
  }

  finalizeTurnStep(state.gameState.diceValue);
}

// ---------- Panels / status ----------

function renderPlayerPanel() {
  const panel = document.getElementById('player-panel');
  panel.innerHTML = state.gameState.players
    .map((p, idx) => `
    <div class="player-chip ${idx === state.gameState.currentPlayerIndex ? 'active' : ''} ${p.finished ? 'finished' : ''}">
      <span class="chip-swatch" style="background:${p.color}"></span>
      <span class="chip-name">${escapeAttr(p.name)}</span>
      ${p.finished ? `<span class="chip-rank">#${p.finishRank}</span>` : ''}
    </div>`)
    .join('');
}

function updateTurnBanner() {
  const player = currentPlayer(state.gameState);
  const banner = document.getElementById('turn-banner');
  banner.textContent = `Giliran: ${player.name}`;
  banner.style.color = player.color;
}

// Banner (header text) and the sidebar player list both depend on
// currentPlayerIndex — always update them together so the sidebar can never
// lag a turn behind the real active player.
function refreshTurnUI() {
  updateTurnBanner();
  renderPlayerPanel();
}

function setRollEnabled(enabled) {
  document.getElementById('btn-roll-dice').disabled = !enabled;
}

function clearStatusLog() {
  document.getElementById('status-log').innerHTML = '';
}

function setStatus(msg) {
  const el = document.getElementById('status-log');
  const line = document.createElement('div');
  line.className = 'status-line';
  line.textContent = msg;
  el.prepend(line);
  while (el.children.length > 30) el.removeChild(el.lastChild);
}

function showGameOver() {
  const list = document.getElementById('ranking-list');
  const ranked = [...state.gameState.players].sort((a, b) => (a.finishRank ?? 999) - (b.finishRank ?? 999));
  list.innerHTML = ranked
    .map((p) => `
    <li>
      <span class="rank-num">#${p.finishRank ?? '-'}</span>
      <span class="chip-swatch" style="background:${p.color}"></span>
      <span>${escapeAttr(p.name)}</span>
    </li>`)
    .join('');
  showScreen('gameover');
}

// ---------- Settings modal ----------

function openSettings() {
  document.getElementById('modal-settings').classList.remove('hidden');
  initSettingsPanel(document.getElementById('settings-root'), { onClose: closeSettings });
}

function closeSettings() {
  document.getElementById('modal-settings').classList.add('hidden');
}

// ---------- Init ----------

function init() {
  try {
    buildSetupPlayerRows(4);

    document.getElementById('player-count').addEventListener('input', (e) => {
      const n = Number(e.target.value);
      document.getElementById('player-count-label').textContent = n;
      buildSetupPlayerRows(n);
    });

    document.getElementById('btn-start-game').addEventListener('click', startGame);
    document.getElementById('btn-open-settings-setup').addEventListener('click', openSettings);
    document.getElementById('btn-open-settings-game').addEventListener('click', openSettings);
    document.getElementById('btn-roll-dice').addEventListener('click', handleRollClick);
    document.getElementById('btn-play-again').addEventListener('click', () => showScreen('setup'));

    const settingsModal = document.getElementById('modal-settings');
    settingsModal.addEventListener('click', (e) => {
      if (e.target === settingsModal) closeSettings();
    });

    document.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && !settingsModal.classList.contains('hidden')) {
        closeSettings();
      }
      if (e.code === 'Space' && screens.game.classList.contains('active') && settingsModal.classList.contains('hidden')) {
        e.preventDefault();
        handleRollClick();
      }
    });

    showScreen('setup');
  } catch (err) {
    console.error('[Ludo] init failed', err);
  }
}

init();
