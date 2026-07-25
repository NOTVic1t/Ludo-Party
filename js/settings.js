// settings.js
// Renders and wires the Settings panel. Owns its own re-render cycle;
// main.js only opens/closes the modal shell.
import {
  loadSettings,
  saveSettings,
  getChallengeBank,
  saveChallenges,
  resetChallengesToDefault,
  exportChallengesJSON,
  importChallengesFromText,
} from './storage.js';

let currentSettings = null;
let currentChallenges = null;
let editingId = null;
let activeTab = 'truth';

export function initSettingsPanel(rootEl, { onClose } = {}) {
  currentSettings = loadSettings();
  currentChallenges = getChallengeBank();
  editingId = null;
  render(rootEl, onClose);
}

export function getCurrentSettings() {
  return currentSettings || loadSettings();
}

function render(rootEl, onClose) {
  rootEl.innerHTML = buildSettingsHTML(currentSettings, currentChallenges);
  wireEvents(rootEl, onClose);
  if (editingId) {
    const editInput = rootEl.querySelector('[data-edit-text]');
    if (editInput) {
      editInput.focus();
      editInput.setSelectionRange(editInput.value.length, editInput.value.length);
    }
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str == null ? '' : String(str);
  return div.innerHTML;
}
function escapeAttr(str) {
  return escapeHtml(str).replace(/"/g, '&quot;');
}

function buildSettingsHTML(settings, challenges) {
  return `
    <div class="settings-panel">
      <div class="settings-header">
        <h2>Pengaturan</h2>
        <button type="button" class="btn-icon" data-action="close" aria-label="Tutup">&times;</button>
      </div>

      <section class="settings-section">
        <h3>Trigger Truth or Dare</h3>
        <label class="toggle-row">
          <input type="checkbox" data-toggle="capture" ${settings.triggers.capture ? 'checked' : ''}>
          <span>Capture pawn lawan</span>
        </label>
        <label class="toggle-row">
          <input type="checkbox" data-toggle="safeZone" ${settings.triggers.safeZone ? 'checked' : ''}>
          <span>Landing di star / safe zone</span>
        </label>
        <label class="toggle-row">
          <input type="checkbox" data-toggle="rollSix" ${settings.triggers.rollSix ? 'checked' : ''}>
          <span>Roll dadu angka 6</span>
        </label>
        <label class="toggle-row">
          <input type="checkbox" data-toggle="random" ${settings.triggers.random ? 'checked' : ''}>
          <span>Random chance tiap giliran</span>
        </label>
        <label class="field-row" data-random-chance-row style="${settings.triggers.random ? '' : 'opacity:.45;pointer-events:none;'}">
          <span>Peluang random (%)</span>
          <input type="number" min="1" max="100" step="1" data-field="randomChance" value="${Math.round(settings.randomChance * 100)}">
        </label>
      </section>

      <section class="settings-section">
        <h3>Penalty Skip Challenge</h3>
        <label class="field-row">
          <span>Mundur berapa langkah</span>
          <input type="number" min="0" max="20" step="1" data-field="skipPenaltySteps" value="${settings.skipPenaltySteps}">
        </label>
      </section>

      <section class="settings-section">
        <h3>Challenge Manager</h3>
        <div class="challenge-tabs">
          <button type="button" class="tab-btn ${activeTab === 'truth' ? 'active' : ''}" data-tab="truth">Truth (${challenges.truth.length})</button>
          <button type="button" class="tab-btn ${activeTab === 'dare' ? 'active' : ''}" data-tab="dare">Dare (${challenges.dare.length})</button>
        </div>
        <div class="challenge-list">
          ${renderChallengeList(challenges[activeTab], activeTab)}
        </div>
        <form class="challenge-add-form" data-add-form>
          <input type="text" placeholder="Tulis challenge baru..." data-new-text required maxlength="280">
          <select data-new-type>
            <option value="truth" ${activeTab === 'truth' ? 'selected' : ''}>Truth</option>
            <option value="dare" ${activeTab === 'dare' ? 'selected' : ''}>Dare</option>
          </select>
          <button type="submit" class="btn-primary btn-sm">Tambah</button>
        </form>
      </section>

      <section class="settings-section">
        <h3>Backup</h3>
        <div class="settings-actions">
          <button type="button" class="btn-secondary" data-action="export">Export JSON</button>
          <label class="btn-secondary file-label">
            Import JSON
            <input type="file" accept="application/json" data-import-file hidden>
          </label>
          <button type="button" class="btn-danger" data-action="reset">Reset ke Default</button>
        </div>
      </section>
    </div>
  `;
}

function renderChallengeList(items, type) {
  if (!items || items.length === 0) return `<p class="empty-hint">Belum ada ${type} card. Tambahin di bawah.</p>`;
  return items
    .map((item) => {
      if (editingId === item.id) {
        return `
        <div class="challenge-item" data-id="${item.id}">
          <input type="text" class="challenge-edit-input" data-edit-text value="${escapeAttr(item.text)}" maxlength="280">
          <button type="button" class="btn-icon" data-action="save-edit" data-id="${item.id}" data-type="${type}" aria-label="Simpan">&check;</button>
          <button type="button" class="btn-icon" data-action="cancel-edit" aria-label="Batal">&times;</button>
        </div>`;
      }
      return `
        <div class="challenge-item" data-id="${item.id}">
          <span class="challenge-text">${escapeHtml(item.text)}</span>
          <button type="button" class="btn-icon" data-action="edit" data-id="${item.id}" data-type="${type}" aria-label="Edit">&#9998;</button>
          <button type="button" class="btn-icon" data-action="delete" data-id="${item.id}" data-type="${type}" aria-label="Hapus">&#128465;</button>
        </div>`;
    })
    .join('');
}

function wireEvents(rootEl, onClose) {
  rootEl.querySelector('[data-action="close"]')?.addEventListener('click', () => onClose && onClose());

  rootEl.querySelectorAll('[data-toggle]').forEach((input) => {
    input.addEventListener('change', () => {
      currentSettings.triggers[input.dataset.toggle] = input.checked;
      saveSettings(currentSettings);
      if (input.dataset.toggle === 'random') {
        const row = rootEl.querySelector('[data-random-chance-row]');
        row.style.opacity = input.checked ? '1' : '.45';
        row.style.pointerEvents = input.checked ? 'auto' : 'none';
      }
    });
  });

  rootEl.querySelectorAll('[data-field]').forEach((input) => {
    input.addEventListener('change', () => {
      const field = input.dataset.field;
      let val = Number(input.value);
      if (Number.isNaN(val)) return;
      if (field === 'randomChance') val = Math.min(100, Math.max(1, val)) / 100;
      if (field === 'skipPenaltySteps') val = Math.min(20, Math.max(0, Math.round(val)));
      currentSettings[field] = val;
      saveSettings(currentSettings);
    });
  });

  rootEl.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeTab = btn.dataset.tab;
      editingId = null;
      render(rootEl, onClose);
    });
  });

  rootEl.querySelectorAll('[data-action="edit"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingId = btn.dataset.id;
      render(rootEl, onClose);
    });
  });

  rootEl.querySelectorAll('[data-action="cancel-edit"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      editingId = null;
      render(rootEl, onClose);
    });
  });

  rootEl.querySelectorAll('[data-action="save-edit"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const { id, type } = btn.dataset;
      const input = rootEl.querySelector('[data-edit-text]');
      const text = input.value.trim();
      if (!text) return;
      const item = currentChallenges[type].find((c) => c.id === id);
      if (item) item.text = text;
      saveChallenges(currentChallenges);
      editingId = null;
      render(rootEl, onClose);
    });
  });

  rootEl.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const { id, type } = btn.dataset;
      currentChallenges[type] = currentChallenges[type].filter((c) => c.id !== id);
      saveChallenges(currentChallenges);
      render(rootEl, onClose);
    });
  });

  rootEl.querySelector('[data-add-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const textInput = rootEl.querySelector('[data-new-text]');
    const typeSelect = rootEl.querySelector('[data-new-type]');
    const text = textInput.value.trim();
    if (!text) return;
    const type = typeSelect.value;
    currentChallenges[type].push({ id: `c${Date.now()}${Math.floor(Math.random() * 1000)}`, type, text });
    saveChallenges(currentChallenges);
    activeTab = type;
    render(rootEl, onClose);
  });

  rootEl.querySelector('[data-action="export"]')?.addEventListener('click', () => {
    exportChallengesJSON(currentChallenges);
  });

  rootEl.querySelector('[data-import-file]')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const text = await file.text();
      currentChallenges = importChallengesFromText(text);
      saveChallenges(currentChallenges);
      render(rootEl, onClose);
    } catch (err) {
      alert('Format JSON gak valid. Struktur harus { "truth": [...], "dare": [...] }');
    } finally {
      e.target.value = '';
    }
  });

  rootEl.querySelector('[data-action="reset"]')?.addEventListener('click', () => {
    if (!confirm('Reset semua challenge ke default? Custom challenge kamu akan hilang.')) return;
    currentChallenges = resetChallengesToDefault();
    render(rootEl, onClose);
  });
}
