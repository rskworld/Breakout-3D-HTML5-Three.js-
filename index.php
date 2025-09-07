<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Breakout 3D</title>
  <link rel="stylesheet" href="./css/styles.css">
</head>
<body>
  <div id="app">
    <div class="header">
      <div class="title">
        <h1>Breakout 3D</h1>
        <span class="badge">Arcade</span>
        <span class="badge">JavaScript</span>
        <span class="badge">Three.js</span>
        <span class="badge">Medium</span>
        <span class="badge">Rating: 3★</span>
      </div>
      <div class="controls">
        <input id="playerName" class="button" type="text" placeholder="Name" style="width:120px" />
        <select id="difficulty" class="button">
          <option value="easy">Easy</option>
          <option value="normal">Normal</option>
          <option value="hard" selected>Hard</option>
        </select>
        <button id="startBtn" class="button primary">Start</button>
        <button id="pauseBtn" class="button">Pause</button>
        <button id="resetBtn" class="button danger">Reset</button>
        <button id="fullscreenBtn" class="button">Fullscreen</button>
        <label class="toggle">Vol <input id="volume" type="range" min="0" max="1" step="0.01" value="0.7"></label>
        <label class="toggle">Speed <input id="speedMul" type="range" min="0.6" max="1.6" step="0.05" value="1"></label>
        <label class="toggle">Drops <input id="dropRate" type="range" min="0" max="0.5" step="0.01" value="0.12"></label>
        <button id="hapticsToggle" class="button toggle">Haptics: On</button>
        <button id="shakeToggle" class="button toggle">Shake: On</button>
        <button id="soundToggle" class="button toggle">Sound: On</button>
        <button id="themeToggle" class="button toggle">Dark</button>
        <button id="statsToggle" class="button">Stats</button>
      </div>
    </div>

    <div class="main">
      <aside class="sidebar" id="sidebar">
        <div class="stat-grid">
          <div class="stat"><div class="label">Score</div><div id="scoreVal" class="value">0</div></div>
          <div class="stat"><div class="label">Level</div><div id="levelVal" class="value">1</div></div>
          <div class="stat"><div class="label">Lives</div><div id="livesVal" class="value">3</div></div>
          <div class="stat"><div class="label">Moves</div><div id="movesVal" class="value">0</div></div>
          <div class="stat"><div class="label">Time</div><div id="timeVal" class="value">00:00</div></div>
          <div class="stat"><div class="label">Best</div><div id="bestVal" class="value">0 / 00:00</div></div>
        </div>

        <div class="status">Status: <span id="statusVal">Ready</span></div>

        <div class="powerups" id="powerupsPanel" aria-label="Active Power-ups"></div>

        <div class="tip">Tip: Move the mouse or use ◀ ▶ to control the paddle.</div>

        <div class="stat">
          <div class="label">Leaderboard</div>
          <div class="leaderboard">
            <div class="header">
              <span>Top 10</span>
              <select id="lbDifficulty" class="button" style="padding:4px 8px;">
                <option value="">All</option>
                <option value="easy">Easy</option>
                <option value="normal">Normal</option>
                <option value="hard" selected>Hard</option>
              </select>
            </div>
            <ol id="leaderboard"></ol>
            <button id="shareBtn" class="button" style="margin-top:6px;">Share Score</button>
          </div>
        </div>

        <div class="stat">
          <div class="label">Grid Size</div>
          <div class="value">4 × 4</div>
        </div>

        <div class="stat">
          <div class="label">Sound</div>
          <div class="value">Light</div>
        </div>
      </aside>

      <div id="drawerBackdrop" class="backdrop hidden"></div>

      <section class="scene">
        <div id="scene-container"></div>
        <div id="countdown" class="level-banner hidden">3</div>
        <div class="hud">
          <div class="pill">Score: <span id="scoreHud">0</span></div>
          <div class="pill">Level: <span id="levelHud">1</span></div>
          <div class="pill">Lives: <span id="livesHud">3</span></div>
        </div>
        <div id="levelBanner" class="level-banner hidden">Level 1</div>
        <div id="pauseOverlay" class="level-banner hidden">Paused</div>
        <div id="gameOverOverlay" class="level-banner hidden">Game Over</div>
        <div id="nameOverlay" class="level-banner hidden">
          <div style="display:grid; gap:8px; min-width:240px;">
            <div>Enter your name</div>
            <input id="playerNamePrompt" class="button" type="text" placeholder="Name" style="width:100%" />
            <button id="saveNameBtn" class="button primary">Save & Start</button>
          </div>
        </div>
        <div id="toasts" class="hidden"></div>
        <div id="touchControls" style="position:absolute;bottom:10px;left:10px;right:10px;display:flex;gap:8px;justify-content:center;pointer-events:auto;">
          <button id="btnLeft" class="button">◀</button>
          <button id="btnFire" class="button primary">FIRE</button>
          <button id="btnRight" class="button">▶</button>
        </div>
      </section>
    </div>

    <footer class="footer">
      <div>For support, licensing, or custom development inquiries: <a href="mailto:help@rskworld.in">help@rskworld.in</a> • Phone/WhatsApp: <a href="tel:+919330539277">+91 9330539277</a></div>
      <div>Website: <a href="https://rskworld.in" target="_blank" rel="noopener">RSK World</a> • Business Inquiries: <a href="mailto:help@rskworld.in">help@rskworld.in</a></div>
      <div>🤝 Contributing: Suggestions and improvements are welcome!</div>
    </footer>
  </div>

  <script src="https://unpkg.com/three@0.160.0/build/three.min.js"></script>
  <script type="module" src="./js/main.js"></script>
</body>
</html>
