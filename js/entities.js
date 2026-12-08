let NEXT_ENTITY_ID = 1;

class GoldMine {
  constructor(x, team) {
    this.id = NEXT_ENTITY_ID++;
    this.x = x;
    this.y = GROUND_Y;
    this.team = team;
    this.gold = 99999;
    this.pulse = 0;
  }
}

class Statue {
  constructor(team, x, maxHp, upgradeLevel = 0) {
    this.team = team;
    this.x = x;
    this.y = GROUND_Y;
    this.maxHp = maxHp;
    this.hp = maxHp;
    this.upgradeLevel = upgradeLevel;
    this.hitFlash = 0;
    this.castleFireTimer = 0;
    this.reinforcementTriggered = false;
  }

  takeDamage(amount, game) {
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.16;
    game.spawnFloatingText(this.x, this.y - 125, `-${Math.round(amount)}`, '#ff5252');
    game.spawnParticles(this.x + (Math.random() - 0.5) * 40, this.y - 50 - Math.random() * 50, '#d7ccc8', 6);
  }
}

class Projectile {
  constructor({ x, y, vx, vy, damage, team, type, ownerId, splash = 0, stun = 0, isHeadshotEligible = true }) {
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.team = team;
    this.type = type; // 'arrow', 'spear', 'magic', 'toxic'
    this.ownerId = ownerId;
    this.splash = splash;
    this.stun = stun;
    this.isHeadshotEligible = isHeadshotEligible;
    this.dead = false;
    this.stuck = false;
    this.stuckTimer = 0;
    this.angle = Math.atan2(vy, vx);
  }

  update(dt, game) {
    if (this.stuck) {
      this.stuckTimer -= dt;
      if (this.stuckTimer <= 0) this.dead = true;
      return;
    }

    const gravity = this.type === 'magic' ? 120 : 540;
    this.vy += gravity * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.angle = Math.atan2(this.vy, this.vx);

    if (this.y >= GROUND_Y) {
      this.y = GROUND_Y;
      if (this.type === 'magic') {
        this.explode(game);
        this.dead = true;
      } else if (this.type === 'toxic') {
        game.spawnParticles(this.x, this.y, '#76ff03', 8);
        this.dead = true;
      } else {
        this.stuck = true;
        this.stuckTimer = 2.5;
      }
      return;
    }

    if (this.x < 0 || this.x > WORLD_WIDTH) {
      this.dead = true;
      return;
    }

    // Check enemy units
    const enemies = game.units.filter(u => !u.dead && !u.garrisoned && u.team !== this.team);
    for (const target of enemies) {
      const halfW = target.type === 'giant' || target.type === 'giant_dead' ? 26 : 14;
      const topY = target.y - target.height;
      if (Math.abs(this.x - target.x) <= halfW && this.y >= topY && this.y <= target.y) {
        if (this.type === 'magic') {
          this.explode(game);
          this.dead = true;
          return;
        }
        let dmg = this.damage;
        let isHeadshot = false;
        if (this.isHeadshotEligible && this.y <= topY + target.height * 0.28) {
          dmg *= 1.5;
          isHeadshot = true;
        }
        target.takeDamage(dmg, game, { ranged: true, headshot: isHeadshot, attackerDir: Math.sign(this.vx) });
        if (this.type === 'toxic') {
          target.poisonTimer = 4.0;
          game.spawnParticles(this.x, this.y, '#76ff03', 8);
        }
        this.dead = true;
        return;
      }
    }

    // Check enemy statue
    const statue = this.team === 'player' ? game.enemyStatue : game.playerStatue;
    if (statue && statue.hp > 0 && Math.abs(this.x - statue.x) <= 52 && this.y >= statue.y - 165) {
      if (this.type === 'magic') {
        this.explode(game);
      } else {
        statue.takeDamage(this.damage * 0.75, game);
        SFX.hit();
      }
      this.dead = true;
    }
  }

  explode(game) {
    SFX.magic();
    game.shockwaves.push({ x: this.x, y: Math.min(this.y, GROUND_Y - 10), radius: 10, maxRadius: this.splash || 95, color: '#ab47bc', alpha: 0.9 });
    game.spawnParticles(this.x, this.y, '#ce93d8', 16);
    const enemies = game.units.filter(u => !u.dead && !u.garrisoned && u.team !== this.team);
    for (const target of enemies) {
      const dist = Math.abs(target.x - this.x);
      if (dist <= (this.splash || 95)) {
        const falloff = 1 - (dist / ((this.splash || 95) * 1.4));
        target.takeDamage(this.damage * Math.max(0.45, falloff), game, { magic: true });
        target.stunTimer = Math.max(target.stunTimer, this.stun || 1.2);
        target.vx += Math.sign(target.x - this.x || (this.team === 'player' ? 1 : -1)) * 110;
      }
    }
    const statue = this.team === 'player' ? game.enemyStatue : game.playerStatue;
    if (statue && statue.hp > 0 && Math.abs(statue.x - this.x) <= (this.splash || 95) + 45) {
      statue.takeDamage(this.damage * 0.85, game);
    }
  }
}

class Unit {
  constructor(type, team, x, upgrades = {}, options = {}) {
    const def = UNIT_DEFS[type];
    this.id = NEXT_ENTITY_ID++;
    this.type = type;
    this.team = team;
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.dir = team === 'player' ? 1 : -1;
    this.dead = false;
    this.garrisoned = false;
    this.isGolden = !!options.isGolden;
    this.ownerMagikillId = options.ownerMagikillId || null;

    let hpMult = 1;
    let dmgMult = 1;
    let rangeMult = 1;
    let speedMult = 1;
    let atkSpeedMult = 1;

    this.shieldUpgrade = upgrades.spear_shield || 0;
    this.staffUpgrade = upgrades.magikill_staff || 0;
    this.maxMinions = UNIT_DEFS.magikill.maxMinions + (upgrades.magikill_hat || 0);

    if (type === 'miner') {
      this.upgradeLevel = Math.max(upgrades.miner_pickaxe || 0, upgrades.miner_bag || 0);
      speedMult += (upgrades.miner_bag || 0) * 0.12;
    } else if (type === 'swordwrath') {
      this.upgradeLevel = Math.max(upgrades.sword_helmet || 0, upgrades.sword_blade || 0);
      hpMult += (upgrades.sword_helmet || 0) * 0.20;
      dmgMult += (upgrades.sword_blade || 0) * 0.20;
      atkSpeedMult += (upgrades.sword_blade || 0) * 0.10;
    } else if (type === 'archidon') {
      this.upgradeLevel = upgrades.archidon_bow || 0;
      dmgMult += this.upgradeLevel * 0.20;
      rangeMult += this.upgradeLevel * 0.12;
    } else if (type === 'spearton') {
      this.upgradeLevel = Math.max(upgrades.spear_helmet || 0, upgrades.spear_weapon || 0);
      hpMult += (upgrades.spear_helmet || 0) * 0.22;
      dmgMult += (upgrades.spear_weapon || 0) * 0.20;
    } else if (type === 'magikill') {
      this.upgradeLevel = Math.max(upgrades.magikill_hat || 0, upgrades.magikill_staff || 0);
      dmgMult += (upgrades.magikill_staff || 0) * 0.25;
    } else if (type === 'giant') {
      this.upgradeLevel = upgrades.giant_growth || 0;
      hpMult += this.upgradeLevel * 0.30;
      dmgMult += this.upgradeLevel * 0.20;
    } else if (type === 'minion') {
      this.upgradeLevel = upgrades.magikill_hat || 0;
      hpMult += this.upgradeLevel * 0.25;
    } else {
      this.upgradeLevel = 0;
    }

    if (this.isGolden) {
      hpMult *= 1.65;
      dmgMult *= 1.45;
    }

    if (options.statScale) {
      hpMult *= options.statScale;
      dmgMult *= (1 + (options.statScale - 1) * 0.65);
    }

    this.maxHp = Math.round(def.hp * hpMult);
    this.hp = this.maxHp;
    this.damage = Math.round(def.damage * dmgMult);
    this.range = Math.round(def.range * rangeMult);
    this.attackSpeed = def.attackSpeed / atkSpeedMult;
    this.speed = def.speed * speedMult;
    this.height = def.height;
    this.pop = def.pop;

    // Miner specific
    this.goldCap = def.goldCap ? (def.goldCap + (upgrades.miner_bag || 0) * 20) : 0;
    this.mineRate = def.mineRate ? def.mineRate * (1 + (upgrades.miner_pickaxe || 0) * 0.25) : 0;
    this.carryingGold = 0;
    this.mineProgress = 0;
    this.assignedMine = null;

    // Combat & Animation states
    this.attackCooldown = 0;
    this.attackAnim = 0;
    this.walkCycle = Math.random() * Math.PI * 2;
    this.hitFlash = 0;
    this.stunTimer = 0;
    this.poisonTimer = 0;
    this.blocking = false;
    this.specialCooldown = 0;
    this.summonTimer = type === 'magikill' ? 3.0 : 0;
    this.spearLost = false;
    this.state = 'idle'; // idle, move, attack, mine, return, retreat, defend
  }

  isRanged() {
    return this.type === 'archidon' || this.type === 'magikill' || this.type === 'toxic_dead';
  }

  takeDamage(amount, game, info = {}) {
    if (this.dead) return;
    let finalDmg = amount;

    if (this.type === 'spearton') {
      const blockBonus = this.blocking ? (0.72 + this.shieldUpgrade * 0.05) : (UNIT_DEFS.spearton.blockChance + this.shieldUpgrade * 0.10);
      if (info.ranged && !info.magic) {
        finalDmg *= (1 - Math.min(0.88, blockBonus));
      } else if (this.blocking) {
        finalDmg *= Math.max(0.28, 0.45 - this.shieldUpgrade * 0.05);
      } else if (this.shieldUpgrade > 0) {
        finalDmg *= (1 - this.shieldUpgrade * 0.05);
      }
    }

    this.hp -= finalDmg;
    this.hitFlash = 0.14;

    if (info.headshot) {
      game.spawnFloatingText(this.x, this.y - this.height - 14, `HEADSHOT! -${Math.round(finalDmg)}`, '#ffd54f');
    } else if (finalDmg >= 1) {
      game.spawnFloatingText(this.x, this.y - this.height - 4, `-${Math.round(finalDmg)}`, this.team === 'player' ? '#ff8a80' : '#ffffff');
    }

    game.spawnParticles(this.x, this.y - this.height * 0.6, this.team === 'player' ? '#ef5350' : '#c62828', 4);

    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      game.spawnParticles(this.x, this.y - this.height * 0.5, '#b71c1c', 12);
      if (game.controlledUnit === this) {
        game.controlledUnit = null;
      }
      if (this.team === 'enemy') {
        game.stats.kills++;
        if (game.mode === 'endless') {
          game.playerGold += (this.type === 'giant_dead' ? 95 : 22);
        }
      }
    }
  }

  getEffectiveSpeed(game) {
    let s = this.speed;
    if (this.team === 'player') {
      if (this.type === 'miner' && game.activeBuffs.miner_hustle > 0) s *= 1.65;
      if (this.type === 'swordwrath' && game.activeBuffs.swordwrath_rage > 0) s *= 1.55;
      if (game.controlledUnit === this) s *= 1.25;
    }
    return s;
  }

  getEffectiveAttackSpeed(game) {
    let cd = this.attackSpeed;
    if (this.team === 'player') {
      if (this.type === 'swordwrath' && game.activeBuffs.swordwrath_rage > 0) cd /= 1.55;
      if (game.controlledUnit === this) cd *= 0.78;
    }
    return cd;
  }

  update(dt, game) {
    if (this.dead) return;

    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackAnim > 0) this.attackAnim -= dt;
    if (this.specialCooldown > 0) this.specialCooldown -= dt;

    if (this.poisonTimer > 0) {
      this.poisonTimer -= dt;
      this.hp -= 5 * dt;
      if (this.hp <= 0) {
        this.takeDamage(1, game);
        return;
      }
    }

    // Knockback physics
    if (Math.abs(this.vx) > 2) {
      this.x += this.vx * dt;
      this.vx *= Math.pow(0.04, dt);
      this.x = Math.max(40, Math.min(WORLD_WIDTH - 40, this.x));
    }

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.state = 'stunned';
      return;
    }

    // If user directly controls this unit
    if (game.controlledUnit === this) {
      this.garrisoned = false;
      this.updateControlled(dt, game);
      return;
    }

    this.blocking = false;
    const stance = this.team === 'player' ? game.playerStance : game.enemyStance;

    // Handle garrison stance
    if (stance === 'garrison') {
      const statue = this.team === 'player' ? game.playerStatue : game.enemyStatue;
      const safeX = this.team === 'player' ? statue.x - 10 : statue.x + 10;
      if (Math.abs(this.x - safeX) > 22) {
        this.garrisoned = false;
        this.moveTowards(safeX, dt, game);
        this.state = 'retreat';
      } else {
        this.garrisoned = true;
        this.state = 'garrison';
      }
      return;
    } else {
      this.garrisoned = false;
    }

    // Miner AI
    if (this.type === 'miner') {
      this.updateMinerAI(dt, game);
      return;
    }

    // Magikill summon AI
    if (this.type === 'magikill') {
      this.summonTimer -= dt;
      if (this.summonTimer <= 0) {
        const myMinions = game.units.filter(u => !u.dead && u.type === 'minion' && u.ownerMagikillId === this.id);
        if (myMinions.length < (this.maxMinions || UNIT_DEFS.magikill.maxMinions)) {
          this.summonMinion(game);
          this.summonTimer = UNIT_DEFS.magikill.summonCooldown;
        }
      }
    }

    // Combat AI
    this.updateCombatAI(dt, game, stance);
  }

  summonMinion(game) {
    const spawnX = this.x + this.dir * 26;
    const upgrades = this.team === 'player' ? SaveSystem.data.upgrades : {};
    const m = new Unit('minion', this.team, spawnX, upgrades, { ownerMagikillId: this.id });
    game.units.push(m);
    game.spawnParticles(spawnX, GROUND_Y - 20, '#ab47bc', 12);
    SFX.magic();
  }

  updateControlled(dt, game) {
    const keys = game.keys;
    const spd = this.getEffectiveSpeed(game);
    let moving = false;

    if (keys['KeyA'] || keys['ArrowLeft']) {
      this.x -= spd * dt;
      this.dir = -1;
      moving = true;
    }
    if (keys['KeyD'] || keys['ArrowRight']) {
      this.x += spd * dt;
      this.dir = 1;
      moving = true;
    }
    this.x = Math.max(60, Math.min(WORLD_WIDTH - 60, this.x));

    if (moving) {
      this.walkCycle += dt * (spd * 0.085);
      this.state = 'move';
    } else {
      this.state = 'idle';
    }

    this.blocking = !!(keys['ShiftLeft'] || keys['ShiftRight'] || keys['KeyK']);

    // Manual Attack / Mine
    if ((keys['Space'] || keys['KeyJ']) && this.attackCooldown <= 0) {
      if (this.type === 'miner') {
        const mine = game.mines.find(m => Math.abs(m.x - this.x) < 62);
        if (mine && this.carryingGold < this.goldCap) {
          this.carryingGold = Math.min(this.goldCap, this.carryingGold + 18);
          this.attackCooldown = 0.45;
          this.attackAnim = 0.3;
          SFX.mine();
          game.spawnParticles(mine.x, GROUND_Y - 22, '#ffd54f', 6);
          game.spawnFloatingText(this.x, this.y - 58, `+18g`, '#ffd54f');
        } else {
          this.performMeleeAttack(game);
        }
      } else if (this.isRanged()) {
        this.performRangedAttack(game, null, true);
      } else {
        this.performMeleeAttack(game);
      }
    }

    // Manual Special Ability (Key E or Shift+Space or Right click)
    if (keys['KeyE'] && this.specialCooldown <= 0) {
      this.performSpecial(game);
    }

    // Miner auto-deposit when controlled and near statue
    if (this.type === 'miner' && this.carryingGold > 0) {
      const statue = game.playerStatue;
      if (Math.abs(this.x - statue.x) < 70) {
        game.playerGold += this.carryingGold;
        game.spawnFloatingText(statue.x, statue.y - 100, `+${this.carryingGold} Gold`, '#ffd54f');
        this.carryingGold = 0;
        SFX.gold();
      }
    }
  }

  performSpecial(game) {
    if (this.type === 'spearton' && !this.spearLost) {
      this.specialCooldown = 6.0;
      this.attackAnim = 0.35;
      SFX.bow();
      game.projectiles.push(new Projectile({
        x: this.x + this.dir * 20,
        y: this.y - 38,
        vx: this.dir * 660,
        vy: -140,
        damage: this.damage * 2.4,
        team: this.team,
        type: 'spear',
        ownerId: this.id
      }));
      game.spawnFloatingText(this.x, this.y - 70, 'SPEAR THROW!', '#ffd54f');
    } else if (this.type === 'swordwrath') {
      this.specialCooldown = 5.0;
      this.vx += this.dir * 320;
      this.performMeleeAttack(game, 1.8);
      game.spawnFloatingText(this.x, this.y - 64, 'LEAP STRIKE!', '#ffab40');
    } else if (this.type === 'magikill') {
      this.specialCooldown = 8.0;
      this.summonMinion(game);
      game.spawnFloatingText(this.x, this.y - 68, 'SUMMON!', '#ce93d8');
    } else if (this.type === 'giant') {
      this.specialCooldown = 7.0;
      this.performMeleeAttack(game, 1.75);
      game.spawnFloatingText(this.x, this.y - 105, 'EARTHQUAKE!', '#ff7043');
    } else if (this.type === 'archidon') {
      this.specialCooldown = 5.5;
      for (let i = -1; i <= 1; i++) {
        game.projectiles.push(new Projectile({
          x: this.x + this.dir * 14,
          y: this.y - 36,
          vx: this.dir * (520 + i * 45),
          vy: -170 + i * 25,
          damage: this.damage * 0.9,
          team: this.team,
          type: 'arrow',
          ownerId: this.id
        }));
      }
      SFX.bow();
      game.spawnFloatingText(this.x, this.y - 64, 'VOLLEY!', '#81d4fa');
    }
  }

  updateMinerAI(dt, game) {
    const statue = this.team === 'player' ? game.playerStatue : game.enemyStatue;

    if (this.carryingGold >= this.goldCap) {
      if (Math.abs(this.x - statue.x) > 55) {
        this.moveTowards(statue.x, dt, game);
        this.state = 'return';
      } else {
        const earned = Math.round(this.carryingGold * (this.team === 'enemy' ? game.enemyGoldBonus : 1));
        if (this.team === 'player') {
          game.playerGold += earned;
          game.spawnFloatingText(statue.x, statue.y - 95, `+${earned}g`, '#ffd54f');
          SFX.gold();
        } else {
          game.enemyGold += earned;
        }
        this.carryingGold = 0;
        this.mineProgress = 0;
      }
      return;
    }

    // Pick a mine on own side
    const teamMines = game.mines.filter(m => m.team === this.team);
    if (!this.assignedMine || !teamMines.includes(this.assignedMine)) {
      // Spread miners across mines
      let bestMine = teamMines[0];
      let minAssigned = 999;
      for (const m of teamMines) {
        const count = game.units.filter(u => !u.dead && u.type === 'miner' && u.team === this.team && u.assignedMine === m).length;
        if (count < minAssigned) {
          minAssigned = count;
          bestMine = m;
        }
      }
      this.assignedMine = bestMine;
    }

    const mine = this.assignedMine;
    if (!mine) return;

    const targetX = mine.x + (this.team === 'player' ? -24 : 24);
    if (Math.abs(this.x - targetX) > 16) {
      this.moveTowards(targetX, dt, game);
      this.state = 'move';
    } else {
      this.dir = Math.sign(mine.x - this.x) || 1;
      this.state = 'mine';
      const hustle = (this.team === 'player' && game.activeBuffs.miner_hustle > 0) ? 1.65 : 1;
      this.mineProgress += this.mineRate * hustle * dt;
      if (this.attackCooldown <= 0) {
        this.attackCooldown = 0.7 / hustle;
        this.attackAnim = 0.35;
        if (this.team === 'player') {
          game.spawnParticles(mine.x, GROUND_Y - 18, '#ffd54f', 3);
        }
      }
      if (this.mineProgress >= 10) {
        const chunk = Math.floor(this.mineProgress);
        this.mineProgress -= chunk;
        this.carryingGold = Math.min(this.goldCap, this.carryingGold + chunk);
      }
    }
  }

  updateCombatAI(dt, game, stance) {
    const enemyStatue = this.team === 'player' ? game.enemyStatue : game.playerStatue;
    const ownStatue = this.team === 'player' ? game.playerStatue : game.enemyStatue;

    // Find closest enemy unit
    let closestEnemy = null;
    let closestDist = Infinity;
    for (const u of game.units) {
      if (u.dead || u.garrisoned || u.team === this.team) continue;
      const d = Math.abs(u.x - this.x);
      if (d < closestDist) {
        closestDist = d;
        closestEnemy = u;
      }
    }

    const statueDist = enemyStatue && enemyStatue.hp > 0 ? Math.abs(enemyStatue.x - this.x) : Infinity;

    // Defend stance line positions
    if (stance === 'defend') {
      let lineOffset = 220;
      if (this.type === 'spearton' || this.type === 'giant') lineOffset = 285;
      else if (this.type === 'swordwrath' || this.type === 'minion') lineOffset = 240;
      else if (this.type === 'archidon') lineOffset = 155;
      else if (this.type === 'magikill') lineOffset = 125;

      const defendX = this.team === 'player' ? ownStatue.x + lineOffset : ownStatue.x - lineOffset;
      const aggroRange = this.isRanged() ? this.range + 40 : 210;

      if (closestEnemy && closestDist <= this.range) {
        this.dir = Math.sign(closestEnemy.x - this.x) || this.dir;
        this.state = 'attack';
        if (this.type === 'spearton') this.blocking = true;
        if (this.attackCooldown <= 0) {
          if (this.isRanged()) this.performRangedAttack(game, closestEnemy);
          else this.performMeleeAttack(game);
        }
      } else if (closestEnemy && Math.abs(closestEnemy.x - defendX) < aggroRange) {
        this.moveTowards(closestEnemy.x, dt, game);
        this.state = 'move';
      } else if (Math.abs(this.x - defendX) > 26) {
        this.moveTowards(defendX, dt, game);
        this.state = 'defend';
      } else {
        this.dir = this.team === 'player' ? 1 : -1;
        this.state = 'idle';
        if (this.type === 'spearton') this.blocking = true;
      }
      return;
    }

    // Attack stance
    const target = (closestEnemy && closestDist <= statueDist + 30) ? closestEnemy : enemyStatue;
    if (!target) return;

    const targetDist = Math.abs(target.x - this.x);
    const effectiveRange = target === enemyStatue ? this.range + 35 : this.range;

    if (targetDist <= effectiveRange) {
      this.dir = Math.sign(target.x - this.x) || this.dir;
      this.state = 'attack';
      if (this.attackCooldown <= 0) {
        if (this.isRanged()) this.performRangedAttack(game, target);
        else this.performMeleeAttack(game);
      }
    } else {
      this.moveTowards(target.x, dt, game);
      this.state = 'move';
    }
  }

  moveTowards(targetX, dt, game) {
    const dx = targetX - this.x;
    this.dir = dx >= 0 ? 1 : -1;
    const spd = this.getEffectiveSpeed(game);
    const step = Math.min(Math.abs(dx), spd * dt);
    this.x += this.dir * step;
    this.walkCycle += dt * (spd * 0.085);
  }

  performMeleeAttack(game, dmgMult = 1) {
    this.attackCooldown = this.getEffectiveAttackSpeed(game);
    this.attackAnim = 0.32;

    const def = UNIT_DEFS[this.type];
    const isSplash = !!def.splashRadius;
    const reach = this.range + 16;

    if (this.type === 'giant' || this.type === 'giant_dead') {
      SFX.giantSmash();
      game.shockwaves.push({
        x: this.x + this.dir * 52,
        y: GROUND_Y - 4,
        radius: 12,
        maxRadius: def.splashRadius,
        color: '#ffb74d',
        alpha: 0.85
      });
      game.cameraShake = Math.max(game.cameraShake, 7);
    } else {
      SFX.sword();
    }

    const enemies = game.units.filter(u => !u.dead && !u.garrisoned && u.team !== this.team);
    let hitAny = false;

    for (const target of enemies) {
      const dx = target.x - this.x;
      const inFront = (dx * this.dir >= -18) && (Math.abs(dx) <= (isSplash ? def.splashRadius + 20 : reach));
      if (inFront) {
        target.takeDamage(this.damage * dmgMult, game, { ranged: false });
        if (def.knockback) {
          target.vx += this.dir * def.knockback;
          target.stunTimer = Math.max(target.stunTimer, 0.55);
        }
        hitAny = true;
        if (!isSplash) break;
      }
    }

    const enemyStatue = this.team === 'player' ? game.enemyStatue : game.playerStatue;
    if (enemyStatue && enemyStatue.hp > 0) {
      const dx = enemyStatue.x - this.x;
      if ((dx * this.dir >= -20) && Math.abs(dx) <= reach + 42) {
        enemyStatue.takeDamage(this.damage * dmgMult, game);
        hitAny = true;
      }
    }

    if (hitAny && this.type !== 'giant' && this.type !== 'giant_dead') {
      SFX.hit();
    }
  }

  performRangedAttack(game, target, manual = false) {
    this.attackCooldown = this.getEffectiveAttackSpeed(game);
    this.attackAnim = 0.35;

    const startX = this.x + this.dir * 14;
    const startY = this.y - this.height * 0.72;

    let vx, vy;
    if (manual || !target) {
      const speed = this.type === 'magikill' ? 360 : 560;
      vx = this.dir * speed;
      vy = this.type === 'magikill' ? -55 : -155;
    } else {
      const dx = target.x - startX;
      const dist = Math.abs(dx);
      const projSpeed = this.type === 'magikill' ? 350 : 540;
      const gravity = this.type === 'magikill' ? 120 : 540;
      const flightTime = Math.max(0.22, dist / projSpeed);
      vx = dx / flightTime;
      const targetY = (target instanceof Statue) ? (GROUND_Y - 75) : (GROUND_Y - target.height * 0.65);
      vy = (targetY - startY - 0.5 * gravity * flightTime * flightTime) / flightTime;
      // Slight natural inaccuracy for AI
      vy += (Math.random() - 0.5) * 24;
    }

    if (this.type === 'magikill') {
      SFX.magic();
      game.projectiles.push(new Projectile({
        x: startX, y: startY, vx, vy,
        damage: this.damage,
        team: this.team,
        type: 'magic',
        ownerId: this.id,
        splash: UNIT_DEFS.magikill.splashRadius,
        stun: 1.35 + (this.staffUpgrade || 0) * 0.35,
        isHeadshotEligible: false
      }));
    } else if (this.type === 'toxic_dead') {
      SFX.bow();
      game.projectiles.push(new Projectile({
        x: startX, y: startY, vx, vy,
        damage: this.damage,
        team: this.team,
        type: 'toxic',
        ownerId: this.id,
        isHeadshotEligible: false
      }));
    } else {
      SFX.bow();
      game.projectiles.push(new Projectile({
        x: startX, y: startY, vx, vy,
        damage: this.damage,
        team: this.team,
        type: 'arrow',
        ownerId: this.id
      }));
    }
  }
}
