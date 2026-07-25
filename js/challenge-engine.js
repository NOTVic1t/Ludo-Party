// challenge-engine.js
// Decides WHETHER a truth-or-dare moment fires, and draws a card when asked.
// Does not touch the DOM — main.js owns the modal.
import { getChallengeBank } from './storage.js';

let recentlyUsed = { truth: [], dare: [] };
const RECENT_WINDOW = 5;

export function shouldTrigger(eventType, settings) {
  if (!settings || !settings.triggers) return false;
  switch (eventType) {
    case 'capture':
      return !!settings.triggers.capture;
    case 'safeZone':
      return !!settings.triggers.safeZone;
    case 'rollSix':
      return !!settings.triggers.rollSix;
    case 'random':
      return !!settings.triggers.random && Math.random() < (settings.randomChance ?? 0.15);
    default:
      return false;
  }
}

export function drawCard(type) {
  try {
    const bank = getChallengeBank();
    const all = bank[type] || [];
    if (all.length === 0) return null;

    const usedIds = new Set(recentlyUsed[type]);
    let pool = all.filter((c) => !usedIds.has(c.id));
    if (pool.length === 0) pool = all;

    const card = pool[Math.floor(Math.random() * pool.length)];
    recentlyUsed[type].push(card.id);
    const maxWindow = Math.min(RECENT_WINDOW, Math.max(0, all.length - 1));
    if (recentlyUsed[type].length > maxWindow) recentlyUsed[type].shift();

    return card;
  } catch (err) {
    console.error('[Ludo] drawCard failed', err);
    return null;
  }
}

export function resetRecentHistory() {
  recentlyUsed = { truth: [], dare: [] };
}
