// Authentic & Fair Adaptive RTS AI (Respects Real Gold Economy, Training Queue, and Territory Rosters)
class EnemyAI {
  constructor(game, config) {
    this.game = game;
    this.config = config || {};
    this.decisionTimer = 1.2;
    this.phase = 'opening'; // 'opening' | 'mid' | 'late'
    this.phaseLabel = 'AI: Pembukaan (Ekonomi)';
    this.aggression = 1.0;
    this.waveCount = 0;
    this.waveCooldown = 18;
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

    // 1. Evolve AI Game Phase over match time (fair pacing: no early Giant rushes!)
    const elapsed = this.game.stats.time;
    if (elapsed < 45) {
      this.phase = 'opening';
      this.phaseLabel = 'AI: Pembukaan (Ekonomi)';
    } else if (elapsed < 110) {
      this.phase = 'mid';
      this.phaseLabel = 'AI: Mid-Game (Formasi)';
    } else {
      this.phase = 'late';
      this.phaseLabel = 'AI: Late-Game (Serbuan)';
    }

    this.decisionTimer -= dt;
    if (this.decisionTimer <= 0) {
      const dda = this.computeDDA();
      this.decisionTimer = Math.max(0.7, 1.45 - (elapsed / 280) - dda * 0.2);

      this.decideBuildOrder(dda);
      this.decideTactics(dda);
    }
  }

  computeDDA() {
    const g = this.game;
    const pPower = this.estimateArmyPower('player');
    const ePower = this.estimateArmyPower('enemy');
    const statueLead = (g.playerStatue.hp / g.playerStatue.maxHp) - (g.enemyStatue.hp / g.enemyStatue.maxHp);
    const powerLead = (pPower - ePower) / Math.max(200, pPower + ePower);
    const score = Math.max(-0.25, Math.min(0.65, statueLead * 0.5 + powerLead * 0.6));
    this.aggression = 1 + Math.max(0, score) * 0.35;
    return score;
  }

  estimateArmyPower(team) {
    const weights = { miner: 10, minion: 30, swordwrath: 55, archidon: 85, spearton: 165, magikill: 260, giant: 340 };
    return this.game.units
      .filter(u => !u.dead && u.team === team)
      .reduce((sum, u) => sum + (weights[u.type] || 40) * (0.4 + 0.6 * (u.hp / u.maxHp)), 0);
  }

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
    const enemyPop = g.getTeamPop('enemy');
    if (enemyPop >= MAX_POP - 1) return;
    if (g.enemyTrainQueue.length >= 4) return; // Don't over-queue blindly

    const allowed = this.config.allowedEnemyUnits || ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'];
    const combatPool = allowed.filter(u => u !== 'miner');
    if (combatPool.length === 0) return;

    const queuedMiners = g.enemyTrainQueue.filter(q => q.type === 'miner').length;
    const miners = enemyUnits.filter(u => u.type === 'miner').length + queuedMiners;

    // Expensive-only territories (Magikill / Giant) need a stronger Miner economy first (up to 6-8 miners)
    const isHighCostNation = combatPool.every(t => UNIT_DEFS[t].cost >= 1000);
    const desiredMiners = isHighCostNation
      ? (this.phase === 'opening' ? 6 : 8)
      : (this.phase === 'opening' ? 4 : (this.phase === 'mid' ? 6 : 7));

    // Priority 1: Build real Miner economy (just like a real player!)
    const baseThreat = g.units.some(u => !u.dead && u.team === 'player' && u.x > g.enemyStatue.x - 440);
    if (!baseThreat && miners < desiredMiners && g.enemyGold >= UNIT_DEFS.miner.cost && allowed.includes('miner')) {
      g.queueTeamUnit('enemy', 'miner');
      return;
    }

    // Fair Gold Range Filter: on mixed-unit stages (Ice Hills / Desert), never save/rush Giant or Magikill in early opening phase!
    let eligiblePool = combatPool;
    if (combatPool.length > 2) {
      if (this.phase === 'opening') {
        const earlyUnits = combatPool.filter(t => UNIT_DEFS[t].cost <= 500);
        if (earlyUnits.length > 0) eligiblePool = earlyUnits;
      } else if (this.phase === 'mid') {
        const midUnits = combatPool.filter(t => UNIT_DEFS[t].cost <= 1200);
        if (midUnits.length > 0) eligiblePool = midUnits;
      }
    }

    // Score eligible units using territory composition + counter-building
    const pComp = this.analyzePlayerComposition();
    const scores = {};
    for (const type of eligiblePool) scores[type] = 15;

    if (this.phase === 'opening') {
      if (scores.swordwrath !== undefined) scores.swordwrath += 26;
      if (scores.archidon !== undefined) scores.archidon += 20;
    } else if (this.phase === 'mid') {
      if (scores.spearton !== undefined) scores.spearton += 22;
      if (scores.archidon !== undefined) scores.archidon += 22;
      if (scores.swordwrath !== undefined) scores.swordwrath += 14;
      if (scores.magikill !== undefined) scores.magikill += 16;
    } else {
      if (scores.giant !== undefined) scores.giant += 28;
      if (scores.magikill !== undefined) scores.magikill += 28;
      if (scores.spearton !== undefined) scores.spearton += 24;
      if (scores.archidon !== undefined) scores.archidon += 18;
    }

    // Counter-building against player's current army (only within this territory's allowed units)
    if (pComp.swordwrath >= 3) {
      if (scores.archidon !== undefined) scores.archidon += 22;
      if (scores.spearton !== undefined) scores.spearton += 18;
      if (scores.magikill !== undefined) scores.magikill += 20;
    }
    if (pComp.archidon >= 3) {
      if (scores.spearton !== undefined) scores.spearton += 28;
      if (scores.swordwrath !== undefined) scores.swordwrath += 18;
    }
    if (pComp.spearton >= 2) {
      if (scores.magikill !== undefined) scores.magikill += 30;
      if (scores.giant !== undefined) scores.giant += 24;
    }
    if (pComp.giant >= 1 || pComp.magikill >= 1) {
      if (scores.archidon !== undefined) scores.archidon += 22;
      if (scores.giant !== undefined) scores.giant += 18;
    }

    // Territory signature preference
    if (this.config.preferredUnit && scores[this.config.preferredUnit] !== undefined) {
      scores[this.config.preferredUnit] += 18;
    }

    // Pick highest utility unit from affordable or next-save target
    let chosen = eligiblePool[0];
    let bestScore = -1;
    for (const type of eligiblePool) {
      const s = scores[type] + Math.random() * 12;
      if (s > bestScore) {
        bestScore = s;
        chosen = type;
      }
    }

    const def = UNIT_DEFS[chosen];
    // Queue unit through the SAME training queue & gold cost as the player!
    if (g.enemyGold >= def.cost && enemyPop + def.pop <= MAX_POP) {
      g.queueTeamUnit('enemy', chosen);
    } else if (baseThreat) {
      // Emergency defense: train cheapest affordable combat unit in this territory's pool
      const cheapest = [...eligiblePool]
        .sort((a, b) => UNIT_DEFS[a].cost - UNIT_DEFS[b].cost)
        .find(t => g.enemyGold >= UNIT_DEFS[t].cost && enemyPop + UNIT_DEFS[t].pop <= MAX_POP);
      if (cheapest) {
        g.queueTeamUnit('enemy', cheapest);
      }
    }
  }

  decideTactics(dda) {
    const g = this.game;
    const enemyCombat = g.units.filter(u => !u.dead && u.team === 'enemy' && u.type !== 'miner');
    const enemyPower = this.estimateArmyPower('enemy');
    const playerPower = this.estimateArmyPower('player');
    const ratio = enemyPower / Math.max(120, playerPower);
    const playerNearEnemyBase = g.units.some(u => !u.dead && u.team === 'player' && u.x > g.enemyStatue.x - 540);

    // Classic Stick War: Emergency Last-Stand Reinforcement at 35% Enemy Statue HP (using territory's authentic units)
    if (!g.enemyStatue.reinforcementTriggered && g.enemyStatue.hp < g.enemyStatue.maxHp * 0.35) {
      g.enemyStatue.reinforcementTriggered = true;
      g.notify('⚠️ Musuh memanggil Pasukan Bantuan Terakhir!', '#ff7043');
      SFX.reinforcements();
      const allowed = (this.config.allowedEnemyUnits || ['swordwrath', 'archidon', 'spearton']).filter(u => u !== 'miner');
      const count = allowed.every(t => UNIT_DEFS[t].cost >= 1200) ? 2 : 4;
      for (let i = 0; i < count; i++) {
        g.spawnEnemyUnit(allowed[i % allowed.length], true);
      }
      g.enemyStance = 'attack';
      return;
    }

    // Immediate Base Defense
    if (playerNearEnemyBase) {
      if (enemyCombat.length <= 1 && g.units.some(u => !u.dead && u.team === 'enemy' && u.type === 'archidon')) {
        g.enemyStance = 'garrison';
      } else {
        g.enemyStance = 'attack';
      }
      return;
    }

    // Tactical Retreat & Regroup if losing a midfield clash
    if (g.enemyStance === 'attack' && ratio < 0.65 && enemyCombat.length < 6 && this.retreatCooldown <= 0) {
      g.enemyStance = 'defend';
      this.retreatCooldown = 10;
      return;
    }

    // Coordinated Push when army advantage is strong OR wave timer ready
    const allowedCombat = (this.config.allowedEnemyUnits || ['swordwrath']).filter(u => u !== 'miner');
    const isHeavyOnly = allowedCombat.every(t => UNIT_DEFS[t].cost >= 1000);
    const minSquad = isHeavyOnly ? 1 : (this.phase === 'opening' ? 3 : (this.phase === 'mid' ? 5 : 6));
    if (enemyCombat.length >= minSquad && (ratio >= 1.0 || this.waveCooldown <= 0 || enemyCombat.length >= 12)) {
      this.waveCount++;
      this.waveCooldown = Math.max(14, 24 - this.waveCount * 1.2 - Math.max(0, dda) * 3);
      g.enemyStance = 'attack';
    } else if (enemyCombat.length === 0) {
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
