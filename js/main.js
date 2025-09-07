/* global THREE */
import { Breakout3DGame } from './engine.js';
import { AudioManager } from './audio.js';
import { saveState, loadState, clearState, saveBest, loadBest, saveSettings, loadSettings } from './storage.js';

function $(sel) { return document.querySelector(sel); }

let clientId = '';

const hud = {
  score: $('#scoreVal'),
  level: $('#levelVal'),
  lives: $('#livesVal'),
  hits: $('#movesVal'),
  time: $('#timeVal'),
  best: $('#bestVal'),
  status: $('#statusVal'),
  levelBanner: $('#levelBanner'),
};

const hudMini = {
  score: $('#scoreHud'),
  level: $('#levelHud'),
  lives: $('#livesHud'),
};

const audio = new AudioManager();
const bestFromStorage = loadBest();

let game = null;

function init() {
  const root = $('#scene-container');
  restoreSettings();

  game = new Breakout3DGame({
    root,
    hud,
    audio,
    difficulty: $('#difficulty')?.value || 'normal',
    powerupsPanel: $('#powerupsPanel'),
    speedMultiplier: parseFloat($('#speedMul')?.value || '1'),
    dropRate: parseFloat($('#dropRate')?.value || '0.12'),
    onSave: (s) => saveState({ ...s }),
    onUpdateBest: (best) => { saveBest(best); hud.best.textContent = `${best.score} / ${formatTime(best.timeMs)}`; },
    onGameOver: (res) => submitScore(res),
  });

  game.best = bestFromStorage;
  hud.best.textContent = `${bestFromStorage.score} / ${formatTime(bestFromStorage.timeMs)}`;

  const saved = loadState();
  if (saved && game.restore(saved)) {
    $('#statusVal').textContent = 'Restored from autosave';
  }

  bindUI(game);
  mirrorHUD();
  renderLeaderboard();
}

async function renderLeaderboard() {
  const ol = $('#leaderboard');
  if (!ol) return;
  try {
    const diff = $('#lbDifficulty')?.value || '';
    const qs = diff ? `?limit=10&difficulty=${encodeURIComponent(diff)}` : '?limit=10';
    const res = await fetch('./api/scores.php' + qs, { cache: 'no-store' });
    const list = await res.json();
    ol.innerHTML = '';
    const me = ($('#playerName')?.value || 'Player').trim() || 'Player';
    list.forEach((e, i) => {
      const li = document.createElement('li');
      const medal = i === 0 ? '<span class="medal gold">🥇</span>' : (i === 1 ? '<span class="medal silver">🥈</span>' : (i === 2 ? '<span class="medal bronze">🥉</span>' : ''));
      li.innerHTML = `${medal}${e.name || 'Player'} — ${e.score} / ${formatTime(e.timeMs)}`;
      if ((e.name || '').toLowerCase() === me.toLowerCase()) li.classList.add('me');
      ol.appendChild(li);
    });
  } catch (e) {
    // Fallback: show nothing on failure
  }
}

async function submitScore({ score, timeMs, difficulty }) {
  try {
    const nameInput = $('#playerName');
    const rawName = (nameInput?.value || 'Player').trim() || 'Player';
    const res = await fetch('./api/scores.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: rawName, score, timeMs, difficulty, clientId })
    });
    const json = await res.json();
    const finalName = (json && json.name) ? json.name : rawName;
    if (nameInput && nameInput.value !== finalName) {
      nameInput.value = finalName;
      saveSettingsSnapshot();
    }
    toast('Score saved');
    $('#gameOverOverlay')?.classList.remove('hidden');
    $('#pauseOverlay')?.classList.add('hidden');
    renderLeaderboard();
    setTimeout(() => { $('#gameOverOverlay')?.classList.add('hidden'); }, 2000);
  } catch (e) { /* ignore */ }
}

function restoreSettings() {
  const s = loadSettings();
  const themeBtn = $('#themeToggle');
  const soundBtn = $('#soundToggle');
  const vol = $('#volume');
  const diff = $('#difficulty');
  const nameEl = $('#playerName');
  const speed = $('#speedMul');
  const drop = $('#dropRate');
  if (s && s.clientId) {
    clientId = s.clientId;
  } else {
    clientId = generateClientId();
    const merged = Object.assign({}, s || {}, { clientId });
    saveSettings(merged);
  }
  if (!s) return;
  if (s.theme === 'light') document.documentElement.classList.add('light');
  if (themeBtn) themeBtn.textContent = document.documentElement.classList.contains('light') ? 'Light' : 'Dark';
  if (typeof s.soundOn === 'boolean') { if (!s.soundOn) audio.setEnabled?.(false); soundBtn.textContent = s.soundOn ? 'Sound: On' : 'Sound: Off'; }
  if (typeof s.hapticsOn === 'boolean') { audio.setHaptics(s.hapticsOn); const hbtn = $('#hapticsToggle'); if (hbtn) hbtn.textContent = s.hapticsOn ? 'Haptics: On' : 'Haptics: Off'; }
  if (typeof s.shakeOn === 'boolean') { const sbtn = $('#shakeToggle'); if (sbtn) sbtn.textContent = s.shakeOn ? 'Shake: On' : 'Shake: Off'; }
  if (typeof s.volume === 'number' && vol) { audio.setVolume(s.volume); vol.value = String(s.volume); }
  if (s.difficulty && diff) diff.value = s.difficulty;
  if (s.playerName && nameEl) nameEl.value = s.playerName;
  if (typeof s.speedMul === 'number' && speed) speed.value = String(s.speedMul);
  if (typeof s.dropRate === 'number' && drop) drop.value = String(s.dropRate);
}

function generateClientId() {
  const rnd = () => Math.random().toString(36).slice(2, 10);
  return `${Date.now().toString(36)}_${rnd()}_${rnd()}`;
}

function bindUI(game) {
  $('#startBtn').addEventListener('click', () => {
    const nameField = $('#playerName');
    const saved = (nameField?.value || '').trim();
    if (!saved) {
      // prompt for name
      const overlay = $('#nameOverlay');
      const prompt = $('#playerNamePrompt');
      const saveBtn = $('#saveNameBtn');
      if (overlay && prompt && saveBtn) {
        overlay.classList.remove('hidden');
        prompt.value = '';
        const saveAndStart = () => {
          const val = (prompt.value || '').trim();
          if (!val) { prompt.focus(); return; }
          if (nameField) nameField.value = val;
          saveSettingsSnapshot();
          overlay.classList.add('hidden');
          countdownThen(() => game.start());
        };
        saveBtn.onclick = saveAndStart;
        prompt.onkeydown = (e) => { if (e.key === 'Enter') saveAndStart(); };
        prompt.focus();
        return;
      }
    }
    countdownThen(() => game.start());
  });
  $('#pauseBtn').addEventListener('click', () => { game.togglePause(); $('#pauseOverlay').classList.toggle('hidden', !game.paused); });
  $('#resetBtn').addEventListener('click', () => { clearState(); game.reset(true); });

  $('#soundToggle').addEventListener('click', () => {
    const on = audio.toggle();
    $('#soundToggle').textContent = on ? 'Sound: On' : 'Sound: Off';
    saveSettingsSnapshot();
    toast(on ? 'Sound on' : 'Sound off');
  });

  $('#themeToggle').addEventListener('click', () => {
    document.documentElement.classList.toggle('light');
    $('#themeToggle').textContent = document.documentElement.classList.contains('light') ? 'Light' : 'Dark';
    saveSettingsSnapshot();
  });

  $('#difficulty').addEventListener('change', (e) => {
    game.difficulty = e.target.value;
    saveSettingsSnapshot();
    toast(`Difficulty: ${e.target.value}`);
  });

  $('#volume').addEventListener('input', (e) => {
    audio.setVolume(parseFloat(e.target.value));
    saveSettingsSnapshot();
  });

  $('#playerName')?.addEventListener('input', saveSettingsSnapshot);
  $('#lbDifficulty')?.addEventListener('change', () => renderLeaderboard());

  $('#hapticsToggle').addEventListener('click', () => {
    audio.setHaptics(!audio.haptics);
    $('#hapticsToggle').textContent = audio.haptics ? 'Haptics: On' : 'Haptics: Off';
    saveSettingsSnapshot();
  });

  $('#shakeToggle').addEventListener('click', () => {
    const on = !($('#shakeToggle').textContent.includes('Off'));
    $('#shakeToggle').textContent = on ? 'Shake: Off' : 'Shake: On';
    saveSettingsSnapshot();
  });

  $('#speedMul').addEventListener('input', () => { saveSettingsSnapshot(); });
  $('#dropRate').addEventListener('input', () => { saveSettingsSnapshot(); });

  $('#fullscreenBtn').addEventListener('click', () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.();
    } else {
      document.exitFullscreen?.();
    }
  });

  // Drawer controls
  const sidebar = $('#sidebar');
  const backdrop = $('#drawerBackdrop');
  $('#statsToggle')?.addEventListener('click', () => {
    const open = !sidebar.classList.contains('open');
    sidebar.classList.toggle('open', open);
    backdrop.classList.toggle('hidden', !open);
  });
  backdrop?.addEventListener('click', () => {
    sidebar.classList.remove('open');
    backdrop.classList.add('hidden');
  });

  const left = $('#btnLeft');
  const right = $('#btnRight');
  const fire = $('#btnFire');
  if (left && right && fire) {
    const press = (btn, key) => {
      btn.addEventListener('pointerdown', () => { game.keyStates[key] = true; });
      btn.addEventListener('pointerup', () => { game.keyStates[key] = false; });
      btn.addEventListener('pointerleave', () => { game.keyStates[key] = false; });
    };
    press(left, 'arrowleft');
    press(right, 'arrowright');
    fire.addEventListener('click', () => { game._tryFireLaser?.(); });
  }

  $('#shareBtn')?.addEventListener('click', async () => {
    await submitScore({ score: parseInt($('#scoreVal')?.textContent || '0', 10), timeMs: parseTime($('#timeVal')?.textContent), difficulty: $('#difficulty').value });
    const text = `I scored ${$('#scoreVal')?.textContent} in Breakout 3D!`;
    try {
      if (navigator.share) await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      toast('Score shared!');
    } catch (e) { toast('Share cancelled'); }
  });

  // Prevent gestures on the scene to avoid accidental scroll/zoom during play
  const scene = $('#scene-container');
  if (scene) {
    ['touchstart','touchmove','gesturestart'].forEach(evt => scene.addEventListener(evt, (e) => { e.preventDefault(); }, { passive: false }));
  }
}

function saveSettingsSnapshot() {
  try {
    const settings = {
      theme: document.documentElement.classList.contains('light') ? 'light' : 'dark',
      soundOn: audio.enabled,
      volume: audio.volume,
      difficulty: $('#difficulty').value,
      playerName: ($('#playerName')?.value || 'Player').trim() || 'Player',
      clientId,
      hapticsOn: audio.haptics,
      shakeOn: !($('#shakeToggle').textContent.includes('Off')),
      speedMul: parseFloat($('#speedMul')?.value || '1'),
      dropRate: parseFloat($('#dropRate')?.value || '0.12'),
    };
    saveSettings(settings);
  } catch (e) {}
}

function mirrorHUD() {
  const step = () => {
    if (hud.score && hudMini.score) hudMini.score.textContent = hud.score.textContent;
    if (hud.level && hudMini.level) hudMini.level.textContent = hud.level.textContent;
    if (hud.lives && hudMini.lives) hudMini.lives.textContent = hud.lives.textContent;
    requestAnimationFrame(step);
  };
  step();
}

function toast(text) {
  const wrap = $('#toasts');
  if (!wrap) return;
  wrap.classList.remove('hidden');
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  wrap.appendChild(el);
  setTimeout(() => { el.remove(); if (!wrap.children.length) wrap.classList.add('hidden'); }, 1800);
}

function countdownThen(fn) {
  const el = $('#countdown');
  if (!el) return fn();
  el.classList.remove('hidden');
  let n = 3;
  el.textContent = String(n);
  const tick = () => {
    n -= 1;
    if (n <= 0) {
      el.classList.add('hidden');
      fn();
      return;
    }
    el.textContent = String(n);
    setTimeout(tick, 600);
  };
  setTimeout(tick, 600);
}

function formatTime(ms) {
  const s = Math.floor((ms || 0) / 1000);
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`;
}

window.addEventListener('DOMContentLoaded', () => {
  init();
});
