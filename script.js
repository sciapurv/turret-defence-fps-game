import * as THREE from "https://unpkg.com/three@0.160.0/build/three.module.js";

import { PointerLockControls } from "https://unpkg.com/three@0.160.0/examples/jsm/controls/PointerLockControls.js?module";

const STORAGE_KEY = 'fps_turret_defense_settings_v3';

const DEFAULT_SETTINGS = {
  playerSpeed: 20,
  enemySpeed: 1.0,
  spawnRate: 1.0,
  turretRange: 1.0,
  turretFireRate: 1.0,
  turretCost: 1.0,
  shadows: true
};

const TURRET_TYPES = {
  mg: {
    name: 'Machine Gun',
    cost: 20,
    range: 28,
    fireRate: 0.16,
    damage: 1,
    bulletSpeed: 62,
    rotationSpeed: 8,
    color: 0x6fd0ff
  },
  sniper: {
    name: 'Sniper',
    cost: 35,
    range: 46,
    fireRate: 0.95,
    damage: 3,
    bulletSpeed: 82,
    rotationSpeed: 4,
    color: 0xffd76d
  },
  laser: {
    name: 'Laser',
    cost: 28,
    range: 24,
    fireRate: 0.06,
    damage: 1,
    bulletSpeed: 92,
    rotationSpeed: 10,
    color: 0x8affff
  }
};

const ENEMY_TYPES = {
  grunt: {
    name: 'Grunt',
    health: 1,
    speed: 2.2,
    reward: 6,
    score: 100,
    drop: [4, 8],
    color: 0xd85c5c,
    scale: 1.0,
    flyer: false
  },
  fast: {
    name: 'Runner',
    health: 1,
    speed: 3.8,
    reward: 8,
    score: 120,
    drop: [6, 10],
    color: 0x7ed1ff,
    scale: 0.92,
    flyer: false
  },
  heavy: {
    name: 'Heavy',
    health: 4,
    speed: 1.5,
    reward: 18,
    score: 260,
    drop: [12, 18],
    color: 0xa35cff,
    scale: 1.3,
    flyer: false
  },
  flyer: {
    name: 'Flyer',
    health: 2,
    speed: 2.7,
    reward: 14,
    score: 200,
    drop: [10, 15],
    color: 0x8aff9a,
    scale: 0.9,
    flyer: true
  }
};

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(a, b) { return a + Math.random() * (b - a); }
function pick(arr) { return arr[(Math.random() * arr.length) | 0]; }

function disposeObject3D(obj) {
  if (!obj) return;
  obj.traverse?.((child) => {
    if (child.geometry) {
      child.geometry.dispose?.();
    }
    if (child.material) {
      if (Array.isArray(child.material)) {
        child.material.forEach(m => m.dispose?.());
      } else {
        child.material.dispose?.();
      }
    }
  });
}

function loadSettings() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return { ...DEFAULT_SETTINGS, ...saved };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(settings) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

const UI = {
  credits: document.getElementById('credits'),
  wave: document.getElementById('wave'),
  enemies: document.getElementById('enemies'),
  turrets: document.getElementById('turrets'),
  kills: document.getElementById('kills'),
  score: document.getElementById('score'),
  baseHealth: document.getElementById('baseHealth'),
  fps: document.getElementById('fps'),
  message: document.getElementById('message'),
  overlay: document.getElementById('overlay'),
  pauseMenu: document.getElementById('pauseMenu'),
  gameOver: document.getElementById('gameOver'),
  settingsPanel: document.getElementById('settingsPanel'),
  selectionPanel: document.getElementById('selectionPanel'),
  startBtn: document.getElementById('startBtn'),
  resumeBtn: document.getElementById('resumeBtn'),
  restartBtn: document.getElementById('restartBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  overlaySettingsBtn: document.getElementById('overlaySettingsBtn'),
  pauseSettingsBtn: document.getElementById('pauseSettingsBtn'),
  saveSettingsBtn: document.getElementById('saveSettingsBtn'),
  closeSettingsBtn: document.getElementById('closeSettingsBtn'),
  pauseBtn: document.getElementById('pauseBtn'),
  upgradeBtn: document.getElementById('upgradeBtn'),
  selectedTypeLabel: document.getElementById('selectedTypeLabel'),
  turretPicker: document.getElementById('turretPicker'),
  selName: document.getElementById('selName'),
  selLevel: document.getElementById('selLevel'),
  selType: document.getElementById('selType'),
  selRange: document.getElementById('selRange'),
  selDamage: document.getElementById('selDamage'),
  selFireRate: document.getElementById('selFireRate'),
  selUpgradeCost: document.getElementById('selUpgradeCost'),
  minimap: document.getElementById('minimap'),
  playerSpeed: document.getElementById('playerSpeed'),
  enemySpeed: document.getElementById('enemySpeed'),
  spawnRate: document.getElementById('spawnRate'),
  turretRange: document.getElementById('turretRange'),
  turretFireRate: document.getElementById('turretFireRate'),
  turretCost: document.getElementById('turretCost'),
  shadows: document.getElementById('shadows'),
  playerSpeedVal: document.getElementById('playerSpeedVal'),
  enemySpeedVal: document.getElementById('enemySpeedVal'),
  spawnRateVal: document.getElementById('spawnRateVal'),
  turretRangeVal: document.getElementById('turretRangeVal'),
  turretFireRateVal: document.getElementById('turretFireRateVal'),
  turretCostVal: document.getElementById('turretCostVal')
};

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  tone(freq, duration = 0.08, type = 'sine', gain = 0.04, when = 0) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  sequence(notes) {
    notes.forEach(n => this.tone(n[0], n[1], n[2] || 'sine', n[3] || 0.04, n[4] || 0));
  }

  play(name) {
    if (!this.enabled) return;
    const map = {
      place: () => this.sequence([[620, 0.05, 'triangle', 0.05], [820, 0.05, 'triangle', 0.03, 0.04]]),
      remove: () => this.sequence([[240, 0.06, 'square', 0.03]]),
      shoot: () => this.sequence([[880, 0.03, 'square', 0.02]]),
      hit: () => this.sequence([[180, 0.05, 'sawtooth', 0.03]]),
      kill: () => this.sequence([[660, 0.05, 'triangle', 0.05], [990, 0.08, 'triangle', 0.035, 0.03]]),
      pickup: () => this.sequence([[520, 0.05, 'sine', 0.04]]),
      wave: () => this.sequence([[320, 0.08, 'triangle', 0.04], [440, 0.08, 'triangle', 0.035, 0.08]]),
      upgrade: () => this.sequence([[740, 0.05, 'triangle', 0.05], [980, 0.05, 'triangle', 0.04, 0.04]])
    };
    if (map[name]) map[name]();
  }
}

class Bullet {
  constructor(game, start, target, damage, speed, color, owner, targetEnemy = null) {
    this.game = game;
    this.damage = damage;
    this.speed = speed;
    this.owner = owner;
    this.targetEnemy = targetEnemy;
    this.life = 0.8;
    this.dead = false;

    const group = new THREE.Group();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 10, 10),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.6 })
    );
    group.add(sphere);

    const lineGeo = new THREE.BufferGeometry().setFromPoints([start.clone(), start.clone()]);
    const lineMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 });
    this.line = new THREE.Line(lineGeo, lineMat);
    group.add(this.line);

    group.position.copy(start);
    this.mesh = group;
    this.direction = target.clone().sub(start).normalize();
    this.targetPosition = target.clone();

    game.scene.add(group);
  }

  update(delta) {
    this.life -= delta;
    const prev = this.mesh.position.clone();
    this.mesh.position.addScaledVector(this.direction, this.speed * delta);

    const arr = this.line.geometry.attributes.position.array;
    arr[0] = prev.x; arr[1] = prev.y; arr[2] = prev.z;
    arr[3] = this.mesh.position.x; arr[4] = this.mesh.position.y; arr[5] = this.mesh.position.z;
    this.line.geometry.attributes.position.needsUpdate = true;

    if (this.targetEnemy && !this.targetEnemy.dead) {
      if (this.mesh.position.distanceTo(this.targetEnemy.mesh.position) < 1.2) {
        this.targetEnemy.takeDamage(this.damage, this.mesh.position.clone());
        this.life = 0;
      }
    }

    if (this.life <= 0) this.dead = true;
  }
}

class Drop {
  constructor(game, position, value) {
    this.game = game;
    this.value = value;
    this.life = 12;
    this.dead = false;

    this.mesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.28, 0.08, 18),
      new THREE.MeshStandardMaterial({ color: 0xffd76d, emissive: 0x7b5600, emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.2 })
    );
    this.mesh.rotation.x = Math.PI / 2;
    this.mesh.position.copy(position);
    this.mesh.position.y = 0.4;
    game.scene.add(this.mesh);
  }

  update(delta) {
    this.life -= delta;
    this.mesh.rotation.z += delta * 6;
    this.mesh.position.y = 0.45 + Math.sin(performance.now() * 0.006 + this.mesh.position.x) * 0.05;
    const player = this.game.controls.getObject().position;
    if (this.mesh.position.distanceTo(player) < 2.2) {
      this.game.credits += this.value;
      this.game.audio.play('pickup');
      this.dead = true;
    }
    if (this.life <= 0) this.dead = true;
  }
}

class Enemy {
  constructor(game, typeKey, spawnPoint, path) {
    this.game = game;
    this.typeKey = typeKey;
    this.type = ENEMY_TYPES[typeKey];
    this.path = path;
    this.pathIndex = 1;
    this.dead = false;
    this.bob = Math.random() * Math.PI * 2;
    this.health = this.type.health;
    this.maxHealth = this.type.health;
    this.speed = this.type.speed * game.settings.enemySpeed;
    this.reward = this.type.reward;
    this.score = this.type.score;
    this.drop = this.type.drop;
    this.isFlyer = this.type.flyer;

    this.mesh = new THREE.Group();

    const bodyMat = new THREE.MeshStandardMaterial({
      color: this.type.color,
      metalness: 0.18,
      roughness: 0.7,
      emissive: this.type.flyer ? 0x0d3317 : 0x220808,
      emissiveIntensity: 0.22
    });

    const bodyGeo = this.typeKey === 'heavy' ? new THREE.CapsuleGeometry(0.95, 2.1, 6, 10) : new THREE.CapsuleGeometry(0.7, 1.5, 6, 10);
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.castShadow = true;
    body.receiveShadow = true;
    this.mesh.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(this.typeKey === 'heavy' ? 0.6 : 0.46, 14, 14),
      new THREE.MeshStandardMaterial({ color: 0xffdfdf, roughness: 0.65, metalness: 0.1 })
    );
    head.position.y = this.typeKey === 'heavy' ? 1.95 : 1.55;
    head.castShadow = true;
    this.mesh.add(head);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.08, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0x8affff, emissive: 0x90ffff, emissiveIntensity: 2.2 })
    );
    eye.position.set(0.15, head.position.y - 0.06, 0.38);
    this.mesh.add(eye);

    if (this.isFlyer) {
      const wingMat = new THREE.MeshStandardMaterial({ color: 0x71ff94, roughness: 0.35, metalness: 0.15, emissive: 0x12391f, emissiveIntensity: 0.4 });
      const wing1 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.5), wingMat);
      const wing2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.5), wingMat);
      wing1.position.set(-0.7, 0.4, 0);
      wing2.position.set(0.7, 0.4, 0);
      this.mesh.add(wing1, wing2);
    }

    this.mesh.position.copy(spawnPoint);
    this.mesh.position.y = this.isFlyer ? 6.5 : 1.6;
    this.mesh.scale.setScalar(this.type.scale);

    this.bar = this.createHealthBar();
    this.mesh.add(this.bar);
    this.mesh.userData.enemy = this;
    game.scene.add(this.mesh);
  }

  createHealthBar() {
    const bar = new THREE.Group();
    const bg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.6, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x30060a, transparent: true, opacity: 0.9 })
    );
    const fg = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x66ff8b, transparent: true, opacity: 0.95 })
    );
    bg.position.y = 2.3;
    fg.position.y = 2.3;
    fg.position.z = 0.01;
    bar.add(bg, fg);
    bar.userData.bg = bg;
    bar.userData.fg = fg;
    return bar;
  }

  updateHealthBar() {
    const fg = this.bar.userData.fg;
    const ratio = clamp(this.health / this.maxHealth, 0, 1);
    fg.scale.x = ratio;
    fg.material.color.set(ratio > 0.5 ? 0x66ff8b : ratio > 0.25 ? 0xffd76d : 0xff6b6b);
    this.bar.quaternion.copy(this.game.camera.quaternion);
  }

  takeDamage(amount, hitPoint) {
    if (this.dead) return;
    this.health -= amount;
    this.game.audio.play('hit');
    this.game.spawnHitBurst(hitPoint, this.type.color);
    if (this.health <= 0) {
      this.die(hitPoint);
    } else {
      this.updateHealthBar();
    }
  }

  die(hitPoint) {
    if (this.dead) return;
    this.dead = true;
    this.game.audio.play('kill');
    this.game.kills += 1;
    this.game.score += this.score;
    this.game.credits += this.reward;
    this.game.spawnDeathBurst(hitPoint, this.type.color);
    this.game.spawnDrop(this.mesh.position.clone(), rand(this.drop[0], this.drop[1]));
    this.game.scene.remove(this.mesh);
  }

  update(delta) {
    if (this.dead) return;

    this.bob += delta * 8;
    const yHover = this.isFlyer ? 6.5 + Math.sin(this.bob) * 0.25 : 1.6 + Math.sin(this.bob) * 0.08;
    this.mesh.position.y = yHover;

    const targetNode = this.path[this.pathIndex];
    const target = new THREE.Vector3(targetNode.x, this.mesh.position.y, targetNode.z);
    const dist = target.distanceTo(this.mesh.position);

    if (dist < 1.2) {
      this.pathIndex++;
      if (this.pathIndex >= this.path.length) {
        this.reachCore();
      }
      return;
    }

    const dir = target.clone().sub(this.mesh.position).normalize();
    this.mesh.position.addScaledVector(dir, this.speed * delta);
    this.mesh.lookAt(target.x, this.mesh.position.y, target.z);
    this.updateHealthBar();
  }

  reachCore() {
    if (this.dead) return;
    this.dead = true;
    this.game.baseHealth -= this.typeKey === 'heavy' ? 12 : 8;
    this.game.spawnBaseBurst(this.mesh.position.clone());
    this.game.scene.remove(this.mesh);
    if (this.game.baseHealth <= 0) {
      this.game.baseHealth = 0;
      this.game.gameOver();
    }
  }
}

class Turret {
  constructor(game, position, typeKey) {
    this.game = game;
    this.typeKey = typeKey;
    this.base = TURRET_TYPES[typeKey];
    this.level = 1;
    this.dead = false;
    this.cooldown = 0;
    this.selected = false;

    this.baseStats = { ...this.base };
    this.baseCost = Math.ceil(this.base.cost * game.settings.turretCost);
    this.baseUpgradeCost = Math.ceil(this.base.cost * 0.75 * game.settings.turretCost);
    this.stats = {};
    this.recalcStats();

    this.mesh = new THREE.Group();

    const matBase = new THREE.MeshStandardMaterial({
      color: this.base.color,
      metalness: 0.55,
      roughness: 0.32,
      emissive: this.base.color,
      emissiveIntensity: 0.08
    });

    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.4, 0.7, 14), new THREE.MeshStandardMaterial({ color: 0x263a5a, metalness: 0.55, roughness: 0.35, emissive: 0x0c1e39, emissiveIntensity: 0.4 }));
    base.castShadow = true;
    base.receiveShadow = true;
    this.mesh.add(base);

    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.5, 12), new THREE.MeshStandardMaterial({ color: 0x6a89b8, metalness: 0.5, roughness: 0.3, emissive: 0x0a1d3b, emissiveIntensity: 0.5 }));
    pillar.position.y = 1.1;
    pillar.castShadow = true;
    this.mesh.add(pillar);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.7, 1.7), matBase);
    head.position.y = 2.0;
    head.castShadow = true;
    this.mesh.add(head);

    this.barrelPivot = new THREE.Group();
    this.barrelPivot.position.set(0, 2.15, 0);
    this.mesh.add(this.barrelPivot);

    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 2.3, 10), new THREE.MeshStandardMaterial({ color: 0xe9f2ff, metalness: 0.75, roughness: 0.18, emissive: this.base.color, emissiveIntensity: 0.3 }));
    barrel.rotation.z = Math.PI / 2;
    barrel.position.x = 1.1;
    barrel.castShadow = true;
    this.barrelPivot.add(barrel);

    const glow = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 10), new THREE.MeshStandardMaterial({ color: this.base.color, emissive: this.base.color, emissiveIntensity: 2.4 }));
    glow.position.set(1.95, 0, 0);
    this.barrelPivot.add(glow);

    this.selectedRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.6, 0.07, 8, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })
    );
    this.selectedRing.rotation.x = Math.PI / 2;
    this.selectedRing.position.y = 0.05;
    this.selectedRing.visible = false;
    this.mesh.add(this.selectedRing);

    this.mesh.position.copy(position);
    this.mesh.position.y = 0.35;
    this.mesh.userData.turret = this;
    game.scene.add(this.mesh);
  }

  get label() {
    return this.base.name;
  }

  recalcStats() {
    const levelBoost = this.level - 1;
    this.stats.range = this.base.range * this.game.settings.turretRange * (1 + levelBoost * 0.18);
    this.stats.fireRate = this.base.fireRate * this.game.settings.turretFireRate * Math.pow(0.9, levelBoost);
    this.stats.damage = this.base.damage + (this.typeKey === 'sniper' ? 1.5 : 1) * levelBoost;
    this.stats.bulletSpeed = this.base.bulletSpeed;
    this.stats.rotationSpeed = this.base.rotationSpeed * (1 + levelBoost * 0.06);
    this.upgradeCost = this.baseUpgradeCost;
  }

  get upgradeCostNow() {
    return Math.ceil(this.upgradeCost * Math.pow(1.45, this.level - 1));
  }

  getTurretTip() {
    const local = new THREE.Vector3(2.0, 2.15, 0);
    return this.mesh.localToWorld(local.clone());
  }

  setSelected(v) {
    this.selected = v;
    this.selectedRing.visible = v;
  }

  upgrade() {
    if (this.game.credits < this.upgradeCostNow) return false;
    this.game.credits -= this.upgradeCostNow;
    this.level += 1;
    this.recalcStats();
    this.game.audio.play('upgrade');
    this.game.showMessage(`${this.label} upgraded to level ${this.level}`, 1.4);
    return true;
  }

  update(delta) {
    if (this.dead) return;

    this.cooldown -= delta;
    let nearest = null;
    let best = Infinity;

    for (const enemy of this.game.enemies) {
      if (enemy.dead) continue;
      const d = this.mesh.position.distanceTo(enemy.mesh.position);
      if (d < this.stats.range && d < best) {
        best = d;
        nearest = enemy;
      }
    }

    if (nearest) {
      const targetPos = nearest.mesh.position.clone().add(new THREE.Vector3(0, 0.7, 0));
      const tip = this.getTurretTip();
      const dir = targetPos.clone().sub(tip);
      const yaw = Math.atan2(dir.x, dir.z);
      const horiz = Math.sqrt(dir.x * dir.x + dir.z * dir.z);
      const pitch = Math.atan2(dir.y, horiz);

      this.mesh.rotation.y = lerpAngle(this.mesh.rotation.y, yaw, delta * this.stats.rotationSpeed);
      this.barrelPivot.rotation.z = -pitch;

      if (this.cooldown <= 0) {
        this.cooldown = this.stats.fireRate;
        this.game.spawnBullet(tip, targetPos, this.stats.damage, this.stats.bulletSpeed, this.base.color, this, nearest);
        this.game.audio.play('shoot');
        this.game.spawnMuzzleFlash(tip, this.base.color);
      }
    } else {
      this.mesh.rotation.y += delta * 0.4;
    }
  }
}

class WaveManager {
  constructor(game) {
    this.game = game;
    this.wave = 1;
    this.spawned = 0;
    this.timer = 0;
    this.active = false;
  }

  start() {
    this.spawned = 0;
    this.timer = 0;
    this.active = true;
    this.game.audio.play('wave');
    this.game.showMessage(`Wave ${this.wave} started`, 1.3);
  }

  spawnCount() {
    return 6 + this.wave * 3;
  }

  spawnInterval() {
    return clamp((1.05 - this.wave * 0.05) / this.game.settings.spawnRate, 0.18, 2.0);
  }

  enemyPick() {
    const w = this.wave;
    const pool = ['grunt'];
    if (w >= 2) pool.push('fast');
    if (w >= 4) pool.push('heavy');
    if (w >= 5) pool.push('flyer');
    const weights = {
      grunt: 5,
      fast: w >= 2 ? 3 : 0,
      heavy: w >= 4 ? 2 : 0,
      flyer: w >= 5 ? 2 : 0
    };
    const bag = [];
    for (const [k, v] of Object.entries(weights)) {
      for (let i = 0; i < v; i++) bag.push(k);
    }
    return bag.length ? pick(bag) : 'grunt';
  }

  update(delta) {
    if (!this.active) {
      this.start();
      return;
    }

    const total = this.spawnCount();
    if (this.spawned < total) {
      this.timer -= delta;
      if (this.timer <= 0) {
        this.game.spawnEnemy(this.enemyPick());
        this.spawned++;
        this.timer = this.spawnInterval();
      }
    }

    if (this.spawned >= total && this.game.enemies.length === 0) {
      this.wave++;
      this.active = false;
      this.spawned = 0;
      this.game.credits += 18 + this.wave * 3;
      this.game.showMessage(`Wave ${this.wave} incoming`, 1.4);
    }
  }

  reset() {
    this.wave = 1;
    this.spawned = 0;
    this.timer = 0;
    this.active = false;
  }
}

function lerpAngle(a, b, t) {
  let diff = (b - a + Math.PI) % (Math.PI * 2) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

class Game {
  constructor() {
    this.settings = loadSettings();
    this.audio = new AudioEngine();
    this.clock = new THREE.Clock();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x08111e);
    this.scene.fog = new THREE.Fog(0x08111e, 20, 170);

    this.camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.1, 1000);
    this.camera.position.set(0, 2, 28);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !!this.settings.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.body.appendChild(this.renderer.domElement);

    this.controls = new PointerLockControls(this.camera, document.body);
    this.scene.add(this.controls.getObject());

    this.state = 'menu';
    this.keys = { KeyW: false, KeyA: false, KeyS: false, KeyD: false, Space: false, ShiftLeft: false, ShiftRight: false };
    this.flyMode = false;
    this.lastSpacePress = 0;
    this.velocity = new THREE.Vector3();
    this.direction = new THREE.Vector3();
    this.canJump = false;

    this.credits = 100;
    this.kills = 0;
    this.score = 0;
    this.baseHealth = 100;
    this.turretCost = 20;
    this.selectedTurretType = 'mg';
    this.selectedTurret = null;

    this.enemies = [];
    this.turrets = [];
    this.bullets = [];
    this.drops = [];
    this.effects = [];

    this.arenaSize = 120;
    this.coreRadius = 5.5;
    this.spawnPoints = [
      new THREE.Vector3(-52, 0, -52), new THREE.Vector3(52, 0, -52),
      new THREE.Vector3(-52, 0, 52), new THREE.Vector3(52, 0, 52),
      new THREE.Vector3(0, 0, -58), new THREE.Vector3(0, 0, 58),
      new THREE.Vector3(-58, 0, 0), new THREE.Vector3(58, 0, 0)
    ];
    this.pathNodes = [
      [new THREE.Vector3(-35, 0, -12), new THREE.Vector3(-12, 0, -28), new THREE.Vector3(0, 0, 0)],
      [new THREE.Vector3(35, 0, -12), new THREE.Vector3(12, 0, -28), new THREE.Vector3(0, 0, 0)],
      [new THREE.Vector3(-35, 0, 12), new THREE.Vector3(-12, 0, 28), new THREE.Vector3(0, 0, 0)],
      [new THREE.Vector3(35, 0, 12), new THREE.Vector3(12, 0, 28), new THREE.Vector3(0, 0, 0)],
      [new THREE.Vector3(-12, 0, -35), new THREE.Vector3(-28, 0, -12), new THREE.Vector3(0, 0, 0)],
      [new THREE.Vector3(12, 0, 35), new THREE.Vector3(28, 0, 12), new THREE.Vector3(0, 0, 0)]
    ];

    this.raycaster = new THREE.Raycaster();
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.fpsSmooth = 60;

    this.preview = this.makePreview();
    this.preview.position.y = 0;
    this.scene.add(this.preview);
    this.preview.visible = false;
    this.previewValid = false;
    this.previewPoint = new THREE.Vector3();

    this.waveManager = new WaveManager(this);

    this.mmCtx = UI.minimap.getContext('2d');

    this.createLights();
    this.createArena();
    this.createCore();
    this.bindInputs();
    this.bindUI();
    this.syncSettingsUI();
    this.updateSelectedTurretPanel();

    this.showMessage('Click Start Game', 2.2);
    this.renderLoop();
  }

  createLights() {
    this.scene.add(new THREE.HemisphereLight(0x9dbbff, 0x0b1020, 1.1));

    this.sun = new THREE.DirectionalLight(0xcfe6ff, 2.6);
    this.sun.position.set(30, 60, 18);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 180;
    this.sun.shadow.camera.left = -80;
    this.sun.shadow.camera.right = 80;
    this.sun.shadow.camera.top = 80;
    this.sun.shadow.camera.bottom = -80;
    this.scene.add(this.sun);

    const coreLight = new THREE.PointLight(0x76a9ff, 24, 40, 2);
    coreLight.position.set(0, 8, 0);
    this.scene.add(coreLight);
  }

  createArena() {
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(this.arenaSize, this.arenaSize, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x0c1526, metalness: 0.25, roughness: 0.85 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const grid = new THREE.GridHelper(this.arenaSize, 30, 0x3b6cff, 0x183059);
    grid.position.y = 0.01;
    this.scene.add(grid);

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x13203a, metalness: 0.2, roughness: 0.8 });
    const wallGeo = new THREE.BoxGeometry(this.arenaSize, 12, 1.2);
    [
      { x: 0, z: -this.arenaSize / 2, rot: 0 },
      { x: 0, z: this.arenaSize / 2, rot: 0 },
      { x: -this.arenaSize / 2, z: 0, rot: Math.PI / 2 },
      { x: this.arenaSize / 2, z: 0, rot: Math.PI / 2 }
    ].forEach(w => {
      const m = new THREE.Mesh(wallGeo, wallMat);
      m.position.set(w.x, 6, w.z);
      m.rotation.y = w.rot;
      m.castShadow = true;
      m.receiveShadow = true;
      this.scene.add(m);
    });

    const obstacleMat = new THREE.MeshStandardMaterial({ color: 0x1b2e4d, metalness: 0.35, roughness: 0.7 });
    [
      [-22, 1.2, -18, 7, 2.4, 7], [18, 1.2, -20, 9, 2.4, 5],
      [-24, 1.6, 20, 5, 3.2, 12], [24, 1.6, 18, 5, 3.2, 12],
      [-6, 1.0, 26, 12, 2, 5], [8, 1.0, 28, 12, 2, 5],
      [-30, 0.8, 0, 4, 1.6, 14], [30, 0.8, 0, 4, 1.6, 14]
    ].forEach(p => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(p[3], p[4], p[5]), obstacleMat);
      mesh.position.set(p[0], p[1], p[2]);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.scene.add(mesh);
    });

    const platformMat = new THREE.MeshStandardMaterial({ color: 0x182844, metalness: 0.2, roughness: 0.65 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(16, 1.4, 16), platformMat);
    p1.position.set(-32, 0.7, 32);
    p1.castShadow = true; p1.receiveShadow = true; this.scene.add(p1);
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(14, 1.4, 14), platformMat);
    p2.position.set(32, 0.7, -32);
    p2.castShadow = true; p2.receiveShadow = true; this.scene.add(p2);

    for (let i = 0; i < 8; i++) {
      const pillar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.2, 12 + (i % 2) * 4, 12),
        new THREE.MeshStandardMaterial({ color: 0x0f1c33, metalness: 0.35, roughness: 0.7 })
      );
      const angle = (i / 8) * Math.PI * 2;
      pillar.position.set(Math.cos(angle) * 42, 6, Math.sin(angle) * 42);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      this.scene.add(pillar);
    }

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(8, 0.35, 12, 48),
      new THREE.MeshStandardMaterial({ color: 0x5aa0ff, emissive: 0x1e4cff, emissiveIntensity: 1.4, metalness: 0.1, roughness: 0.2 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.25;
    this.scene.add(ring);
  }

  createCore() {
    this.core = new THREE.Group();

    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(this.coreRadius, this.coreRadius, 3.5, 18),
      new THREE.MeshStandardMaterial({ color: 0x24406d, metalness: 0.45, roughness: 0.35, emissive: 0x09254d, emissiveIntensity: 0.5 })
    );
    base.castShadow = true;
    base.receiveShadow = true;
    this.core.add(base);

    const tower = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 2.2, 7, 12),
      new THREE.MeshStandardMaterial({ color: 0x4169a7, metalness: 0.5, roughness: 0.35, emissive: 0x10214a, emissiveIntensity: 0.6 })
    );
    tower.position.y = 5.5;
    tower.castShadow = true;
    tower.receiveShadow = true;
    this.core.add(tower);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(1.2, 18, 18),
      new THREE.MeshStandardMaterial({ color: 0xaad4ff, emissive: 0x69aaff, emissiveIntensity: 2.4, metalness: 0.1, roughness: 0.15 })
    );
    orb.position.y = 8.2;
    this.core.add(orb);

    this.core.position.set(0, 1.75, 0);
    this.scene.add(this.core);
  }

  makePreview() {
    const g = new THREE.Group();
    const material = new THREE.MeshStandardMaterial({
      color: 0x43ff8b,
      transparent: true,
      opacity: 0.55,
      emissive: 0x155d2e,
      emissiveIntensity: 1.2
    });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 0.6, 12), material);
    base.position.y = 0.3;
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 1.6, 10), material);
    stand.position.y = 1.3;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 1.8, 8), material);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(0, 1.95, 0.8);
    g.add(base, stand, barrel);
    g.userData.material = material;
    return g;
  }

  bindInputs() {
    addEventListener('resize', () => this.onResize());
    addEventListener('keydown', e => this.onKeyDown(e));
    addEventListener('keyup', e => this.onKeyUp(e));
    addEventListener('mousedown', e => this.onMouseDown(e));
    addEventListener('mousemove', () => this.updatePreview());
    addEventListener('contextmenu', e => e.preventDefault());

    this.controls.addEventListener('lock', () => {
      this.audio.ensure();
      if (this.state === 'menu') this.startGame();
      else if (this.state === 'paused') this.resumeGame();
    });
    this.controls.addEventListener('unlock', () => {
      if (this.state === 'playing') this.pauseGame();
    });
  }

  bindUI() {
    UI.startBtn.addEventListener('click', () => this.controls.lock());
    UI.resumeBtn.addEventListener('click', () => this.controls.lock());
    UI.restartBtn.addEventListener('click', () => this.restartGame());

    UI.settingsBtn.addEventListener('click', () => this.openSettings());
    UI.overlaySettingsBtn.addEventListener('click', () => this.openSettings());
    UI.pauseSettingsBtn.addEventListener('click', () => this.openSettings());

    UI.closeSettingsBtn.addEventListener('click', () => this.closeSettings());
    UI.saveSettingsBtn.addEventListener('click', () => this.saveSettingsFromUI());
    [UI.playerSpeed, UI.enemySpeed, UI.spawnRate, UI.turretRange, UI.turretFireRate, UI.turretCost, UI.shadows].forEach(el => {
      el.addEventListener('input', () => {
        this.updateSettingsLabels();
        this.readSettingsFromUI();
        saveSettings(this.settings);
        this.applySettings();
      });
    });

    UI.pauseBtn.addEventListener('click', () => {
      if (this.state === 'playing') this.controls.unlock();
      else if (this.state === 'paused') this.controls.lock();
    });

    UI.upgradeBtn.addEventListener('click', () => this.upgradeSelectedTurret());

    document.querySelectorAll('.picker').forEach(btn => {
      btn.addEventListener('click', () => this.setTurretType(btn.dataset.turret));
    });
  }

  syncSettingsUI() {
    const s = this.settings;
    UI.playerSpeed.value = s.playerSpeed;
    UI.enemySpeed.value = s.enemySpeed;
    UI.spawnRate.value = s.spawnRate;
    UI.turretRange.value = s.turretRange;
    UI.turretFireRate.value = s.turretFireRate;
    UI.turretCost.value = s.turretCost;
    UI.shadows.checked = s.shadows;

    this.updateSettingsLabels();
  }

  updateSettingsLabels() {
    UI.playerSpeedVal.textContent = `${Number(UI.playerSpeed.value).toFixed(1)}`;
    UI.enemySpeedVal.textContent = `${Number(UI.enemySpeed.value).toFixed(1)}x`;
    UI.spawnRateVal.textContent = `${Number(UI.spawnRate.value).toFixed(1)}x`;
    UI.turretRangeVal.textContent = `${Number(UI.turretRange.value).toFixed(2)}x`;
    UI.turretFireRateVal.textContent = `${Number(UI.turretFireRate.value).toFixed(2)}x`;
    UI.turretCostVal.textContent = `${Number(UI.turretCost.value).toFixed(2)}x`;
  }

  readSettingsFromUI() {
    this.settings.playerSpeed = Number(UI.playerSpeed.value);
    this.settings.enemySpeed = Number(UI.enemySpeed.value);
    this.settings.spawnRate = Number(UI.spawnRate.value);
    this.settings.turretRange = Number(UI.turretRange.value);
    this.settings.turretFireRate = Number(UI.turretFireRate.value);
    this.settings.turretCost = Number(UI.turretCost.value);
    this.settings.shadows = UI.shadows.checked;
  }

  saveSettingsFromUI() {
    this.readSettingsFromUI();
    saveSettings(this.settings);
    this.applySettings();
    this.showMessage('Settings saved', 1.2);
    this.closeSettings();
  }

  applySettings() {
    this.renderer.shadowMap.enabled = !!this.settings.shadows;
    this.turretCost = Math.ceil(20 * this.settings.turretCost);
    for (const turret of this.turrets) turret.recalcStats();
    for (const enemy of this.enemies) enemy.speed = enemy.type.speed * this.settings.enemySpeed;
    this.updateSelectedTurretPanel();
  }

  openSettings() {
    UI.settingsPanel.classList.remove('hidden');
    UI.settingsPanel.classList.add('visible');
    if (this.state === 'playing') this.preview.visible = false;
  }

  closeSettings() {
    UI.settingsPanel.classList.add('hidden');
    UI.settingsPanel.classList.remove('visible');
  }

  showMessage(text, duration = 1.8) {
    UI.message.textContent = text;
    UI.message.classList.add('show');
    clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => UI.message.classList.remove('show'), duration * 1000);
  }

  setTurretType(typeKey) {
    this.selectedTurretType = typeKey;
    UI.selectedTypeLabel.textContent = TURRET_TYPES[typeKey].name;
    document.querySelectorAll('.picker').forEach(btn => btn.classList.toggle('active', btn.dataset.turret === typeKey));
  }

  onKeyDown(e) {
    if (e.code === 'Escape') {
      if (this.state === 'playing') this.controls.unlock();
      else if (this.state === 'paused') this.controls.lock();
    }

    if (e.code === 'Space' && !e.repeat) {
      const now = performance.now();
      if (now - this.lastSpacePress < 300) {
        this.flyMode = !this.flyMode;
        this.canJump = false;
        this.velocity.y = 0;
        this.showMessage(this.flyMode ? 'Fly mode enabled' : 'Fly mode disabled', 1.2);
      }
      this.lastSpacePress = now;
    }

    if (e.code === 'Digit1') this.setTurretType('mg');
    if (e.code === 'Digit2') this.setTurretType('sniper');
    if (e.code === 'Digit3') this.setTurretType('laser');
    if (e.code === 'KeyE') this.selectTurretUnderCrosshair();
    if (e.code === 'KeyU') this.upgradeSelectedTurret();
    this.keys[e.code] = true;
  }

  onKeyUp(e) {
    this.keys[e.code] = false;
  }

  onMouseDown(e) {
    if (this.state !== 'playing' || !this.controls.isLocked) return;
    if (e.button === 0) {
      if (!this.placeTurret()) this.showMessage('Invalid placement or not enough credits', 1.0);
    } else if (e.button === 2) {
      this.removeTurretUnderCrosshair();
    }
    this.audio.ensure();
  }

  startGame() {
    this.state = 'playing';
    UI.overlay.classList.add('hidden');
    UI.overlay.classList.remove('visible');
    UI.pauseMenu.classList.add('hidden');
    UI.pauseMenu.classList.remove('visible');
    UI.gameOver.classList.add('hidden');
    UI.gameOver.classList.remove('visible');
    this.showMessage('Wave 1 started', 1.2);
    this.waveManager.reset();
    this.waveManager.start();
  }

  pauseGame() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    UI.pauseMenu.classList.remove('hidden');
    UI.pauseMenu.classList.add('visible');
    this.preview.visible = false;
  }

  resumeGame() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    UI.pauseMenu.classList.add('hidden');
    UI.pauseMenu.classList.remove('visible');
  }

  gameOver() {
    this.state = 'gameover';
    UI.gameOver.classList.remove('hidden');
    UI.gameOver.classList.add('visible');
    this.preview.visible = false;
    this.controls.unlock();
  }


  restartGame() {
    this.state = 'resetting';

    // Make sure nothing from the previous round keeps running.
    // removed unlock during restart
    this.preview.visible = false;
    this.previewValid = false;
    this.previewPoint.set(0, 0, 0);
    this.flyMode = false;
    this.lastSpacePress = 0;
    this.velocity.set(0, 0, 0);
    this.canJump = false;

    this.keys.KeyW = false;
    this.keys.KeyA = false;
    this.keys.KeyS = false;
    this.keys.KeyD = false;
    this.keys.Space = false;
    this.keys.ShiftLeft = false;
    this.keys.ShiftRight = false;

    this.clearAll();

    this.credits = 100;
    this.kills = 0;
    this.score = 0;
    this.baseHealth = 100;

    this.waveManager.reset();
    this.selectedTurret = null;
    this.updateSelectedTurretPanel();

    this.controls.getObject().position.set(0, 2, 28);

    UI.gameOver.classList.add('hidden');
    UI.gameOver.classList.remove('visible');
    UI.pauseMenu.classList.add('hidden');
    UI.pauseMenu.classList.remove('visible');
    UI.overlay.classList.add('hidden');
    UI.overlay.classList.remove('visible');
    UI.message.classList.remove('show');

    this.state = 'playing';
    this.showMessage('Wave 1 started', 1.2);
    this.waveManager.start();
    this.updateHUD();
    setTimeout(() => { if (!this.controls.isLocked) this.controls.lock(); }, 50);
  }

  clearAll() {
    [...this.enemies, ...this.turrets, ...this.bullets, ...this.drops, ...this.effects].forEach(item => {
      if (item.mesh) {
        this.scene.remove(item.mesh);
        disposeObject3D(item.mesh);
      }
      if (item.line) {
        disposeObject3D(item.line);
      }
    });

    this.enemies = [];
    this.turrets = [];
    this.bullets = [];
    this.drops = [];
    this.effects = [];
    this.selectedTurret = null;
    this.updateSelectedTurretPanel();
  }

  onResize() {
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(innerWidth, innerHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  }

  lerpAngle(a, b, t) {
    return lerpAngle(a, b, t);
  }

  getFloorTarget() {
    const origin = this.camera.getWorldPosition(new THREE.Vector3());
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    if (Math.abs(dir.y) < 0.0001) return null;
    const t = -origin.y / dir.y;
    if (t <= 0) return null;
    const p = origin.clone().addScaledVector(dir, t);
    return p;
  }

  updatePreview() {
    if (this.state !== 'playing') {
      this.preview.visible = false;
      return;
    }
    const p = this.getFloorTarget();
    if (!p) {
      this.preview.visible = false;
      return;
    }
    p.y = 0;
    p.x = clamp(p.x, -this.arenaSize / 2 + 4, this.arenaSize / 2 - 4);
    p.z = clamp(p.z, -this.arenaSize / 2 + 4, this.arenaSize / 2 - 4);

    p.x = Math.round(p.x / 2) * 2;
    p.z = Math.round(p.z / 2) * 2;

    this.previewValid = this.isPlacementValid(p);
    this.preview.visible = true;
    this.preview.position.copy(p);
    this.preview.traverse(obj => {
      if (obj.isMesh && obj.material) obj.material.color.set(this.previewValid ? 0x43ff8b : 0xff6262);
    });
    this.previewPoint.copy(p);
  }

  isPlacementValid(pos) {
    if (pos.length() < this.coreRadius + 5) return false;
    if (Math.abs(pos.x) > this.arenaSize / 2 - 5 || Math.abs(pos.z) > this.arenaSize / 2 - 5) return false;
    for (const turret of this.turrets) {
      if (turret.mesh.position.distanceTo(pos) < 4.2) return false;
    }
    return true;
  }

  placeTurret() {
    const cost = Math.ceil(TURRET_TYPES[this.selectedTurretType].cost * this.settings.turretCost);
    if (this.credits < cost) return false;
    if (!this.previewValid) return false;

    const turret = new Turret(this, this.previewPoint.clone(), this.selectedTurretType);
    this.turrets.push(turret);
    this.credits -= cost;
    this.audio.play('place');
    this.showMessage(`${turret.label} placed`, 1.1);
    this.updateSelectedTurretPanel();
    return true;
  }

  removeTurretUnderCrosshair() {
    const turret = this.getTurretUnderCrosshair();
    if (!turret) {
      this.showMessage('No turret under crosshair', 1.0);
      return;
    }
    this.scene.remove(turret.mesh);
    this.turrets = this.turrets.filter(t => t !== turret);
    if (this.selectedTurret === turret) {
      turret.setSelected(false);
      this.selectedTurret = null;
    }
    this.credits += Math.floor(turret.baseCost * 0.5);
    this.audio.play('remove');
    this.showMessage('Turret removed', 1.0);
    this.updateSelectedTurretPanel();
  }

  selectTurretUnderCrosshair() {
    const turret = this.getTurretUnderCrosshair();
    if (!turret) {
      if (this.selectedTurret) this.selectedTurret.setSelected(false);
      this.selectedTurret = null;
      this.updateSelectedTurretPanel();
      this.showMessage('No turret selected', 1.0);
      return;
    }
    if (this.selectedTurret && this.selectedTurret !== turret) this.selectedTurret.setSelected(false);
    this.selectedTurret = turret;
    turret.setSelected(true);
    this.updateSelectedTurretPanel();
    this.showMessage(`${turret.label} selected`, 1.0);
  }

  getTurretUnderCrosshair() {
    this.raycaster.setFromCamera(new THREE.Vector2(0, 0), this.camera);
    const hits = this.raycaster.intersectObjects(this.turrets.map(t => t.mesh), true);
    if (!hits.length) return null;

    let obj = hits[0].object;
    while (obj) {
      if (obj.userData && obj.userData.turret) return obj.userData.turret;
      obj = obj.parent;
    }
    return null;
  }

  upgradeSelectedTurret() {
    if (!this.selectedTurret) {
      this.showMessage('Select a turret first', 1.0);
      return;
    }
    if (!this.selectedTurret.upgrade()) {
      this.showMessage('Not enough credits to upgrade', 1.0);
      return;
    }
    this.updateSelectedTurretPanel();
  }

  updateSelectedTurretPanel() {
    if (!this.selectedTurret) {
      UI.selectionPanel.classList.add('hidden');
      UI.selectionPanel.classList.remove('visible');
      UI.selName.textContent = 'None';
      UI.selLevel.textContent = '-';
      UI.selType.textContent = '-';
      UI.selRange.textContent = '-';
      UI.selDamage.textContent = '-';
      UI.selFireRate.textContent = '-';
      UI.selUpgradeCost.textContent = '-';
      return;
    }

    const t = this.selectedTurret;
    UI.selectionPanel.classList.remove('hidden');
    UI.selectionPanel.classList.add('visible');
    UI.selName.textContent = t.label;
    UI.selLevel.textContent = t.level;
    UI.selType.textContent = t.typeKey.toUpperCase();
    UI.selRange.textContent = t.stats.range.toFixed(1);
    UI.selDamage.textContent = t.stats.damage.toFixed(1);
    UI.selFireRate.textContent = t.stats.fireRate.toFixed(2);
    UI.selUpgradeCost.textContent = t.upgradeCostNow;
  }

  spawnBullet(start, target, damage, speed, color, ownerTurret, targetEnemy) {
    const bullet = new Bullet(this, start, target, damage, speed, color, 'turret', targetEnemy);
    this.bullets.push(bullet);
  }

  spawnEnemy(typeKey) {
    const spawnPoint = this.spawnPoints[(Math.random() * this.spawnPoints.length) | 0].clone();
    const path = this.pathNodes[(Math.random() * this.pathNodes.length) | 0].map(v => v.clone());
    const enemy = new Enemy(this, typeKey, spawnPoint, [spawnPoint.clone(), ...path]);
    this.enemies.push(enemy);
  }

  spawnDrop(position, value) {
    this.drops.push(new Drop(this, position, value));
  }

  spawnHitBurst(position, color) {
    this.spawnParticleBurst(position, color, 9, 0.55);
  }

  spawnDeathBurst(position, color) {
    this.spawnParticleBurst(position, color, 18, 0.8);
  }

  spawnBaseBurst(position) {
    this.spawnParticleBurst(position, 0xff8d8d, 16, 0.65);
  }

  spawnMuzzleFlash(position, color) {
    const flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 8, 8),
      new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 3.0, transparent: true, opacity: 0.95 })
    );
    flash.position.copy(position);
    this.scene.add(flash);
    this.effects.push({ mesh: flash, life: 0.08, type: 'flash' });
  }

  spawnParticleBurst(position, color, count, life) {
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.07 + Math.random() * 0.05, 8, 8),
        new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.7, transparent: true, opacity: 0.95 })
      );
      mesh.position.copy(position);
      this.scene.add(mesh);
      this.effects.push({
        mesh,
        velocity: new THREE.Vector3((Math.random() - 0.5) * 10, Math.random() * 8 + 1, (Math.random() - 0.5) * 10),
        life: life + Math.random() * 0.25,
        gravity: 12,
        type: 'particle'
      });
    }
  }

  updatePlayer(delta) {
    if (this.state !== 'playing' || !this.controls.isLocked) return;

    const moveSpeed = this.settings.playerSpeed * 4;

    const obj = this.controls.getObject();

    if (this.flyMode) {
      const x = (this.keys.KeyD ? 1 : 0) - (this.keys.KeyA ? 1 : 0);
      const z = (this.keys.KeyW ? 1 : 0) - (this.keys.KeyS ? 1 : 0);

      if (x !== 0) {
        this.controls.moveRight(x * moveSpeed * delta);
      }
      if (z !== 0) {
        this.controls.moveForward(z * moveSpeed * delta);
      }

      if (this.keys.Space) obj.position.y += moveSpeed * delta;
      if (this.keys.ShiftLeft || this.keys.ShiftRight) obj.position.y -= moveSpeed * delta;

      const limit = this.arenaSize / 2 - 3;
      obj.position.x = clamp(obj.position.x, -limit, limit);
      obj.position.z = clamp(obj.position.z, -limit, limit);
      obj.position.y = clamp(obj.position.y, 2, 60);
      this.velocity.set(0, 0, 0);
      this.canJump = false;
      return;
    }

    this.direction.set(
      (this.keys.KeyD ? 1 : 0) - (this.keys.KeyA ? 1 : 0),
      0,
      (this.keys.KeyW ? 1 : 0) - (this.keys.KeyS ? 1 : 0)
    );
    if (this.direction.lengthSq() > 0) this.direction.normalize();

    const speed = this.settings.playerSpeed * 4;
    this.velocity.x += this.direction.x * speed * delta;
    this.velocity.z += this.direction.z * speed * delta;

    this.velocity.x -= this.velocity.x * 10.0 * delta;
    this.velocity.z -= this.velocity.z * 10.0 * delta;
    this.velocity.y -= 20.0 * delta;

    if (this.keys.Space && this.canJump) {
      this.velocity.y = 8.5;
      this.canJump = false;
    }

    this.controls.moveRight(this.velocity.x * delta);
    this.controls.moveForward(this.velocity.z * delta);

    obj.position.y += this.velocity.y * delta;

    const groundY = 2;
    if (obj.position.y < groundY) {
      obj.position.y = groundY;
      this.velocity.y = 0;
      this.canJump = true;
    }

    const limit = this.arenaSize / 2 - 3;
    obj.position.x = clamp(obj.position.x, -limit, limit);
    obj.position.z = clamp(obj.position.z, -limit, limit);
  }

  updateTurrets(delta) {
    for (const turret of this.turrets) turret.update(delta);
  }

  updateEnemies(delta) {
    for (const enemy of this.enemies) enemy.update(delta);
    this.enemies = this.enemies.filter(e => !e.dead);
  }

  updateBullets(delta) {
    for (const b of this.bullets) b.update(delta);
    for (const b of this.bullets) {
      if (b.dead) this.scene.remove(b.mesh);
    }
    this.bullets = this.bullets.filter(b => !b.dead);
  }

  updateDrops(delta) {
    for (const d of this.drops) d.update(delta);
    for (const d of this.drops) {
      if (d.dead) this.scene.remove(d.mesh);
    }
    this.drops = this.drops.filter(d => !d.dead);
  }

  updateEffects(delta) {
    for (const e of this.effects) {
      e.life -= delta;
      if (e.type === 'particle') {
        e.velocity.y -= e.gravity * delta;
        e.mesh.position.addScaledVector(e.velocity, delta);
        e.mesh.scale.multiplyScalar(0.985);
        e.mesh.material.opacity = Math.max(0, e.life / 0.8);
      } else if (e.type === 'flash') {
        e.mesh.material.opacity = Math.max(0, e.life / 0.08);
        e.mesh.scale.setScalar(1 + (0.08 - e.life) * 12);
      }
      if (e.life <= 0) this.scene.remove(e.mesh);
    }
    this.effects = this.effects.filter(e => e.life > 0);
  }

  updateWaves(delta) {
    this.waveManager.update(delta);
  }

  updateHUD() {
    UI.credits.textContent = Math.floor(this.credits);
    UI.wave.textContent = this.waveManager.wave;
    UI.enemies.textContent = this.enemies.length + this.waveManager.spawned;
    UI.turrets.textContent = this.turrets.length;
    UI.kills.textContent = this.kills;
    UI.score.textContent = this.score;
    UI.baseHealth.textContent = this.baseHealth;
    UI.selectedTypeLabel.textContent = TURRET_TYPES[this.selectedTurretType].name;
  }

  drawMinimap() {
    const ctx = this.mmCtx;
    const w = UI.minimap.width;
    const h = UI.minimap.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(8, 13, 25, 0.95)';
    ctx.fillRect(0, 0, w, h);

    const pad = 12;
    const scale = (w - pad * 2) / this.arenaSize;
    const cx = w / 2;
    const cy = h / 2;

    ctx.strokeStyle = 'rgba(125,170,255,0.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    ctx.beginPath();
    ctx.arc(cx, cy, this.coreRadius * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(105,170,255,0.9)';
    ctx.fill();

    const toMap = (v) => [cx + v.x * scale, cy + v.z * scale];

    for (const turret of this.turrets) {
      const [x, y] = toMap(turret.mesh.position);
      ctx.fillStyle = '#7df2ff';
      ctx.fillRect(x - 2, y - 2, 4, 4);
    }

    for (const enemy of this.enemies) {
      const [x, y] = toMap(enemy.mesh.position);
      ctx.fillStyle = enemy.isFlyer ? '#8aff9a' : '#ff7b7b';
      ctx.beginPath();
      ctx.arc(x, y, enemy.isFlyer ? 2 : 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const drop of this.drops) {
      const [x, y] = toMap(drop.mesh.position);
      ctx.fillStyle = '#ffd76d';
      ctx.fillRect(x - 1, y - 1, 2, 2);
    }

    const p = this.controls.getObject().position;
    const [px, py] = toMap(p);
    const dir = this.camera.getWorldDirection(new THREE.Vector3());
    const angle = Math.atan2(dir.x, dir.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = '#ecf2ff';
    ctx.beginPath();
    ctx.moveTo(0, -5);
    ctx.lineTo(-3, 4);
    ctx.lineTo(3, 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }

  updateFPS(delta) {
    this.fpsAccum += delta;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.25) {
      this.fpsSmooth = this.fpsFrames / this.fpsAccum;
      UI.fps.textContent = Math.round(this.fpsSmooth);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }
  }

  update(delta) {
    if (this.state === 'playing') {
      this.updatePlayer(delta);
      this.updateTurrets(delta);
      this.updateEnemies(delta);
      this.updateBullets(delta);
      this.updateDrops(delta);
      this.updateEffects(delta);
      this.updateWaves(delta);
      this.updateHUD();
    } else {
      this.preview.visible = false;
      this.updateBullets(delta);
      this.updateDrops(delta);
      this.updateEffects(delta);
    }

    this.core.rotation.y += delta * 0.45;
    this.updateFPS(delta);
    this.drawMinimap();
    this.renderer.render(this.scene, this.camera);
  }

  renderLoop() {
    const tick = () => {
      requestAnimationFrame(tick);
      const delta = Math.min(this.clock.getDelta(), 0.033);
      this.update(delta);
    };
    tick();
  }

  spawnEnemy(typeKey) {
    const spawn = this.spawnPoints[(Math.random() * this.spawnPoints.length) | 0].clone();
    const path = this.pathNodes[(Math.random() * this.pathNodes.length) | 0].map(v => v.clone());
    this.enemies.push(new Enemy(this, typeKey, spawn, [spawn.clone(), ...path]));
  }

  applyEnemySpeedSetting() {
    for (const enemy of this.enemies) enemy.speed = enemy.type.speed * this.settings.enemySpeed;
  }

  updateSelectedTurretPanel() {
    if (!this.selectedTurret) {
      UI.selectionPanel.classList.add('hidden');
      UI.selectionPanel.classList.remove('visible');
      UI.selName.textContent = 'None';
      UI.selLevel.textContent = '-';
      UI.selType.textContent = '-';
      UI.selRange.textContent = '-';
      UI.selDamage.textContent = '-';
      UI.selFireRate.textContent = '-';
      UI.selUpgradeCost.textContent = '-';
      return;
    }
    const t = this.selectedTurret;
    UI.selectionPanel.classList.remove('hidden');
    UI.selectionPanel.classList.add('visible');
    UI.selName.textContent = t.label;
    UI.selLevel.textContent = t.level;
    UI.selType.textContent = t.typeKey.toUpperCase();
    UI.selRange.textContent = t.stats.range.toFixed(1);
    UI.selDamage.textContent = t.stats.damage.toFixed(1);
    UI.selFireRate.textContent = t.stats.fireRate.toFixed(2);
    UI.selUpgradeCost.textContent = t.upgradeCostNow;
  }
}

const game = new Game();
window.game = game;
