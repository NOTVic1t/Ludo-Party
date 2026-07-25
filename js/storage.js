// storage.js
// All persistence lives here: localStorage read/write, JSON export/import,
// and the "seed if empty" logic for the challenge bank.
import { DEFAULT_CHALLENGES } from './data/default-challenges.js';

const KEYS = {
  SETTINGS: 'ludo_settings_v1',
  CHALLENGES: 'ludo_challenges_v1',
};

export const DEFAULT_SETTINGS = {
  triggers: { capture: true, safeZone: true, rollSix: false, random: false },
  randomChance: 0.15,
  skipPenaltySteps: 3,
};

function cloneBank(bank) {
  return {
    truth: bank.truth.map((c) => ({ ...c })),
    dare: bank.dare.map((c) => ({ ...c })),
  };
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return { ...DEFAULT_SETTINGS, triggers: { ...DEFAULT_SETTINGS.triggers } };
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      triggers: { ...DEFAULT_SETTINGS.triggers, ...(parsed.triggers || {}) },
    };
  } catch (err) {
    console.error('[Ludo] loadSettings failed, falling back to defaults', err);
    return { ...DEFAULT_SETTINGS, triggers: { ...DEFAULT_SETTINGS.triggers } };
  }
}

export function saveSettings(settings) {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
    return true;
  } catch (err) {
    console.error('[Ludo] saveSettings failed', err);
    return false;
  }
}

function loadRawChallenges() {
  try {
    const raw = localStorage.getItem(KEYS.CHALLENGES);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.truth) || !Array.isArray(parsed.dare)) return null;
    return parsed;
  } catch (err) {
    console.error('[Ludo] loadRawChallenges failed', err);
    return null;
  }
}

export function saveChallenges(challenges) {
  try {
    localStorage.setItem(KEYS.CHALLENGES, JSON.stringify(challenges));
    return true;
  } catch (err) {
    console.error('[Ludo] saveChallenges failed', err);
    return false;
  }
}

export function getChallengeBank() {
  const stored = loadRawChallenges();
  if (stored) return stored;
  const seeded = cloneBank(DEFAULT_CHALLENGES);
  saveChallenges(seeded);
  return seeded;
}

export function resetChallengesToDefault() {
  const seeded = cloneBank(DEFAULT_CHALLENGES);
  saveChallenges(seeded);
  return seeded;
}

export function exportChallengesJSON(challenges) {
  try {
    const blob = new Blob([JSON.stringify(challenges, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ludo-challenges-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return true;
  } catch (err) {
    console.error('[Ludo] exportChallengesJSON failed', err);
    return false;
  }
}

export function importChallengesFromText(text) {
  try {
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.truth) || !Array.isArray(parsed.dare)) {
      throw new Error('Format harus { "truth": [...], "dare": [...] }');
    }
    const normalize = (arr, type) =>
      arr.map((item, i) => ({
        id: item.id || `imp-${Date.now()}-${type}-${i}`,
        type,
        text: String(item.text || '').trim(),
      })).filter((c) => c.text.length > 0);
    return {
      truth: normalize(parsed.truth, 'truth'),
      dare: normalize(parsed.dare, 'dare'),
    };
  } catch (err) {
    console.error('[Ludo] importChallengesFromText failed', err);
    throw err;
  }
}
