const STATE_KEY = 'breakout3d_state_v1';
const BEST_KEY = 'breakout3d_best_v1';
const SETTINGS_KEY = 'breakout3d_settings_v1';
const LEADER_KEY = 'breakout3d_leaderboard_v1';

export function saveState(state) {
  try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) {}
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) { return null; }
}

export function clearState() {
  try { localStorage.removeItem(STATE_KEY); } catch (e) {}
}

export function saveBest(best) {
  try { localStorage.setItem(BEST_KEY, JSON.stringify(best)); } catch (e) {}
}

export function loadBest() {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (!raw) return { score: 0, timeMs: 0 };
    const data = JSON.parse(raw);
    return { score: data.score || 0, timeMs: data.timeMs || 0 };
  } catch (e) { return { score: 0, timeMs: 0 }; }
}

export function saveSettings(settings) {
  try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) {}
}

export function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) { return null; }
}

export function loadLeaderboard() {
  try {
    const raw = localStorage.getItem(LEADER_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) { return []; }
}

export function saveLeaderboard(entries) {
  try { localStorage.setItem(LEADER_KEY, JSON.stringify(entries)); } catch (e) {}
}

export function addLeaderboardEntry(entry) {
  try {
    const list = loadLeaderboard();
    list.push(entry);
    list.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.timeMs - b.timeMs;
    });
    const top = list.slice(0, 10);
    saveLeaderboard(top);
    return top;
  } catch (e) { return []; }
}
