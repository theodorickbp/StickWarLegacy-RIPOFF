// Advanced Adaptive RTS AI (Layered Architecture: Macro Phase + Opponent Modeling + Tactical Micro + DDA)
class EnemyAI {
  constructor(game, config) {
    this.game = game;
    this.config = config || {};
    this.decisionTimer = 1.1;
    this.phase = 'opening'; // 'opening' | 'mid' | 'late'
    this.phaseLabel = 'Fase 1: Ekonomi';
    this.aggression = 1.0;
    this.waveCount = 0;
    this.waveCooldown = 14;
    this.retreatCooldown = 0;

    // Endless Deads (Day-Z) state
    this.endlessNight = 1;
    this.endlessSpawnTimer = 2.0;
    this.endlessRemaining = 6;
    this.endlessNightDelay = 0;
  }

  update(dt) {
    if (this.game.mode === 'lan') return; // Controlled by Player 2 over LAN
    if (this.game.mode === 'endless') {
      this.updateEndless(dt);
      return;
    }

    if (this.retreatCooldown > 0) this.retreatCooldown -= dt;
    this.waveCooldown -= dt;

    // 1. Evolve AI Game Phase & Adaptive Difficulty over match time
    const elapsed = this.game.stats.time;
    if (elapsed < 45) {
      this.phase = 'opening';
      this.phaseLabel = 'AI: Pembukaan (Ekonomi)';
    } else if (elapsed < 115) {
      this.phase = 'mid';
      this.phaseLabel = 'AI: Mid-Game (Counter)';
    } else {
      this.phase = 'late';
      this.phaseLabel = 'AI: Late-Game (Elite Push)';
    }

    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      // Dynamic Difficulty Adjustment (DDA): faster decisions as match progresses or if player dominates
      const dda = this.computeDDA();
      this.decisionTimer = Math.max(0.55, 1.35 - (elapsed / 260) - dda * 0.25);

      this.decideBuildOrder(dda);
      this.decideTactics(dda);
    }
  }

  // Dynamic Difficulty Adjustment: measures player advantage to keep AI evolving & competitive
  computeDDA() {
    const g = this.game;
    const pPower = this.estimateArmyPower('player');
    const ePower = this.estimateArmyPower('enemy');
    const statueLead = (g.playerStatue.hp / g.playerStatue.maxHp) - (g.enemyStatue.hp / g.enemyStatue.maxHp);
    const powerLead = (pPower - ePower) / Math.max(200, pPower + ePower);
    const score = Math.max(-0.3, Math.min(0.8, statueLead * 0.6 + powerLead * 0.7));
    this.aggression = 1 + Math.max(0, score) * 0.45;
    return score;
  }

  estimateArmyPower(team) {
    const weights = { miner: 10, minion: 30, swordwrath: 55, archidon: 85, spearton: 165, magikill: 260, giant: 340 };
    return this.game.units
      .filter(u => !u.dead && u.team === team)
      .reduce((sum, u) => sum + (weights[u.type] || 40) * (0.4 + 0.6 * (u.hp / u.maxHp)), 0);
  }

  // Opponent Modeling: inspects player's army to choose counter units
  analyzePlayerComposition() {
    const pUnits = this.game.units.filter(u => !u.dead && u.team === 'player');
    const counts = { miner: 0, swordwrath: 0, archidon: 0, spearton: 0, magikill: 0, giant: 0 };
    for (const u of pUnits) {
      if (counts[u.type] !== undefined) counts[u.type]++;
    }
    return counts;
  }

  decideBuildOrder(dda) {
    const g = this.game;
    const enemyUnits = g.units.filter(u => !u.dead && u.team === 'enemy');
    const enemyPop = enemyUnits.reduce((sum, u) => sum + u.pop, 0);
    if (enemyPop >= MAX_POP - 1) return;

    const allowed = this.config.allowedEnemyUnits || ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'];
    const miners = enemyUnits.filter(u => u.type === 'miner').length;
    const desiredMiners = this.phase === 'opening' ? 4 : (this.phase === 'mid' ? 6 : 7);

    // Priority 1: Strong economy (unless base is actively under attack right now)
    const baseThreat = g.units.some(u => !u.dead && u.team === 'player' && u.x > g.enemyStatue.x - 450);
    if (!baseThreat && miners < desiredMiners && g.enemyGold >= UNIT_DEFS.miner.cost && allowed.includes('miner')) {
      g.spawnEnemyUnit('miner');
      return;
    }

    const combatPool = allowed.filter(u => u !== 'miner');
    if (combatPool.length === 0) return;

    const pComp = this.analyzePlayerComposition();
    const scores = {};
    for (const type of combatPool) scores[type] = 10;

    // Phase-based strategic build order
    if (this.phase === 'opening') {
      if (scores.swordwrath !== undefined) scores.swordwrath += 26;
      if (scores.archidon !== undefined) scores.archidon += 14;
    } else if (this.phase === 'mid') {
      if (scores.spearton !== undefined) scores.spearton += 20;
      if (scores.archidon !== undefined) scores.archidon += 22;
      if (scores.swordwrath !== undefined) scores.swordwrath += 12;
    } else {
      // Late-game deathball tech-up
      if (scores.giant !== undefined) scores.giant += 34;
      if (scores.magikill !== undefined) scores.magikill += 32;
      if (scores.spearton !== undefined) scores.spearton += 24;
    }

    // Counter-building against player's current army!
    if (pComp.swordwrath >= 3) {
      if (scores.archidon !== undefined) scores.archidon += 25;
      if (scores.spearton !== undefined) scores.spearton += 18;
      if (scores.magikill !== undefined) scores.magikill += 22;
    }
    if (pComp.archidon >= 3) {
      if (scores.spearton !== undefined) scores.spearton += 30; // Shield blocks arrows
      if (scores.swordwrath !== undefined) scores.swordwrath += 18; // Fast gap closer
    }
    if (pComp.spearton >= 2) {
      if (scores.magikill !== undefined) scores.magikill += 34; // Magic ignores shields
      if (scores.giant !== undefined) scores.giant += 26; // Knockback breaks phalanx
    }
    if (pComp.giant >= 1 || pComp.magikill >= 1) {
      if (scores.archidon !== undefined) scores.archidon += 24;
      if (scores.giant !== undefined) scores.giant += 22;
    }

    // Nation signature preference
    if (this.config.preferredUnit && scores[this.config.preferredUnit] !== undefined) {
      scores[this.config.preferredUnit] += 14;
    }

    // Pick highest utility unit (with slight organic randomness)
    let chosen = combatPool[0];
    let bestScore = -1;
    for (const type of combatPool) {
      const s = scores[type] + Math.random() * 12;
      if (s > bestScore) {
        bestScore = s;
        chosen = type;
      }
    }

    const def = UNIT_DEFS[chosen];
    // Late-game AI adapts unit strength subtly as match drags on
    const lateScale = this.phase === 'late' ? (1.08 + Math.max(0, dda) * 0.14) : (this.phase === 'mid' ? 1.03 : 1.0);

    if (g.enemyGold >= def.cost && enemyPop + def.pop <= MAX_POP) {
      g.spawnEnemyUnit(chosen, false, { statScale: lateScale });
    } else if (baseThreat && g.enemyGold >= UNIT_DEFS.swordwrath.cost && combatPool.includes('swordwrath')) {
      // Emergency cheap defender when base is attacked
      g.spawnEnemyUnit('swordwrath', false, { statScale: lateScale });
    }
  }

  decideTactics(dda) {
    const g = this.game;
    const enemyCombat = g.units.filter(u => !u.dead && u.team === 'enemy' && u.type !== 'miner');
    const enemyPower = this.estimateArmyPower('enemy');
    const playerPower = this.estimateArmyPower('player');
    const ratio = enemyPower / Math.max(120, playerPower);
    const playerNearEnemyBase = g.units.some(u => !u.dead && u.team === 'player' && u.x > g.enemyStatue.x - 540);

    // Classic Stick War: Emergency Last-Stand Reinforcement at 45% Statue HP
    if (!g.enemyStatue.reinforcementTriggered && g.enemyStatue.hp < g.enemyStatue.maxHp * 0.45) {
      g.enemyStatue.reinforcementTriggered = true;
      g.notify('⚠️ Musuh memanggil Pasukan Bantuan Terakhir!', '#ff7043');
      const allowed = (this.config.allowedEnemyUnits || ['swordwrath', 'archidon', 'spearton']).filter(u => u !== 'miner');
      for (let i = 0; i < 5; i++) {
        g.spawnEnemyUnit(allowed[i % allowed.length], true, { statScale: 1.12 });
      }
      g.enemyStance = 'attack';
      return;
    }

    // Immediate Base Defense
    if (playerNearEnemyBase) {
      // If critically outnumbered near statue, garrison to fire Castle Archidons, else counter-attack!
      if (enemyCombat.length <= 2 && g.units.some(u => !u.dead && u.team === 'enemy' && u.type === 'archidon')) {
        g.enemyStance = 'garrison';
      } else {
        g.enemyStance = 'attack';
      }
      return;
    }

    // Tactical Retreat & Regroup if losing a midfield clash
    if (g.enemyStance === 'attack' && ratio < 0.65 && enemyCombat.length < 7 && this.retreatCooldown <= 0) {
      g.enemyStance = 'defend';
      this.retreatCooldown = 10;
      return;
    }

    // Coordinated Push when army advantage is strong OR wave timer ready
    const minSquad = this.phase === 'opening' ? 3 : (this.phase === 'mid' ? 5 : 6);
    if (enemyCombat.length >= minSquad && (ratio >= 1.02 || this.waveCooldown <= 0 || enemyCombat.length >= 12)) {
      this.waveCount++;
      this.waveCooldown = Math.max(12, 24 - this.waveCount * 1.4 - Math.max(0, dda) * 4);
      g.enemyStance = 'attack';
    } else if (enemyCombat.length <= 2) {
      g.enemyStance = 'defend';
    }
  }

  updateEndless(dt) {
    if (this.endlessNightDelay > 0) {
      this.endlessNightDelay -= dt;
      if (this.endlessNightDelay <= 0) {
        this.endlessNight++;
        this.endlessRemaining = 5 + this.endlessNight * 3;
        this.game.notify(`Malam ke-${this.endlessNight} — Pasukan Dead bangkit!`, '#ef5350');
        SFX.horn('attack');
      }
      return;
    }

    this.endlessSpawnTimer -= dt;
    if (this.endlessRemaining > 0 && this.endlessSpawnTimer <= 0) {
      this.endlessRemaining--;
      this.endlessSpawnTimer = Math.max(0.65, 2.3 - this.endlessNight * 0.13);

      let type = 'dead';
      const roll = Math.random();
      if (this.endlessNight >= 3 && roll < 0.15) type = 'giant_dead';
      else if (this.endlessNight >= 2 && roll < 0.38) type = 'toxic_dead';

      const scale = 1 + (this.endlessNight - 1) * 0.15;
      const u = new Unit(type, 'enemy', this.game.enemyStatue.x - 30, {}, { statScale: scale });
      this.game.units.push(u);
    }

    const aliveDeads = this.game.units.filter(u => !u.dead && u.team === 'enemy').length;
    if (this.endlessRemaining === 0 && aliveDeads === 0) {
      if (this.endlessNight > SaveSystem.data.bestEndlessNight) {
        SaveSystem.data.bestEndlessNight = this.endlessNight;
        SaveSystem.save();
      }
      this.game.playerGold += 160 + this.endlessNight * 45;
      this.game.notify(`Malam ke-${this.endlessNight} Bertahan! Bonus Emas +${160 + this.endlessNight * 45}`, '#ffd54f');
      this.endlessNightDelay = 7.0;
    }
  }
}
