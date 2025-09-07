/* global THREE */
import { PowerUpType, randomPowerUp, applyPowerUp } from './powerups.js';

export class Breakout3DGame {
  constructor(opts) {
    this.root = opts.root;
    this.hud = opts.hud;
    this.audio = opts.audio;
    this.onSave = opts.onSave;
    this.onUpdateBest = opts.onUpdateBest;
    this.onGameOver = opts.onGameOver;

    this.difficulty = opts.difficulty || 'hard';
    this.combo = 0;
    this.comboDecayUntil = 0;
    this.stickyUntil = 0;
    this.shieldActive = false;

    // New power-up timers
    this.magnetUntil = 0;
    this.ghostUntil = 0;
    this.multiplierUntil = 0;
    this.scoreMultiplier = 1;
    this.autoLaserUntil = 0;
    this.lastAutoLaser = 0;

    this.powerupsPanel = opts.powerupsPanel || null;

    this.fieldWidth = 24;
    this.fieldDepth = 36;
    this.wallThickness = 1;
    this.paddleWidth = 6;
    this.paddleHeight = 0.6;
    this.paddleDepth = 1;
    this.ballRadius = 0.35;
    this.brickCols = 10;
    this.brickRows = 5;
    this.brickSize = { x: 2, y: 1, z: 1 };
    this.level = 1;
    this.maxLives = 3;

    this.score = 0;
    this.lives = this.maxLives;
    this.hits = 0;
    this.best = { score: 0, timeMs: 0 };
    this.timeMs = 0;
    this.paused = true;
    this.lastT = 0;
    this.slowMotionUntil = 0;
    this.enlargedUntil = 0;
    this.maxBalls = 60;
    this.speedMultiplier = opts.speedMultiplier || 1;
    this.dropRate = typeof opts.dropRate === 'number' ? opts.dropRate : 0.12;

    this.scene = new THREE.Scene();
    this.clock = new THREE.Clock();
    const aspect = this.root.clientWidth / Math.max(1, this.root.clientHeight);
    this.camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 200);
    this.camera.position.set(0, 18, 34);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setSize(this.root.clientWidth, this.root.clientHeight);
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    this.root.innerHTML = '';
    this.root.appendChild(this.renderer.domElement);

    this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));
    const dir = new THREE.DirectionalLight(0xffffff, 0.8);
    dir.position.set(5, 10, 7);
    this.scene.add(dir);

    this.entities = { balls: [], bricks: [], powerups: [] };

    this._buildField();
    this._buildPaddle();
    this._spawnBall();
    this._buildBricks();

    this.targetPaddleX = 0;
    this.cameraBasePosition = this.camera.position.clone();
    this.shakeUntil = 0;
    this.shakeIntensity = 0;
    this.particles = [];
    this.animations = [];
    this.lasers = [];
    this.laserUntil = 0;
    this.bricksDescendSpeed = 0.0;
    this.dangerLineZ = this.bounds.far - 6;

    // Inputs
    this._bindInputs();
    window.addEventListener('resize', () => this._onResize());

    this._updateHUD();
  }

  _onResize() {
    const w = this.root.clientWidth;
    const h = Math.max(1, this.root.clientHeight);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _buildField() {
    const geom = new THREE.BoxGeometry(this.fieldWidth, this.wallThickness, this.fieldDepth);
    const mat = new THREE.MeshStandardMaterial({ color: 0x11131a, metalness: 0.2, roughness: 0.7 });
    const floor = new THREE.Mesh(geom, mat);
    floor.position.y = -this.paddleHeight;
    floor.receiveShadow = true;
    this.scene.add(floor);

    this.bounds = {
      left: -this.fieldWidth / 2,
      right: this.fieldWidth / 2,
      near: -this.fieldDepth / 2,
      far: this.fieldDepth / 2
    };

    const edgeGeom = new THREE.EdgesGeometry(new THREE.BoxGeometry(this.fieldWidth + 1, this.wallThickness, this.fieldDepth + 1));
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x334155 });
    const edges = new THREE.LineSegments(edgeGeom, edgeMat);
    edges.position.y = -this.paddleHeight + 0.01;
    this.scene.add(edges);

    // Shield visual line at bottom
    const shieldGeom = new THREE.PlaneGeometry(this.fieldWidth, 0.1);
    const shieldMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.0 });
    this.shieldLine = new THREE.Mesh(shieldGeom, shieldMat);
    this.shieldLine.rotation.x = -Math.PI / 2;
    this.shieldLine.position.set(0, 0.01, this.bounds.far + 0.01);
    this.scene.add(this.shieldLine);
  }

  _buildPaddle() {
    const geom = new THREE.BoxGeometry(this.paddleWidth, this.paddleHeight, this.paddleDepth);
    const mat = new THREE.MeshPhysicalMaterial({ color: 0x60a5fa, metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 });
    this.paddle = new THREE.Mesh(geom, mat);
    this.paddle.castShadow = true;
    this.paddle.position.set(0, 0, this.bounds.far - 3);
    this.scene.add(this.paddle);

    const edgeGeom = new THREE.EdgesGeometry(geom);
    const edgeMat = new THREE.LineBasicMaterial({ color: 0x93c5fd });
    const edges = new THREE.LineSegments(edgeGeom, edgeMat);
    this.paddle.add(edges);
  }

  applyExtraLife() {
    this.lives = Math.min(this.maxLives, this.lives + 1);
    this.audio.powerUp();
  }

  _spawnBall(override = null) {
    const geom = new THREE.SphereGeometry(this.ballRadius, 16, 16);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x224466, emissiveIntensity: 0.3 });
    const ball = new THREE.Mesh(geom, mat);
    ball.position.set(0, 0.6, this.paddle.position.z - 1);
    const speedBase = this.difficulty === 'easy' ? 10 : (this.difficulty === 'hard' ? 14 : 12);
    const speed = (speedBase + (this.level - 1) * 1.5) * this.speedMultiplier;
    const dir = new THREE.Vector3((Math.random() * 2 - 1) * 0.4, 0, -1).normalize();
    const vel = dir.multiplyScalar(speed);
    ball.userData.velocity = vel;
    ball.userData.trail = 0; // timer
    this.scene.add(ball);
    this.entities.balls.push(ball);
  }

  _buildBricks() {
    this.entities.bricks.forEach(b => this.scene.remove(b.mesh));
    this.entities.bricks = [];

    const startZ = this.bounds.near + 6;
    const startX = -this.fieldWidth / 2 + 2;
    const gapX = this.brickSize.x + 0.2;
    const gapZ = this.brickSize.z + 0.6;

    const colors = [0xff6b6b, 0xffd166, 0x06d6a0, 0x118ab2];

    for (let r = 0; r < this.brickRows + (this.level - 1) % 3; r++) {
      for (let c = 0; c < this.brickCols; c++) {
        const baseColor = colors[r % colors.length];
        const geom = new THREE.BoxGeometry(this.brickSize.x, this.brickSize.y, this.brickSize.z);
        const mat = new THREE.MeshStandardMaterial({ color: baseColor, metalness: 0.2, roughness: 0.5 });
        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(startX + c * gapX, 0, startZ - r * gapZ);
        mesh.castShadow = true;
        this.scene.add(mesh);
        const hp = this.difficulty === 'hard' ? 1 + Math.floor(this.level / 2) + (r % 2) : 1;
        const isBomb = this.difficulty !== 'easy' && Math.random() < 0.07;
        this.entities.bricks.push({ mesh, alive: true, hp, maxHp: hp, isBomb, baseColor });
      }
    }

    // Descend speed per level/hardness
    this.bricksDescendSpeed = this.difficulty === 'hard' ? 0.6 + this.level * 0.05 : (this.difficulty === 'easy' ? 0.2 : 0.4);
  }

  _bindInputs() {
    this.keyStates = {};
    window.addEventListener('keydown', (e) => {
      this.keyStates[e.key.toLowerCase()] = true;
      if (e.key === ' ') this.togglePause();
      if (e.key.toLowerCase() === 'f') this._tryFireLaser();
    });
    window.addEventListener('keyup', (e) => { this.keyStates[e.key.toLowerCase()] = false; });

    this.root.addEventListener('pointermove', (e) => {
      const rect = this.root.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      this.targetPaddleX = this.bounds.left + x * (this.fieldWidth);
    });

    this.root.addEventListener('click', () => this._tryFireLaser());
  }

  _tryFireLaser() {
    if (performance.now() > this.laserUntil) return;
    const geom = new THREE.CylinderGeometry(0.05, 0.05, 2, 6);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    const bolt = new THREE.Mesh(geom, mat);
    bolt.rotation.x = Math.PI / 2;
    bolt.position.set(this.paddle.position.x, 0.5, this.paddle.position.z - 1);
    bolt.userData = { vz: -32 };
    this.scene.add(bolt);
    this.lasers.push(bolt);
    this.audio.bounce();
  }

  start() {
    if (!this.paused) return;
    this.paused = false;
    this.clock.getDelta();
    this._animate();
  }

  togglePause() {
    this.paused = !this.paused;
    if (!this.paused) this._animate();
    this._updateHUD();
  }

  reset(full = false) {
    this.entities.balls.forEach(b => this.scene.remove(b));
    this.entities.powerups.forEach(p => this.scene.remove(p.mesh));
    this.entities.balls = [];
    this.entities.powerups = [];

    if (full) {
      this.level = 1;
      this.score = 0;
      this.hits = 0;
      this.lives = this.maxLives;
      this.timeMs = 0;
      this.enlargedUntil = 0;
      this.slowMotionUntil = 0;
      this._buildBricks();
    }

    this._spawnBall();
    this._updateHUD();
  }

  applyEnlargePaddle() {
    const now = performance.now();
    this.enlargedUntil = Math.max(this.enlargedUntil, now + 10000);
    this.paddle.scale.x = 1.6;
    this.audio.powerUp();
  }

  applySlowMotion() {
    const now = performance.now();
    this.slowMotionUntil = Math.max(this.slowMotionUntil, now + 8000);
    this.audio.powerUp();
  }

  applyMultiball() {
    const existing = [...this.entities.balls];
    for (const b of existing) {
      for (let i = 0; i < 4; i++) {
        if (this.entities.balls.length >= this.maxBalls) break;
        const clone = b.clone();
        const speed = b.userData.velocity.length();
        const angle = (-Math.PI / 2) + (i * (Math.PI / 6)) + (Math.random() * 0.2 - 0.1); // spread upwards
        const dir = new THREE.Vector3(Math.sin(angle), 0, Math.cos(angle));
        if (dir.z > 0) dir.z *= -1; // ensure upward
        clone.userData.velocity = dir.normalize().multiplyScalar(speed);
        clone.position.add(new THREE.Vector3((Math.random()*2-1)*0.2, 0, (Math.random()*2-1)*0.2));
        this.scene.add(clone);
        this.entities.balls.push(clone);
      }
    }
    this.audio.powerUp();
  }

  applyShield() {
    this.shieldActive = true;
    if (this.shieldLine && this.shieldLine.material) {
      this.shieldLine.material.opacity = 0.7;
    }
    this.audio.powerUp();
  }

  applySticky() {
    this.stickyUntil = performance.now() + 10000;
    this.audio.powerUp();
  }

  applyMagnet() {
    this.magnetUntil = Math.max(this.magnetUntil, performance.now() + 10000);
    this.audio.powerUp();
  }

  applyGhost() {
    this.ghostUntil = Math.max(this.ghostUntil, performance.now() + 8000);
    this.audio.powerUp();
  }

  applyMultiplier() {
    this.multiplierUntil = Math.max(this.multiplierUntil, performance.now() + 12000);
    this.scoreMultiplier = 2;
    this.audio.powerUp();
  }

  applyAutoLaser() {
    this.autoLaserUntil = Math.max(this.autoLaserUntil, performance.now() + 8000);
    this.audio.powerUp();
  }

  _animate() {
    if (this.paused) return;
    const dt = this.clock.getDelta();
    this.timeMs += dt * 1000;

    const speed = 28;
    let move = 0;
    if (this.keyStates['arrowleft'] || this.keyStates['a']) move -= 1;
    if (this.keyStates['arrowright'] || this.keyStates['d']) move += 1;
    if (move !== 0) this.targetPaddleX = (this.targetPaddleX || this.paddle.position.x) + move * speed * dt;

    const clampedTarget = THREE.MathUtils.clamp(this.targetPaddleX ?? this.paddle.position.x, this.bounds.left + (this.paddleWidth * this.paddle.scale.x) / 2, this.bounds.right - (this.paddleWidth * this.paddle.scale.x) / 2);
    const prevX = this.paddle.position.x;
    this.paddle.position.x = THREE.MathUtils.damp(this.paddle.position.x, clampedTarget, 14, dt);
    const vx = (this.paddle.position.x - prevX) / Math.max(1e-4, dt);
    this.paddle.rotation.z = THREE.MathUtils.damp(this.paddle.rotation.z, -THREE.MathUtils.clamp(vx / 160, -0.15, 0.15), 10, dt);

    if (performance.now() > this.enlargedUntil) this.paddle.scale.x = 1;
    if (performance.now() > this.multiplierUntil) this.scoreMultiplier = 1;

    const slowFactor = performance.now() < this.slowMotionUntil ? 0.55 : 1;

    // Auto laser
    if (performance.now() < this.autoLaserUntil && performance.now() - this.lastAutoLaser > 250) {
      this._tryFireLaser();
      this.lastAutoLaser = performance.now();
    }

    // Magnet effect: gently attract nearby power-ups
    if (performance.now() < this.magnetUntil) {
      for (const p of this.entities.powerups) {
        const dx = this.paddle.position.x - p.mesh.position.x;
        const dz = this.paddle.position.z - p.mesh.position.z;
        const d2 = dx*dx + dz*dz;
        if (d2 < 100) {
          const d = Math.sqrt(Math.max(0.0001, d2));
          const ax = (dx / d) * 6 * dt;
          const az = (dz / d) * 6 * dt;
          p.mesh.position.x += ax;
          p.mesh.position.z += az;
        }
      }
    }

    this._updateBalls(dt * slowFactor);
    this._updatePowerUps(dt);
    this._updateLasers(dt);
    this._updateBricksDescend(dt);
    this._updateParticles(dt);
    this._updateAnimations();

    // Camera shake
    if (performance.now() < this.shakeUntil) {
      const t = performance.now() * 0.02;
      const intensity = this.shakeIntensity * ((this.shakeUntil - performance.now()) / 250);
      this.camera.position.x = this.cameraBasePosition.x + (Math.sin(t) * 0.2 + Math.random() * 0.2) * intensity;
      this.camera.position.y = this.cameraBasePosition.y + (Math.cos(t * 1.3) * 0.2) * intensity;
    } else {
      this.camera.position.lerp(this.cameraBasePosition, THREE.MathUtils.clamp(dt * 5, 0, 1));
    }

    this._renderPowerupBadges();

    this.renderer.render(this.scene, this.camera);

    this._saveIfNeeded();
    this._updateHUD();

    requestAnimationFrame(() => this._animate());
  }

  _renderPowerupBadges() {
    if (!this.powerupsPanel) return;
    const now = performance.now();
    const items = [];
    const push = (label, until) => { if (until > now) items.push({ label, remain: Math.ceil((until - now)/1000) }); };
    push('Sticky', this.stickyUntil);
    push('Magnet', this.magnetUntil);
    push('Ghost', this.ghostUntil);
    push('x2', this.multiplierUntil);
    push('AutoLaser', this.autoLaserUntil);
    this.powerupsPanel.innerHTML = items.map(i => `<span class="powerup-badge active">${i.label} <span class="time">${i.remain}s</span></span>`).join('');
  }

  _updateBalls(dt) {
    const left = this.bounds.left + this.ballRadius;
    const right = this.bounds.right - this.ballRadius;
    const near = this.bounds.near + this.ballRadius;
    const far = this.bounds.far - this.ballRadius;

    const toRemove = [];

    for (const ball of this.entities.balls) {
      const vel = ball.userData.velocity;
      const steps = Math.max(1, Math.min(6, Math.ceil(vel.length() * dt / 0.5)));
      const stepDt = dt / steps;
      let removeThisBall = false;

      for (let s = 0; s < steps; s++) {
        ball.position.addScaledVector(vel, stepDt);
        // spawn trail
        ball.userData.trail += stepDt;
        if (ball.userData.trail >= 0.03) {
          ball.userData.trail = 0;
          this._spawnParticles(ball.position.clone(), 0x88c0ff, 2);
        }

        if (ball.position.x < left && vel.x < 0) { vel.x *= -1; ball.position.x = left; this.audio.bounce(); }
        if (ball.position.x > right && vel.x > 0) { vel.x *= -1; ball.position.x = right; this.audio.bounce(); }
        if (ball.position.z < near && vel.z < 0) { vel.z *= -1; ball.position.z = near; this.audio.bounce(); }

        if (ball.position.z > far) {
          if (this.shieldActive) {
            this.shieldActive = false;
            if (this.shieldLine && this.shieldLine.material) this.shieldLine.material.opacity = 0.0;
            vel.z = -Math.abs(vel.z);
            ball.position.z = far - 0.5;
            this.audio.bounce();
          } else {
            removeThisBall = true;
            break;
          }
        }

        const halfW = (this.paddleWidth * this.paddle.scale.x) / 2;
        const halfD = this.paddleDepth / 2;
        const minX = this.paddle.position.x - halfW - this.ballRadius;
        const maxX = this.paddle.position.x + halfW + this.ballRadius;
        const minZ = this.paddle.position.z - halfD - this.ballRadius;
        const maxZ = this.paddle.position.z + halfD + this.ballRadius;
        const withinX = ball.position.x >= minX && ball.position.x <= maxX;
        const withinZ = ball.position.z >= minZ && ball.position.z <= maxZ;
        if (withinX && withinZ && vel.z > 0) {
          const hitOffset = (ball.position.x - this.paddle.position.x) / halfW;
          if (performance.now() < this.stickyUntil) {
            vel.z = -Math.abs(vel.z) * 0.9;
            vel.x = hitOffset * 4;
          } else {
            vel.z = -Math.abs(vel.z);
            vel.x += hitOffset * 6;
          }
          if (this.difficulty === 'hard') vel.multiplyScalar(1.03);
          this.hits += 1;
          this.combo = Math.min(10, this.combo + 1);
          this.comboDecayUntil = performance.now() + 2500;
          this.audio.bounce();
        }

        for (const b of this.entities.bricks) {
          if (!b.alive) continue;
          const bx = b.mesh.position.x, bz = b.mesh.position.z;
          const halfX = this.brickSize.x / 2;
          const halfZ = this.brickSize.z / 2;
          const closestX = THREE.MathUtils.clamp(ball.position.x, bx - halfX, bx + halfX);
          const closestZ = THREE.MathUtils.clamp(ball.position.z, bz - halfZ, bz + halfZ);
          const dxn = ball.position.x - closestX;
          const dzn = ball.position.z - closestZ;
          const dist2 = dxn * dxn + dzn * dzn;
          if (dist2 <= this.ballRadius * this.ballRadius) {
            const dist = Math.max(0.0001, Math.sqrt(dist2));
            const nx = dxn / dist;
            const nz = dzn / dist;
            // Push ball out of the brick to avoid sticking
            const penetration = this.ballRadius - dist + 0.001;
            ball.position.x += nx * penetration;
            ball.position.z += nz * penetration;
            const ghost = performance.now() < this.ghostUntil;
            if (!ghost) {
              if (Math.abs(nx) > Math.abs(nz)) vel.x *= -1; else vel.z *= -1;
            }

            b.hp -= 1;
            if (b.hp <= 0) {
              b.alive = false;
              if (b.isBomb) this._explodeBomb(b.mesh.position.clone());
              this._animateBrickBreak(b.mesh);
              const comboBonus = this.combo > 0 ? this.combo * 2 : 0;
              this.score += (10 + comboBonus) * this.scoreMultiplier;
              this.combo = Math.min(10, this.combo + 1);
              this.comboDecayUntil = performance.now() + 2500;
              if (Math.random() < this.dropRate) this._spawnPowerUp(bx, bz);
              this.audio.brick();
              this._shake(0.6, 220);
            } else {
              if (b.mesh.material) {
                b.mesh.material.color = new THREE.Color(b.baseColor);
                b.mesh.material.emissive = new THREE.Color(0xffffff);
                b.mesh.material.emissiveIntensity = 0.4;
                setTimeout(() => { if (b.mesh && b.mesh.material) { b.mesh.material.emissiveIntensity = 0.0; b.mesh.material.color = new THREE.Color(b.baseColor); } }, 120);
              }
              this.audio.bounce();
            }
            // handle one brick per substep
            break;
          }
        }
      }

      if (removeThisBall) {
        toRemove.push(ball);
      }
    }

    if (toRemove.length > 0) {
      toRemove.forEach(b => {
        this.scene.remove(b);
        const idx = this.entities.balls.indexOf(b);
        if (idx >= 0) this.entities.balls.splice(idx, 1);
      });
      if (this.entities.balls.length === 0) {
        this.lives -= 1;
        this.audio.loseLife();
        this._shake(1.2, 380);
        if (this.lives <= 0) {
          if (this.onGameOver) this.onGameOver({ score: this.score, timeMs: this.timeMs, level: this.level, difficulty: this.difficulty });
          this._maybeUpdateBest();
          this.reset(true);
          this.paused = true;
        } else {
          this._spawnBall();
        }
      }
    }

    if (this.entities.bricks.every(b => !b.alive)) {
      this._advanceLevel();
    }
  }

  _spawnPowerUp(x, z) {
    const type = randomPowerUp();
    const geom = new THREE.TetrahedronGeometry(0.5);
    const color = type === PowerUpType.ENLARGE ? 0x10b981 : (type === PowerUpType.MULTIBALL ? 0x60a5fa : 0xf59e0b);
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.2, metalness: 0.1, roughness: 0.6 });
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(x, 0.5, z);
    this.scene.add(mesh);
    // Fall from top (near) toward bottom (far)
    this.entities.powerups.push({ mesh, type, vz: 2 + Math.random() * 1.5, rot: Math.random() * Math.PI });
  }

  _updatePowerUps(dt) {
    const toRemove = [];
    for (const p of this.entities.powerups) {
      p.mesh.rotation.y += dt * 2;
      p.mesh.position.z += p.vz * dt; // move toward far (bottom paddle)

      const halfW = (this.paddleWidth * this.paddle.scale.x) / 2 + 0.5;
      const halfD = this.paddleDepth / 2 + 0.5;
      const withinX = Math.abs(p.mesh.position.x - this.paddle.position.x) <= halfW;
      const withinZ = Math.abs(p.mesh.position.z - this.paddle.position.z) <= halfD;
      if (withinX && withinZ) {
        applyPowerUp(this, p.type);
        toRemove.push(p);
      }

      // Out of field (passed the paddle)
      if (p.mesh.position.z > this.bounds.far + 2) toRemove.push(p);
    }
    toRemove.forEach(p => {
      this.scene.remove(p.mesh);
      const idx = this.entities.powerups.indexOf(p);
      if (idx >= 0) this.entities.powerups.splice(idx, 1);
    });
  }

  _showLevelBanner() {
    if (!this.hud || !this.hud.levelBanner) return;
    this.hud.levelBanner.textContent = `Level ${this.level}`;
    this.hud.levelBanner.classList.remove('hidden');
    setTimeout(() => this.hud.levelBanner.classList.add('hidden'), 1100);
  }

  _updateHUD() {
    if (!this.hud) return;
    const fmtTime = (ms) => {
      const s = Math.floor(ms / 1000);
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${String(m).padStart(2,'0')}:${String(r).padStart(2,'0')}`;
    };
    this.hud.score.textContent = String(this.score);
    this.hud.level.textContent = String(this.level);
    this.hud.lives.textContent = String(this.lives);
    this.hud.hits.textContent = String(this.hits);
    this.hud.time.textContent = fmtTime(this.timeMs);
    this.hud.best.textContent = `${this.best.score} / ${fmtTime(this.best.timeMs)}`;
    this.hud.status.textContent = this.paused ? 'Paused' : 'Running';
  }

  _maybeUpdateBest() {
    if (this.score > this.best.score || (this.score === this.best.score && this.timeMs < this.best.timeMs)) {
      this.best = { score: this.score, timeMs: this.timeMs };
      if (this.onUpdateBest) this.onUpdateBest(this.best);
    }
  }

  _saveIfNeeded() {
    const now = performance.now();
    if (now - (this._lastSaveTs || 0) < 500) return;
    this._lastSaveTs = now;
    const payload = {
      level: this.level,
      score: this.score,
      lives: this.lives,
      hits: this.hits,
      timeMs: this.timeMs,
      paddle: { x: this.paddle.position.x, scaleX: this.paddle.scale.x },
      balls: this.entities.balls.map(b => ({ x: b.position.x, z: b.position.z, vx: b.userData.velocity.x, vz: b.userData.velocity.z })),
      bricks: this.entities.bricks.map(b => ({ x: b.mesh.position.x, z: b.mesh.position.z, alive: b.alive, hp: b.hp, maxHp: b.maxHp, baseColor: b.baseColor, isBomb: b.isBomb })),
      enlargedUntil: this.enlargedUntil,
      slowMotionUntil: this.slowMotionUntil,
    };
    if (this.onSave) this.onSave(payload);
  }

  restore(state) {
    if (!state) return false;
    this.level = state.level || 1;
    this.score = state.score || 0;
    this.lives = Math.max(1, Math.min(this.maxLives, state.lives || this.maxLives));
    this.hits = state.hits || 0;
    this.timeMs = state.timeMs || 0;
    this.enlargedUntil = state.enlargedUntil || 0;
    this.slowMotionUntil = state.slowMotionUntil || 0;

    this.entities.bricks.forEach(b => this.scene.remove(b.mesh));
    this.entities.bricks = [];
    for (const spec of state.bricks || []) {
      if (!spec.alive) continue;
      const baseColor = spec.baseColor ?? 0xffd166; // fallback
      const geom = new THREE.BoxGeometry(this.brickSize.x, this.brickSize.y, this.brickSize.z);
      const mat = new THREE.MeshStandardMaterial({ color: baseColor, metalness: 0.2, roughness: 0.5 });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(spec.x, 0, spec.z);
      this.scene.add(mesh);
      const hp = spec.hp ?? 1;
      const maxHp = spec.maxHp ?? hp;
      const isBomb = !!spec.isBomb;
      this.entities.bricks.push({ mesh, alive: true, hp, maxHp, isBomb, baseColor });
    }

    this.entities.balls.forEach(b => this.scene.remove(b));
    this.entities.balls = [];
    for (const b of state.balls || []) {
      const geom = new THREE.SphereGeometry(this.ballRadius, 16, 16);
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x224466, emissiveIntensity: 0.3 });
      const ball = new THREE.Mesh(geom, mat);
      ball.position.set(b.x, 0.6, b.z);
      ball.userData.velocity = new THREE.Vector3(b.vx, 0, b.vz);
      this.scene.add(ball);
      this.entities.balls.push(ball);
    }

    this.paddle.position.x = state.paddle?.x || 0;
    this.paddle.scale.x = state.paddle?.scaleX || 1;

    this._updateHUD();
    return true;
  }

  _shake(intensity = 0.6, durationMs = 220) {
    this.shakeIntensity = intensity;
    this.shakeUntil = performance.now() + durationMs;
  }

  _spawnParticles(position, color = 0xffffff, count = 10) {
    const geom = new THREE.SphereGeometry(0.08, 8, 8);
    const mat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.3, metalness: 0.2, roughness: 0.6 });
    for (let i = 0; i < count; i++) {
      const p = new THREE.Mesh(geom, mat.clone());
      p.position.copy(position);
      const dir = new THREE.Vector3((Math.random()*2-1), Math.random()*0.5, (Math.random()*2-1)).normalize();
      const speed = 3 + Math.random()*3;
      p.userData = { vel: dir.multiplyScalar(speed), life: 0.5 + Math.random()*0.4 };
      this.scene.add(p);
      this.particles.push(p);
    }
  }

  _animateBrickBreak(mesh) {
    const color = mesh.material?.color?.getHex?.() || 0xffffff;
    this._spawnParticles(mesh.position.clone(), color, 14);
    const start = performance.now();
    const startScale = mesh.scale.clone();
    const startMat = mesh.material;
    const anim = (t) => {
      const elapsed = (t - start) / 220;
      if (elapsed >= 1) {
        this.scene.remove(mesh);
        return false;
      }
      const k = 1 - elapsed;
      mesh.scale.set(startScale.x * (1 + 0.4 * (1 - k)), startScale.y * k, startScale.z * (1 + 0.4 * (1 - k)));
      if (startMat && startMat.opacity !== undefined) {
        startMat.transparent = true;
        startMat.opacity = k;
      }
      return true;
    };
    this.animations.push(anim);
  }

  _updateParticles(dt) {
    const toRemove = [];
    for (const p of this.particles) {
      p.userData.life -= dt;
      if (p.userData.life <= 0) { toRemove.push(p); continue; }
      p.position.addScaledVector(p.userData.vel, dt);
      p.userData.vel.multiplyScalar(0.96);
      const mat = p.material;
      if (mat) {
        mat.transparent = true;
        mat.opacity = Math.max(0, p.userData.life);
      }
    }
    for (const p of toRemove) {
      this.scene.remove(p);
      const i = this.particles.indexOf(p);
      if (i >= 0) this.particles.splice(i, 1);
    }
  }

  _updateAnimations() {
    if (this.animations.length === 0) return;
    const t = performance.now();
    this.animations = this.animations.filter(fn => fn(t));
  }

  _updateLasers(dt) {
    const toRemove = [];
    for (const bolt of this.lasers) {
      bolt.position.z += bolt.userData.vz * dt;
      if (bolt.position.z < this.bounds.near - 1) { toRemove.push(bolt); continue; }
      // Hit bricks
      for (const b of this.entities.bricks) {
        if (!b.alive) continue;
        const bx = b.mesh.position.x, bz = b.mesh.position.z;
        if (Math.abs(bolt.position.x - bx) <= this.brickSize.x / 2 && Math.abs(bolt.position.z - bz) <= this.brickSize.z / 2) {
          b.hp -= 2;
          if (b.hp <= 0) {
            b.alive = false;
            this._animateBrickBreak(b.mesh);
            this.score += 12;
            if (b.isBomb) this._explodeBomb(b.mesh.position);
          } else {
            if (b.mesh.material) {
              b.mesh.material.emissive = new THREE.Color(0xffffff);
              b.mesh.material.emissiveIntensity = 0.5;
              setTimeout(() => { if (b.mesh && b.mesh.material) b.mesh.material.emissiveIntensity = 0.0; }, 100);
            }
          }
          toRemove.push(bolt);
          break;
        }
      }
    }
    for (const bolt of toRemove) {
      this.scene.remove(bolt);
      const i = this.lasers.indexOf(bolt);
      if (i >= 0) this.lasers.splice(i, 1);
    }
  }

  _explodeBomb(position) {
    this._spawnParticles(position.clone(), 0xffa500, 24);
    // Splash: damage nearby bricks
    for (const b of this.entities.bricks) {
      if (!b.alive) continue;
      if (b.mesh.position.distanceTo(position) < 2.8) {
        b.hp -= 1;
        if (b.hp <= 0) {
          b.alive = false;
          this._animateBrickBreak(b.mesh);
          this.score += 8;
        }
      }
    }
    this._shake(0.8, 260);
  }

  _updateBricksDescend(dt) {
    const dz = this.bricksDescendSpeed * dt;
    for (const b of this.entities.bricks) {
      if (!b.alive) continue;
      b.mesh.position.z += dz;
      if (b.mesh.position.z > this.dangerLineZ) {
        // If bricks reach danger line, lose a life immediately
        b.alive = false;
        this._animateBrickBreak(b.mesh);
        this.lives -= 1;
        this.audio.loseLife();
        this._shake(1.0, 300);
        if (this.lives <= 0) {
          this._maybeUpdateBest();
          this.reset(true);
          this.paused = true;
          break;
        }
      }
    }
  }

  _clearEntitiesOnLevelChange() {
    this.entities.balls.forEach(b => this.scene.remove(b));
    this.entities.balls = [];
    this.entities.powerups.forEach(p => this.scene.remove(p.mesh));
    this.entities.powerups = [];
    if (this.lasers && this.lasers.length) {
      this.lasers.forEach(l => this.scene.remove(l));
      this.lasers = [];
    }
    if (this.particles && this.particles.length) {
      this.particles.forEach(p => this.scene.remove(p));
      this.particles = [];
    }
    this.animations = [];
  }

  _advanceLevel() {
    this.level += 1;
    this._clearEntitiesOnLevelChange();
    this._buildBricks();
    this._spawnBall();
    this._showLevelBanner();
  }
}
