class StickWarGame {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ui = ui;
    this.renderer = new GameRenderer(canvas);

    this.running = false;
    this.paused = false;
    this.ended = false;
    this.lastTime = 0;

    this.mode = 'campaign'; // 'campaign', 'endless', 'tournament', 'lan'
    this.lanRole = null; // 'host' | 'guest'
    this.lanSyncTimer = 0;
    this.levelConfig = null;
    this.skyTheme = 'day';

    this.cameraX = 0;
    this.cameraShake = 0;
    this.dragging = false;
    this.dragPointerId = null;
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragLastX = 0;
    this.dragLastTime = 0;
    this.dragVelocityX = 0;
    this.cameraVelocityX = 0;
    this.minimapRect = null;

    this.keys = {};
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualBlock = false;
    this.virtualAttack = false;

    this.units = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.mines = [];

    this.playerStatue = null;
    this.enemyStatue = null;
    this.ai = null;

    this.playerGold = 500;
    this.enemyGold = 500;
    this.enemyGoldBonus = 1;
    this.playerStance = 'defend';
    this.enemyStance = 'defend';
    this.trainQueue = [];
    this.enemyTrainQueue = [];
    this.controlledUnit = null;

    this.activeBuffs = { miner_hustle: 0, swordwrath_rage: 0, healing_ward: 0, arrow_rain: 0 };
    this.spellCooldowns = { miner_hustle: 0, swordwrath_rage: 0, arrow_rain: 0, healing_ward: 0, golden_spearton: 0 };
    this.arrowRainTimer = 0;

    this.stats = { kills: 0, time: 0 };
    this.passiveGoldTimer = 0;

    this.bindInputs();
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  resizeCanvas() {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.canvas.height = 560;
    this.canvas.width = Math.max(1, Math.round(560 * (rect.width / rect.height)));
    this.cameraX = Math.max(0, Math.min(WORLD_WIDTH - this.canvas.width, this.cameraX));
  }

  bindInputs() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (!this.running || this.paused) return;

      if (e.code === 'Escape' || e.code === 'Tab') {
        if (this.controlledUnit) {
          e.preventDefault();
          this.controlledUnit = null;
          this.virtualMoveX = 0;
          this.virtualMoveY = 0;
          this.virtualAttack = false;
          this.virtualBlock = false;
          this.ui.updateControlHint(null);
        }
      }
      if (e.code === 'Digit1') this.setStance('garrison');
      if (e.code === 'Digit2') this.setStance('defend');
      if (e.code === 'Digit3') this.setStance('attack');
      if (e.code === 'Space' && this.controlledUnit) e.preventDefault();
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    const getCanvasCoords = (clientX, clientY) => {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) * (this.canvas.width / rect.width),
        y: (clientY - rect.top) * (this.canvas.height / rect.height)
      };
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (!this.running || this.paused) return;
      if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const pos = getCanvasCoords(e.clientX, e.clientY);

      this.dragging = true;
      this.dragPointerId = e.pointerId;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.dragLastX = e.clientX;
      this.dragLastTime = e.timeStamp;
      this.dragVelocityX = 0;
      this.isMinimapDragging = false;

      if (this.minimapRect) {
        const mr = this.minimapRect;
        if (pos.x >= mr.x && pos.x <= mr.x + mr.w && pos.y >= mr.y && pos.y <= mr.y + mr.h) {
          this.isMinimapDragging = true;
          const ratio = (pos.x - mr.x) / mr.w;
          this.cameraX = Math.max(0, Math.min(WORLD_WIDTH - this.canvas.width, ratio * WORLD_WIDTH - this.canvas.width / 2));
        }
      }

      this.cameraVelocityX = 0;
      this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragging || e.pointerId !== this.dragPointerId) return;
      const rect = this.canvas.getBoundingClientRect();
      const dx = e.clientX - this.dragLastX;
      const elapsed = Math.max(1, e.timeStamp - this.dragLastTime) / 1000;
      const worldPerPixel = this.canvas.width / rect.width;
      const currentVelocityX = -dx * worldPerPixel * 1.4 / elapsed;
      this.dragVelocityX = Math.max(-2400, Math.min(
        2400,
        this.dragVelocityX * 0.65 + currentVelocityX * 0.35
      ));
      this.dragLastX = e.clientX;
      this.dragLastTime = e.timeStamp;

      if (this.isMinimapDragging && this.minimapRect) {
        const pos = getCanvasCoords(e.clientX, e.clientY);
        const ratio = Math.max(0, Math.min(1, (pos.x - this.minimapRect.x) / this.minimapRect.w));
        this.cameraX = Math.max(0, Math.min(WORLD_WIDTH - this.canvas.width, ratio * WORLD_WIDTH - this.canvas.width / 2));
      } else {
        this.cameraX = Math.max(0, Math.min(
          WORLD_WIDTH - this.canvas.width,
          this.cameraX - dx * worldPerPixel * 1.4
        ));
      }
    });

    const finishDrag = (e) => {
      if (!this.dragging || e.pointerId !== this.dragPointerId) return;
      const moved = Math.hypot(e.clientX - this.dragStartX, e.clientY - this.dragStartY);
      if (moved < 8 && !this.isMinimapDragging && !(this.mode === 'lan' && this.lanRole === 'guest')) {
        const pos = getCanvasCoords(this.dragStartX, this.dragStartY);
        const worldX = pos.x + this.cameraX;
        const worldY = pos.y;
        let clickedUnit = null;
        let bestScore = Infinity;
        for (const u of this.units) {
          if (u.dead || u.garrisoned || u.team !== 'player' || u.type === 'minion') continue;
          const dx = Math.abs(u.x - worldX);
          const dy = Math.abs((u.y - u.height / 2) - worldY);
          if (dx < 34 && dy < u.height * 0.78) {
            const score = Math.hypot(dx, dy) - (u.y - GROUND_Y) * 0.15;
            if (score < bestScore) {
              bestScore = score;
              clickedUnit = u;
            }
          }
        }

        if (clickedUnit) {
          this.controlledUnit = clickedUnit;
          this.ui.updateControlHint(clickedUnit);
          this.notify(`Mengontrol ${UNIT_DEFS[clickedUnit.type].name}!`, '#ffd54f');
        }
      }

      this.cameraVelocityX = this.isMinimapDragging || moved < 8 ? 0 : this.dragVelocityX;
      this.dragging = false;
      this.dragPointerId = null;
      this.isMinimapDragging = false;
    };

    this.canvas.addEventListener('pointerup', finishDrag);
    this.canvas.addEventListener('pointercancel', finishDrag);
  }

  startMatch(options) {
    this.resizeCanvas();
    this.mode = options.mode;
    this.lanRole = options.lanRole || null;
    this.levelConfig = options.levelConfig || {};
    this.skyTheme = this.levelConfig.skyTheme || (this.mode === 'endless' ? 'blood' : 'sunset');

    this.units = [];
    this.projectiles = [];
    this.particles = [];
    this.floatingTexts = [];
    this.shockwaves = [];
    this.trainQueue = [];
    this.enemyTrainQueue = [];
    this.controlledUnit = null;
    this.cameraVelocityX = 0;
    this.dragVelocityX = 0;
    this.dragging = false;
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.virtualBlock = false;
    this.virtualAttack = false;

    const upg = this.mode === 'lan' ? {} : SaveSystem.data.upgrades;
    const crownLvl = upg.statue_crown || 0;
    const hpLvl = upg.statue_hp || 0;
    const castleLvl = upg.castle_archidon || 0;

    const baseGold = this.mode === 'endless' ? 650 : 500;
    this.playerGold = Math.round(baseGold * (1 + crownLvl * 0.15));
    this.enemyGold = this.mode === 'lan' ? 500 : (this.levelConfig.enemyStartGold || 500);
    this.enemyGoldBonus = this.mode === 'lan' ? 1.0 : (this.levelConfig.enemyGoldBonus || 1.0);
    this.playerStance = 'defend';
    this.enemyStance = this.mode === 'endless' ? 'attack' : 'defend';

    this.activeBuffs = { miner_hustle: 0, swordwrath_rage: 0, healing_ward: 0, arrow_rain: 0 };
    this.spellCooldowns = { miner_hustle: 0, swordwrath_rage: 0, arrow_rain: 0, healing_ward: 0, golden_spearton: 0 };
    this.stats = { kills: 0, time: 0 };

    const statueMaxHp = this.mode === 'lan' ? 2400 : (1800 + crownLvl * 250 + hpLvl * 450);
    this.playerStatue = new Statue('player', 190, statueMaxHp, castleLvl, crownLvl, hpLvl);
    this.enemyStatue = new Statue(
      'enemy',
      WORLD_WIDTH - 190,
      this.mode === 'endless' ? 999999 : (this.mode === 'lan' ? 2400 : (this.levelConfig.enemyStatueHp || 2000)),
      0, 0, 0
    );
    this.enemyStatueType = this.mode === 'endless' ? 'giant' : (this.levelConfig.preferredUnit || 'swordwrath');

    this.mines = [
      new GoldMine(340, 'player', 2),
      new GoldMine(445, 'player', 22),
      new GoldMine(550, 'player', 6),
      new GoldMine(665, 'player', 26),
      new GoldMine(WORLD_WIDTH - 340, 'enemy', 2),
      new GoldMine(WORLD_WIDTH - 445, 'enemy', 22),
      new GoldMine(WORLD_WIDTH - 550, 'enemy', 6),
      new GoldMine(WORLD_WIDTH - 665, 'enemy', 26)
    ];

    if (!(this.mode === 'lan' && this.lanRole === 'guest')) {
      this.spawnPlayerUnit('miner');
      this.spawnPlayerUnit('miner');
      if (this.mode !== 'endless') {
        this.spawnEnemyUnit('miner', true);
        this.spawnEnemyUnit('miner', true);
      }
    }

    this.ai = new EnemyAI(this, this.levelConfig);
    this.cameraX = (this.mode === 'lan' && this.lanRole === 'guest') ? (WORLD_WIDTH - this.canvas.width) : 0;
    this.running = true;
    this.paused = false;
    this.ended = false;
    this.lastTime = performance.now();

    this.ui.updateStanceButtons('defend');
    this.ui.updateControlHint(null);
    this.notify(
      this.mode === 'lan'
        ? (this.lanRole === 'host' ? 'LAN: Kamu adalah ORDER (Kiri)!' : 'LAN: Kamu adalah CHAOS (Kanan)!')
        : (this.mode === 'endless' ? 'Day-Z Dimulai! Bertahan dari Zombie!' : `Pertempuran: ${this.levelConfig.name || 'Battle'}`),
      '#ffd54f'
    );

    requestAnimationFrame((t) => this.loop(t));
  }

  getMyTeam() {
    return (this.mode === 'lan' && this.lanRole === 'guest') ? 'enemy' : 'player';
  }

  getTeamPop(team) {
    const alivePop = this.units.filter(u => !u.dead && u.team === team).reduce((s, u) => s + u.pop, 0);
    const q = team === 'player' ? this.trainQueue : this.enemyTrainQueue;
    const queuedPop = q.reduce((s, item) => s + UNIT_DEFS[item.type].pop, 0);
    return alivePop + queuedPop;
  }

  getPlayerPop() {
    return this.getTeamPop(this.getMyTeam());
  }

  getMyGold() {
    return this.getMyTeam() === 'enemy' ? this.enemyGold : this.playerGold;
  }

  getMyQueue() {
    return this.getMyTeam() === 'enemy' ? this.enemyTrainQueue : this.trainQueue;
  }

  queueUnit(type) {
    if (!this.running || this.paused) return;
    if (this.mode === 'lan' && this.lanRole === 'guest') {
      LAN.send({ type: 'guest_cmd', action: 'train', unitType: type });
      return;
    }
    this.queueTeamUnit('player', type);
  }

  queueTeamUnit(team, type) {
    const def = UNIT_DEFS[type];
    if (!def) return;
    const queue = team === 'player' ? this.trainQueue : this.enemyTrainQueue;
    const gold = team === 'player' ? this.playerGold : this.enemyGold;
    if (gold < def.cost) {
      if (team === 'player') this.notify('Emas tidak cukup!', '#ef5350');
      return;
    }
    if (this.getTeamPop(team) + def.pop > MAX_POP) {
      if (team === 'player') this.notify('Populasi penuh! Maksimal 50.', '#ef5350');
      return;
    }
    if (team === 'player') this.playerGold -= def.cost;
    else this.enemyGold -= def.cost;
    queue.push({ type, remaining: def.trainTime, total: def.trainTime });
    if (team === 'player') SFX.mine();
  }

  spawnPlayerUnit(type, options = {}) {
    const upg = this.mode === 'lan' ? {} : SaveSystem.data.upgrades;
    const u = new Unit(type, 'player', this.playerStatue.x + 55 + Math.random() * 25, upg, options);
    this.units.push(u);
    return u;
  }

  spawnEnemyUnit(type, free = false, options = {}) {
    const def = UNIT_DEFS[type];
    if (!free) {
      if (this.enemyGold < def.cost) return null;
      this.enemyGold -= def.cost;
    }
    const u = new Unit(type, 'enemy', this.enemyStatue.x - 55 - Math.random() * 25, {}, options);
    this.units.push(u);
    return u;
  }

  setStance(stance) {
    if (!this.running || this.paused) return;
    if (this.mode === 'lan' && this.lanRole === 'guest') {
      this.enemyStance = stance;
      LAN.send({ type: 'guest_cmd', action: 'stance', stance });
      SFX.horn(stance);
      this.ui.updateStanceButtons(stance);
      return;
    }
    this.playerStance = stance;
    SFX.horn(stance);
    this.ui.updateStanceButtons(stance);
    const labels = {
      garrison: 'GARRISON! Mundur ke Patung & menara pemanah!',
      defend: 'BERTAHAN! Bentuk formasi di depan Patung!',
      attack: 'SERANG! Hancurkan Patung musuh!'
    };
    this.notify(labels[stance], stance === 'attack' ? '#ff7043' : '#4fc3f7');
  }

  handleLanGuestCmd(msg) {
    if (this.mode !== 'lan' || this.lanRole !== 'host' || !this.running) return;
    if (msg.action === 'train' && msg.unitType) {
      this.queueTeamUnit('enemy', msg.unitType);
    } else if (msg.action === 'stance' && msg.stance) {
      this.enemyStance = msg.stance;
    }
  }

  applyLanStateSnapshot(snap) {
    if (this.mode !== 'lan' || this.lanRole !== 'guest') return;
    this.playerGold = snap.pg;
    this.enemyGold = snap.eg;
    this.playerStance = snap.ps;
    this.enemyStance = snap.es;
    this.playerStatue.hp = snap.php;
    this.playerStatue.maxHp = snap.pmhp;
    this.enemyStatue.hp = snap.ehp;
    this.enemyStatue.maxHp = snap.emhp;
    this.stats.time = snap.t;
    this.enemyTrainQueue = snap.eq || [];

    this.units = (snap.u || []).map(su => {
      const def = UNIT_DEFS[su.ty] || UNIT_DEFS.swordwrath;
      return {
        id: su.id, type: su.ty, team: su.tm, x: su.x, y: su.y !== undefined ? su.y : GROUND_Y,
        dir: su.d, hp: su.hp, maxHp: su.mhp, height: def.height, pop: def.pop,
        state: su.st, walkCycle: su.wc, attackAnim: su.aa, blocking: !!su.bl,
        carryingGold: su.cg || 0, goldCap: def.goldCap || 40, upgradeLevel: 0,
        isGolden: !!su.gd, stunTimer: su.sn || 0, hitFlash: 0, dead: false, garrisoned: !!su.gr
      };
    });

    this.projectiles = (snap.pr || []).map(sp => ({
      x: sp.x, y: sp.y, angle: sp.a, type: sp.ty, dead: false
    }));
  }

  triggerManualAttack() {
    const u = this.controlledUnit;
    if (!u || u.dead) return;
    u.performManualPrimaryAction(this);
  }

  triggerManualSpecial() {
    const u = this.controlledUnit;
    if (!u || u.dead || u.specialCooldown > 0) return;
    u.performSpecial(this);
  }

  castSpell(spellId) {
    if (!this.running || this.paused) return;
    if (this.mode === 'lan') {
      this.notify('Spell dinonaktifkan di Mode LAN agar adil!', '#ffab40');
      return;
    }
    const def = SPELL_DEFS[spellId];
    if (!def) return;
    if (this.spellCooldowns[spellId] > 0) return;
    if (SaveSystem.data.gems < def.cost) {
      this.notify('Permata tidak cukup untuk Spell ini!', '#ef5350');
      return;
    }

    SaveSystem.data.gems -= def.cost;
    SaveSystem.save();
    this.spellCooldowns[spellId] = def.cooldown;
    SFX.spell();

    if (spellId === 'miner_hustle') {
      this.activeBuffs.miner_hustle = def.duration;
      this.notify('⚡ Miner Hustle aktif! Tambang +65% lebih cepat!', '#ffd54f');
    } else if (spellId === 'swordwrath_rage') {
      this.activeBuffs.swordwrath_rage = def.duration;
      this.notify('🔥 Swordwrath Rage aktif! Serangan brutal!', '#ff7043');
    } else if (spellId === 'healing_ward') {
      this.activeBuffs.healing_ward = def.duration;
      this.notify('💚 Healing Ward aktif! Pasukan dipulihkan!', '#69f0ae');
    } else if (spellId === 'arrow_rain') {
      this.activeBuffs.arrow_rain = def.duration;
      this.arrowRainTimer = 0;
      this.notify('🌧️ Arrow Rain! Hujan panah menghantam musuh!', '#81d4fa');
    } else if (spellId === 'golden_spearton') {
      this.spawnPlayerUnit('spearton', { isGolden: true });
      this.notify('👑 Golden Spearton elit bergabung ke medan perang!', '#ffd54f');
    }
  }

  spawnParticles(x, y, color, count = 6) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 180,
        vy: -Math.random() * 140 - 30,
        size: 2 + Math.random() * 2.5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7
      });
    }
  }

  spawnFloatingText(x, y, text, color = '#ffffff') {
    this.floatingTexts.push({ x, y, text, color, life: 0.95, maxLife: 0.95 });
  }

  notify(msg, color = '#ffd54f') {
    this.ui.showToast(msg, color);
  }

  loop(now) {
    if (!this.running) return;
    const dt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    if (!this.paused && !this.ended) {
      if (this.mode === 'lan' && this.lanRole === 'guest') {
        this.updateGuestCamera(dt);
      } else {
        this.update(dt);
      }
    }
    this.renderer.render(this);
    this.ui.updateHUD(this);

    requestAnimationFrame((t) => this.loop(t));
  }

  updateGuestCamera(dt) {
    const panSpeed = 620;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) this.cameraX = Math.max(0, this.cameraX - panSpeed * dt);
    if (this.keys['KeyD'] || this.keys['ArrowRight']) this.cameraX = Math.min(WORLD_WIDTH - this.canvas.width, this.cameraX + panSpeed * dt);
    this.updateCameraInertia(dt);
  }

  updateCameraInertia(dt) {
    if (this.dragging || this.controlledUnit || this.keys['KeyA'] || this.keys['ArrowLeft'] || this.keys['KeyD'] || this.keys['ArrowRight']) return;
    if (Math.abs(this.cameraVelocityX) < 8) {
      this.cameraVelocityX = 0;
      return;
    }

    const previousX = this.cameraX;
    this.cameraX = Math.max(0, Math.min(WORLD_WIDTH - this.canvas.width, this.cameraX + this.cameraVelocityX * dt));
    if (this.cameraX === previousX && (this.cameraX === 0 || this.cameraX === WORLD_WIDTH - this.canvas.width)) {
      this.cameraVelocityX = 0;
      return;
    }
    this.cameraVelocityX *= Math.exp(-5.2 * dt);
  }

  update(dt) {
    this.stats.time += dt;
    if (this.cameraShake > 0) this.cameraShake = Math.max(0, this.cameraShake - dt * 25);

    // Clear dead controlled unit reference cleanly
    if (this.controlledUnit && this.controlledUnit.dead) {
      this.controlledUnit = null;
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
      this.virtualBlock = false;
      this.virtualAttack = false;
      this.ui.updateControlHint(null);
    }

    // Fair passive gold income (same base rate for both sides)
    this.passiveGoldTimer += dt;
    if (this.passiveGoldTimer >= 1.0) {
      this.passiveGoldTimer -= 1.0;
      this.playerGold += 6;
      this.enemyGold += Math.round(6 * (this.mode === 'lan' ? 1 : this.enemyGoldBonus));
    }

    // Camera pan / follow
    if (this.controlledUnit && !this.controlledUnit.dead) {
      this.cameraVelocityX = 0;
      const targetCam = Math.max(0, Math.min(WORLD_WIDTH - this.canvas.width, this.controlledUnit.x - this.canvas.width * 0.42));
      this.cameraX += (targetCam - this.cameraX) * Math.min(1, dt * 6);
    } else {
      const panSpeed = 620;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) {
        this.cameraVelocityX = 0;
        this.cameraX = Math.max(0, this.cameraX - panSpeed * dt);
      }
      if (this.keys['KeyD'] || this.keys['ArrowRight']) {
        this.cameraVelocityX = 0;
        this.cameraX = Math.min(WORLD_WIDTH - this.canvas.width, this.cameraX + panSpeed * dt);
      }
      this.updateCameraInertia(dt);
    }

    // Training queues (Player & LAN Guest)
    if (this.trainQueue.length > 0) {
      this.trainQueue[0].remaining -= dt;
      if (this.trainQueue[0].remaining <= 0) {
        const done = this.trainQueue.shift();
        this.spawnPlayerUnit(done.type);
      }
    }
    if (this.enemyTrainQueue.length > 0) {
      this.enemyTrainQueue[0].remaining -= dt;
      if (this.enemyTrainQueue[0].remaining <= 0) {
        const done = this.enemyTrainQueue.shift();
        this.spawnEnemyUnit(done.type, true);
      }
    }

    // Buffs & Cooldowns
    for (const k of Object.keys(this.activeBuffs)) {
      if (this.activeBuffs[k] > 0) this.activeBuffs[k] = Math.max(0, this.activeBuffs[k] - dt);
    }
    for (const k of Object.keys(this.spellCooldowns)) {
      if (this.spellCooldowns[k] > 0) this.spellCooldowns[k] = Math.max(0, this.spellCooldowns[k] - dt);
    }

    if (this.activeBuffs.healing_ward > 0) {
      for (const u of this.units) {
        if (!u.dead && u.team === 'player') u.hp = Math.min(u.maxHp, u.hp + 16 * dt);
      }
    }

    if (this.activeBuffs.arrow_rain > 0) {
      this.arrowRainTimer -= dt;
      if (this.arrowRainTimer <= 0) {
        this.arrowRainTimer = 0.08;
        const enemies = this.units.filter(u => !u.dead && u.team === 'enemy');
        const center = enemies.length > 0 ? enemies[Math.floor(Math.random() * enemies.length)].x : (WORLD_WIDTH * 0.65);
        this.projectiles.push(new Projectile({
          x: center + (Math.random() - 0.5) * 380,
          y: 25,
          vx: 110 + Math.random() * 90,
          vy: 280 + Math.random() * 120,
          damage: 24,
          team: 'player',
          type: 'arrow',
          ownerId: 0
        }));
      }
    }

    this.updateCastleArchers(this.playerStatue, dt);
    this.updateCastleArchers(this.enemyStatue, dt);

    // Authentic Stick War: Legacy Player Statue Reinforcements at 35% HP (losing 2/3 HP)
    if (this.mode !== 'lan' && !this.playerStatue.reinforcementTriggered && this.playerStatue.hp > 0 && this.playerStatue.hp < this.playerStatue.maxHp * 0.35) {
      this.playerStatue.reinforcementTriggered = true;
      SFX.reinforcements();
      this.notify('🛡️ Pasukan Bantuan Order tiba! Pertahankan Patung!', '#69f0ae');
      const upg = SaveSystem.data.upgrades || {};
      const extraSpear = 1 + (upg.statue_crown || 0);
      const extraSword = 2 + (upg.statue_hp || 0);
      const extraMiner = upg.castle_archidon || 0;
      for (let i = 0; i < extraSpear; i++) this.spawnPlayerUnit('spearton');
      for (let i = 0; i < extraSword; i++) this.spawnPlayerUnit('swordwrath');
      for (let i = 0; i < extraMiner; i++) this.spawnPlayerUnit('miner');
    }

    if (this.playerStatue.hitFlash > 0) this.playerStatue.hitFlash -= dt;
    if (this.enemyStatue.hitFlash > 0) this.enemyStatue.hitFlash -= dt;
    if (this.playerStatue.castleShootAnim > 0) this.playerStatue.castleShootAnim = Math.max(0, this.playerStatue.castleShootAnim - dt);
    if (this.enemyStatue.castleShootAnim > 0) this.enemyStatue.castleShootAnim = Math.max(0, this.enemyStatue.castleShootAnim - dt);

    if (this.ai) this.ai.update(dt);

    for (const u of this.units) u.update(dt, this);
    this.resolveUnitSeparation(dt);
    this.units = this.units.filter(u => !u.dead);

    for (const p of this.projectiles) p.update(dt, this);
    this.projectiles = this.projectiles.filter(p => !p.dead);

    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 400 * dt;
      pt.life -= dt;
    }
    this.particles = this.particles.filter(pt => pt.life > 0);

    for (const sw of this.shockwaves) {
      sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 10);
      sw.alpha -= dt * 2.2;
    }
    this.shockwaves = this.shockwaves.filter(sw => sw.alpha > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 28 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter(ft => ft.life > 0);

    // Broadcast LAN state from Host to Guest at 20Hz
    if (this.mode === 'lan' && this.lanRole === 'host') {
      this.lanSyncTimer -= dt;
      if (this.lanSyncTimer <= 0) {
        this.lanSyncTimer = 0.05;
        LAN.send({
          type: 'state_sync',
          pg: Math.floor(this.playerGold),
          eg: Math.floor(this.enemyGold),
          ps: this.playerStance,
          es: this.enemyStance,
          php: Math.round(this.playerStatue.hp),
          pmhp: this.playerStatue.maxHp,
          ehp: Math.round(this.enemyStatue.hp),
          emhp: this.enemyStatue.maxHp,
          t: Math.floor(this.stats.time),
          eq: this.enemyTrainQueue,
          u: this.units.map(u => ({
            id: u.id, ty: u.type, tm: u.team, x: Math.round(u.x), y: Math.round(u.y), d: u.dir,
            hp: Math.round(u.hp), mhp: u.maxHp, st: u.state, wc: +u.walkCycle.toFixed(2),
            aa: +u.attackAnim.toFixed(2), bl: u.blocking ? 1 : 0, cg: u.carryingGold,
            gd: u.isGolden ? 1 : 0, sn: u.stunTimer > 0 ? 1 : 0, gr: u.garrisoned ? 1 : 0
          })),
          pr: this.projectiles.map(p => ({ x: Math.round(p.x), y: Math.round(p.y), a: +p.angle.toFixed(2), ty: p.type }))
        });
      }
    }

    if (this.playerStatue.hp <= 0) {
      this.finishMatch(false);
    } else if (this.mode !== 'endless' && this.enemyStatue.hp <= 0) {
      this.finishMatch(true);
    }
  }

  // 2.5D Anti-Overlap Separation: pushes overlapping units apart in X and Y depth lanes
  resolveUnitSeparation(dt) {
    const minDepthY = GROUND_Y - 10;
    const maxDepthY = GROUND_Y + 46;
    const active = this.units.filter(u => !u.dead && !u.garrisoned);
    const n = active.length;

    for (let i = 0; i < n; i++) {
      const a = active[i];
      const aBig = a.type === 'giant' || a.type === 'giant_dead';
      for (let j = i + 1; j < n; j++) {
        const b = active[j];
        const bBig = b.type === 'giant' || b.type === 'giant_dead';

        const minX = (aBig || bBig) ? 38 : 24;
        const minY = (aBig || bBig) ? 20 : 14;

        let dx = b.x - a.x;
        let dy = b.y - a.y;

        if (Math.abs(dx) >= minX || Math.abs(dy) >= minY) continue;

        if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) {
          dx = (a.id < b.id ? 1 : -1) * 0.5;
          dy = ((a.id % 2 === 0) ? 1 : -1) * 0.5;
        }

        const nx = dx / minX;
        const ny = dy / minY;
        const distSq = nx * nx + ny * ny;

        if (distSq < 1 && distSq > 0) {
          const dist = Math.sqrt(distSq);
          const overlap = 1 - dist;
          const pushX = (nx / dist) * overlap * minX * Math.min(1, dt * 8.5);
          const pushY = (ny / dist) * overlap * minY * Math.min(1, dt * 11.0);

          const aFixed = a === this.controlledUnit || a.state === 'mine';
          const bFixed = b === this.controlledUnit || b.state === 'mine';
          if (aFixed && bFixed) continue;
          const aWeight = aFixed ? 0 : (bFixed ? 1 : 0.5);
          const bWeight = 1 - aWeight;

          a.x = Math.max(55, Math.min(WORLD_WIDTH - 55, a.x - pushX * aWeight));
          b.x = Math.max(55, Math.min(WORLD_WIDTH - 55, b.x + pushX * bWeight));
          a.y = Math.max(minDepthY, Math.min(maxDepthY, a.y - pushY * aWeight));
          b.y = Math.max(minDepthY, Math.min(maxDepthY, b.y + pushY * bWeight));
        }
      }
    }
  }

  // Authentic Stick War: Legacy Castle Archers calculation:
  // Units inside base (garrisoned) grant Castle Archers by population tier:
  // 1-9 = +1, 10-19 = +2, 20-29 = +3, 30-39 = +4, 40-50 = +5 (max +5 from garrison)
  // Plus permanent Castle Archidon upgrades on the statue.
  getCastleArcherInfo(statue) {
    if (!statue || statue.hp <= 0) return { total: 0, garrisonBonus: 0, garrisonedPop: 0, baseUpgrade: 0 };
    const garrisonedUnits = this.units.filter(u => !u.dead && u.team === statue.team && u.garrisoned);
    const garrisonedPop = garrisonedUnits.reduce((sum, u) => sum + Math.max(1, u.pop || 1), 0);
    const garrisonBonus = garrisonedPop > 0 ? Math.min(5, Math.floor(garrisonedPop / 10) + 1) : 0;
    const baseUpgrade = statue.upgradeLevel || 0;
    return {
      total: garrisonBonus + baseUpgrade,
      garrisonBonus,
      garrisonedPop,
      baseUpgrade
    };
  }

  updateCastleArchers(statue, dt) {
    if (!statue || statue.hp <= 0) return;
    const info = this.getCastleArcherInfo(statue);
    if (info.total <= 0) return;

    statue.castleFireTimer -= dt;
    if (statue.castleFireTimer > 0) return;

    const enemies = this.units.filter(u => !u.dead && !u.garrisoned && u.team !== statue.team && Math.abs(u.x - statue.x) < 620);
    if (enemies.length === 0) return;

    // Fire 1 arrow per active Castle Archer standing behind the statue (unkillable & untargetable)
    const dir = statue.team === 'player' ? 1 : -1;
    const shots = Math.min(info.total, 8);
    statue.castleShootAnim = 0.36;
    const castleTrailColor = statue.team === 'player' ? '#40e0ff' : '#ff5252';
    for (let i = 0; i < shots; i++) {
      const target = enemies[Math.floor(Math.random() * enemies.length)];
      const row = Math.floor(i / 4);
      const col = i % 4;
      const startX = statue.x - dir * (58 + col * 18);
      const startY = statue.y - (54 + row * 28);
      const dx = target.x - startX;
      const flight = Math.max(0.24, Math.abs(dx) / 600);
      const vx = dx / flight;
      const targetY = target.y - target.height * 0.65;
      const vy = (targetY - startY - 0.5 * 540 * flight * flight) / flight + (Math.random() - 0.5) * 20;

      this.projectiles.push(new Projectile({
        x: startX, y: startY, vx, vy,
        damage: 16 + statue.upgradeLevel * 5,
        team: statue.team,
        type: 'arrow',
        ownerId: 0,
        groundY: target.y,
        isCastleArrow: true,
        trailColor: castleTrailColor
      }));
    }
    SFX.bow();
    // Authentic Castle Archer volley rhythm (~1.45s between volleys)
    statue.castleFireTimer = 1.45;
  }

  finishMatch(victory) {
    this.ended = true;
    this.running = false;
    let rewardGems = 0;
    let rewardPoints = 0;

    if (this.mode === 'lan' && this.lanRole === 'host') {
      LAN.send({ type: 'match_end', winner: victory ? 'host' : 'guest', time: Math.floor(this.stats.time) });
    }

    if (victory) {
      SFX.victory();
      SaveSystem.data.wins++;
      if (this.mode === 'campaign' && this.levelConfig) {
        const firstClear = !SaveSystem.data.completedLevels.includes(this.levelConfig.id);
        rewardGems = firstClear ? this.levelConfig.rewardGems : Math.round(this.levelConfig.rewardGems * 0.45);
        rewardPoints = firstClear ? this.levelConfig.rewardPoints : 0;
        if (firstClear) SaveSystem.data.completedLevels.push(this.levelConfig.id);
        if (this.levelConfig.id >= SaveSystem.data.unlockedLevel && this.levelConfig.id < CAMPAIGN_LEVELS.length) {
          SaveSystem.data.unlockedLevel = this.levelConfig.id + 1;
        }
      } else if (this.mode === 'tournament') {
        const r = this.levelConfig.round || 1;
        rewardGems = this.levelConfig.rewardGems || 100;
        if (r < TOURNAMENT_ROUNDS.length) {
          SaveSystem.data.tournamentRound = r + 1;
          rewardPoints = 1;
        } else {
          SaveSystem.data.tournamentCrowns = (SaveSystem.data.tournamentCrowns || 0) + 1;
          SaveSystem.data.tournamentRound = 1;
          rewardPoints = 3;
        }
      } else if (this.mode === 'lan') {
        rewardGems = 100;
      }
      SaveSystem.data.gems += rewardGems;
      SaveSystem.data.upgradePoints += rewardPoints;
      SaveSystem.save();
    } else {
      SFX.defeat();
      if (this.mode === 'tournament') {
        SaveSystem.data.tournamentRound = 1;
        SaveSystem.save();
      } else if (this.mode === 'endless') {
        rewardGems = this.ai.endlessNight * 25;
        SaveSystem.data.gems += rewardGems;
        SaveSystem.save();
      }
    }

    this.ui.showResult({
      victory,
      mode: this.mode,
      kills: this.stats.kills,
      time: Math.floor(this.stats.time),
      rewardGems,
      rewardPoints,
      endlessNight: this.ai ? this.ai.endlessNight : 0
    });
  }
}
