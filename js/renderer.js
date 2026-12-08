class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  render(game) {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Sky gradient based on theme
    this.drawSky(ctx, w, h, game.skyTheme);

    const shakeX = game.cameraShake > 0 ? (Math.random() - 0.5) * game.cameraShake : 0;
    const shakeY = game.cameraShake > 0 ? (Math.random() - 0.5) * game.cameraShake : 0;

    // Parallax mountains
    this.drawMountains(ctx, w, h, game.cameraX, game.skyTheme);

    ctx.save();
    ctx.translate(-game.cameraX + shakeX, shakeY);

    // Ground
    this.drawGround(ctx, game.skyTheme);

    // Gold mines
    for (const mine of game.mines) {
      this.drawGoldMine(ctx, mine);
    }

    // Statues
    this.drawStatue(ctx, game.playerStatue, game);
    this.drawStatue(ctx, game.enemyStatue, game);

    // Healing ward aura
    if (game.activeBuffs.healing_ward > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(105, 240, 174, 0.08)';
      ctx.fillRect(0, GROUND_Y - 140, WORLD_WIDTH, 140);
      ctx.restore();
    }

    // Shockwaves
    for (const sw of game.shockwaves) {
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.alpha;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, Math.PI, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Units (sorted slightly so giants/speartons layer cleanly)
    const sortedUnits = [...game.units].sort((a, b) => a.height - b.height);
    for (const u of sortedUnits) {
      if (!u.dead && !u.garrisoned) {
        this.drawUnit(ctx, u, game);
      }
    }

    // Projectiles
    for (const p of game.projectiles) {
      this.drawProjectile(ctx, p);
    }

    // Particles
    for (const pt of game.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating texts
    for (const ft of game.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.font = 'bold 14px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();

    // Minimap
    this.drawMinimap(ctx, w, game);
  }

  drawSky(ctx, w, h, theme) {
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    if (theme === 'sunset') {
      grad.addColorStop(0, '#3e2723');
      grad.addColorStop(0.5, '#bf360c');
      grad.addColorStop(1, '#ffb74d');
    } else if (theme === 'dusk') {
      grad.addColorStop(0, '#1a237e');
      grad.addColorStop(0.55, '#5e35b1');
      grad.addColorStop(1, '#ff8a65');
    } else if (theme === 'night') {
      grad.addColorStop(0, '#0b1026');
      grad.addColorStop(0.6, '#1c294b');
      grad.addColorStop(1, '#37474f');
    } else if (theme === 'blood') {
      grad.addColorStop(0, '#1a0000');
      grad.addColorStop(0.55, '#6a0f0f');
      grad.addColorStop(1, '#b71c1c');
    } else {
      grad.addColorStop(0, '#1e3c72');
      grad.addColorStop(0.6, '#4a90c2');
      grad.addColorStop(1, '#d7e8f7');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Sun / Moon
    ctx.save();
    const orbX = w * 0.78;
    const orbY = 95;
    ctx.fillStyle = theme === 'blood' ? '#ff1744' : (theme === 'night' ? '#e3f2fd' : '#fff59d');
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 35;
    ctx.beginPath();
    ctx.arc(orbX, orbY, theme === 'blood' ? 36 : 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawMountains(ctx, w, h, cameraX, theme) {
    const isDark = theme === 'night' || theme === 'blood';
    const farColor = isDark ? '#1c1b29' : (theme === 'sunset' ? '#5d2b26' : '#546e7a');
    const nearColor = isDark ? '#13121c' : (theme === 'sunset' ? '#3e1e1a' : '#37474f');

    ctx.fillStyle = farColor;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = -200; x <= w + 240; x += 180) {
      const worldOffset = (cameraX * 0.2) % 180;
      const px = x - worldOffset;
      const peak = 110 + Math.sin((x + Math.floor(cameraX * 0.2 / 180) * 180) * 0.01) * 55;
      ctx.lineTo(px + 90, GROUND_Y - peak);
      ctx.lineTo(px + 180, GROUND_Y);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = nearColor;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = -200; x <= w + 240; x += 140) {
      const worldOffset = (cameraX * 0.4) % 140;
      const px = x - worldOffset;
      const peak = 65 + Math.cos((x + Math.floor(cameraX * 0.4 / 140) * 140) * 0.015) * 32;
      ctx.lineTo(px + 70, GROUND_Y - peak);
      ctx.lineTo(px + 140, GROUND_Y);
    }
    ctx.closePath();
    ctx.fill();
  }

  drawGround(ctx, theme) {
    const isDark = theme === 'night' || theme === 'blood';
    // Grass strip
    ctx.fillStyle = isDark ? '#263238' : '#4e6e35';
    ctx.fillRect(0, GROUND_Y, WORLD_WIDTH, 14);

    // Dirt earth
    const dirtGrad = ctx.createLinearGradient(0, GROUND_Y + 14, 0, GROUND_Y + 180);
    dirtGrad.addColorStop(0, isDark ? '#211c1a' : '#4e342e');
    dirtGrad.addColorStop(1, '#1c120e');
    ctx.fillStyle = dirtGrad;
    ctx.fillRect(0, GROUND_Y + 14, WORLD_WIDTH, 200);

    // Subtle ground markers every 200px
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    for (let x = 200; x < WORLD_WIDTH; x += 200) {
      ctx.fillRect(x, GROUND_Y + 2, 2, 10);
    }
  }

  drawGoldMine(ctx, mine) {
    ctx.save();
    ctx.translate(mine.x, mine.y);
    // Rock base
    ctx.fillStyle = '#5d4037';
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.lineTo(-20, -26);
    ctx.lineTo(0, -34);
    ctx.lineTo(22, -24);
    ctx.lineTo(28, 0);
    ctx.closePath();
    ctx.fill();

    // Gold veins
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-8, -22);
    ctx.lineTo(2, -14);
    ctx.lineTo(-4, -2);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(4, -8);
    ctx.lineTo(13, -23);
    ctx.lineTo(20, -10);
    ctx.lineTo(10, -2);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#fff59d';
    ctx.fillRect(-5, -18, 4, 4);
    ctx.fillRect(10, -17, 4, 4);
    ctx.restore();
  }

  drawStatue(ctx, statue, game) {
    if (!statue) return;
    const isPlayer = statue.team === 'player';
    ctx.save();
    ctx.translate(statue.x, statue.y);

    // Pedestal
    ctx.fillStyle = statue.hitFlash > 0 ? '#ffffff' : (isPlayer ? '#78909c' : '#4a2c2a');
    ctx.fillRect(-46, -24, 92, 24);
    ctx.fillStyle = isPlayer ? '#546e7a' : '#331c1b';
    ctx.fillRect(-38, -42, 76, 18);

    // Giant Stickman Statue body
    ctx.strokeStyle = statue.hitFlash > 0 ? '#fff9c4' : (isPlayer ? '#cfd8dc' : '#8d6e63');
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';

    // Legs
    ctx.beginPath();
    ctx.moveTo(-16, -42); ctx.lineTo(-6, -86);
    ctx.moveTo(16, -42); ctx.lineTo(6, -86);
    ctx.stroke();

    // Torso
    ctx.beginPath();
    ctx.moveTo(0, -86); ctx.lineTo(0, -134);
    ctx.stroke();

    // Arms holding giant sword/axe
    const dir = isPlayer ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(0, -124); ctx.lineTo(dir * 26, -108);
    ctx.moveTo(0, -124); ctx.lineTo(-dir * 18, -104);
    ctx.stroke();

    // Head
    ctx.fillStyle = statue.hitFlash > 0 ? '#fff9c4' : (isPlayer ? '#eceff1' : '#a1887f');
    ctx.beginPath();
    ctx.arc(0, -150, 16, 0, Math.PI * 2);
    ctx.fill();

    // Crown / Horn
    if (isPlayer) {
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(-14, -162); ctx.lineTo(-10, -176); ctx.lineTo(0, -166);
      ctx.lineTo(10, -176); ctx.lineTo(14, -162);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#d32f2f';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-10, -162); ctx.lineTo(-20, -178);
      ctx.moveTo(10, -162); ctx.lineTo(20, -178);
      ctx.stroke();
    }

    // Banner
    ctx.fillStyle = isPlayer ? '#1565c0' : '#b71c1c';
    ctx.fillRect(-dir * 42, -130, 8, 90);
    ctx.beginPath();
    ctx.moveTo(-dir * 38, -130);
    ctx.lineTo(-dir * 38 - dir * 28, -115);
    ctx.lineTo(-dir * 38, -96);
    ctx.closePath();
    ctx.fill();

    // Garrisoned count indicator
    const garrisonedArchers = game.units.filter(u => !u.dead && u.team === statue.team && u.garrisoned && u.type === 'archidon').length;
    if (garrisonedArchers > 0) {
      ctx.fillStyle = '#ffd54f';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`🏹 x${garrisonedArchers}`, 0, -195);
    }

    // HP Bar
    const barW = 104;
    const hpRatio = Math.max(0, statue.hp / statue.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-barW / 2, -188, barW, 10);
    ctx.fillStyle = isPlayer ? '#29b6f6' : '#ef5350';
    ctx.fillRect(-barW / 2 + 1, -187, (barW - 2) * hpRatio, 8);

    ctx.restore();
  }

  drawUnit(ctx, u, game) {
    ctx.save();
    ctx.translate(u.x, u.y);

    const isControlled = game.controlledUnit === u;
    if (isControlled) {
      // Golden selection aura
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, -2, 22, 7, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(0, -u.height - 24);
      ctx.lineTo(-7, -u.height - 34);
      ctx.lineTo(7, -u.height - 34);
      ctx.closePath();
      ctx.fill();
    }

    const scale = u.height / 48;
    const isMoving = u.state === 'move' || u.state === 'return' || u.state === 'retreat' || u.state === 'defend';
    const legSwing = isMoving ? Math.sin(u.walkCycle) * 11 * scale : 0;
    const swing = u.attackAnim > 0 ? Math.sin((u.attackAnim / 0.32) * Math.PI) : 0;

    // Body color
    let strokeColor = '#111111';
    if (u.hitFlash > 0) strokeColor = '#ffffff';
    else if (u.type === 'dead' || u.type === 'toxic_dead' || u.type === 'giant_dead') strokeColor = '#33691e';
    else if (u.isGolden) strokeColor = '#ffd54f';
    else if (u.team === 'enemy') strokeColor = '#210b0b';

    const accent = u.isGolden ? '#ffca28' : (u.team === 'player' ? '#29b6f6' : '#e53935');

    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = (u.type === 'giant' || u.type === 'giant_dead') ? 7.5 : 3.4;
    ctx.lineCap = 'round';

    const hipY = -18 * scale;
    const shoulderY = -34 * scale;
    const headY = -42 * scale;
    const dir = u.dir;

    // Legs
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(legSwing, 0);
    ctx.moveTo(0, hipY);
    ctx.lineTo(-legSwing, 0);
    ctx.stroke();

    // Torso
    ctx.beginPath();
    ctx.moveTo(0, hipY);
    ctx.lineTo(0, shoulderY);
    ctx.stroke();

    // Cape for Spearton / Magikill
    if (u.type === 'spearton' || u.type === 'magikill') {
      ctx.fillStyle = u.type === 'magikill' ? '#6a1b9a' : accent;
      ctx.beginPath();
      ctx.moveTo(0, shoulderY);
      ctx.lineTo(-dir * 16 * scale, hipY + 8 * scale);
      ctx.lineTo(-dir * 4 * scale, hipY + 4 * scale);
      ctx.closePath();
      ctx.fill();
    }

    // Head
    ctx.fillStyle = strokeColor;
    ctx.beginPath();
    ctx.arc(0, headY, 6.5 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Team headband / helmet / hat
    this.drawHeadgear(ctx, u, headY, scale, dir, accent);

    // Arms & Weapon
    this.drawWeaponAndArms(ctx, u, shoulderY, scale, dir, swing, accent);

    // Miner gold sack
    if (u.type === 'miner' && u.carryingGold > 0) {
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(-dir * 10, shoulderY + 6, 6 + (u.carryingGold / u.goldCap) * 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stun stars
    if (u.stunTimer > 0) {
      ctx.fillStyle = '#ffee58';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💫', 0, -u.height - 10);
    }

    // Unit HP Bar (if damaged or controlled)
    if (u.hp < u.maxHp || isControlled) {
      const bw = Math.max(26, 26 * scale);
      const ratio = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.7)';
      ctx.fillRect(-bw / 2, -u.height - 12, bw, 4);
      ctx.fillStyle = u.team === 'player' ? '#4fc3f7' : '#ef5350';
      ctx.fillRect(-bw / 2, -u.height - 12, bw * ratio, 4);
    }

    ctx.restore();
  }

  drawHeadgear(ctx, u, headY, scale, dir, accent) {
    if (u.type === 'spearton') {
      ctx.fillStyle = u.isGolden ? '#ffd54f' : '#b0bec5';
      ctx.beginPath();
      ctx.arc(0, headY - 1, 7.5 * scale, Math.PI, 0);
      ctx.fill();
      // Crest plume
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(0, headY - 7 * scale, 5 * scale, Math.PI, 0);
      ctx.fill();
    } else if (u.type === 'magikill') {
      ctx.fillStyle = '#4a148c';
      ctx.beginPath();
      ctx.moveTo(-10 * scale, headY - 3 * scale);
      ctx.lineTo(0, headY - 22 * scale);
      ctx.lineTo(10 * scale, headY - 3 * scale);
      ctx.closePath();
      ctx.fill();
    } else if (u.type === 'swordwrath' && u.upgradeLevel > 0) {
      ctx.fillStyle = u.upgradeLevel >= 3 ? '#ffd54f' : '#90a4ae';
      ctx.fillRect(-6 * scale, headY - 8 * scale, 12 * scale, 4 * scale);
    } else if (u.type === 'archidon') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-6 * scale, headY - 2 * scale);
      ctx.lineTo(6 * scale, headY - 2 * scale);
      ctx.stroke();
    } else if (u.type === 'miner') {
      ctx.fillStyle = '#ffb300';
      ctx.beginPath();
      ctx.arc(0, headY - 2, 7 * scale, Math.PI, 0);
      ctx.fill();
    }
  }

  drawWeaponAndArms(ctx, u, shoulderY, scale, dir, swing, accent) {
    const handX = dir * (13 + swing * 10) * scale;
    const handY = shoulderY + (6 - swing * 12) * scale;

    // Front arm
    ctx.beginPath();
    ctx.moveTo(0, shoulderY);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    if (u.type === 'miner') {
      // Pickaxe
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(handX + dir * 10, handY - 12 + swing * 18);
      ctx.stroke();
      ctx.strokeStyle = u.upgradeLevel >= 2 ? '#ffd54f' : '#cfd8dc';
      ctx.beginPath();
      ctx.moveTo(handX + dir * 5, handY - 16 + swing * 18);
      ctx.lineTo(handX + dir * 16, handY - 8 + swing * 18);
      ctx.stroke();
    } else if (u.type === 'swordwrath' || u.type === 'minion') {
      ctx.strokeStyle = u.upgradeLevel >= 3 ? '#ffd54f' : '#eceff1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(handX + dir * 18 * scale, handY - (10 - swing * 22) * scale);
      ctx.stroke();
    } else if (u.type === 'archidon') {
      // Bow
      ctx.strokeStyle = u.upgradeLevel >= 2 ? '#ffd54f' : '#a1887f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(handX, handY, 12 * scale, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      ctx.stroke();
    } else if (u.type === 'spearton') {
      // Long Spear
      ctx.strokeStyle = '#795548';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(handX - dir * 14, handY + 2);
      ctx.lineTo(handX + dir * (28 + swing * 14), handY - 2);
      ctx.stroke();
      ctx.fillStyle = u.isGolden ? '#ffd54f' : '#eceff1';
      ctx.beginPath();
      ctx.moveTo(handX + dir * (28 + swing * 14), handY - 6);
      ctx.lineTo(handX + dir * (38 + swing * 14), handY - 2);
      ctx.lineTo(handX + dir * (28 + swing * 14), handY + 2);
      ctx.closePath();
      ctx.fill();

      // Shield
      const shieldX = dir * (u.blocking ? 13 : 8);
      ctx.fillStyle = u.isGolden ? '#ffd54f' : accent;
      ctx.strokeStyle = '#eceff1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(shieldX, shoulderY + 10, 6, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (u.type === 'magikill') {
      // Magic Staff
      ctx.strokeStyle = '#5d4037';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(handX, handY + 16);
      ctx.lineTo(handX + dir * 4, handY - 18);
      ctx.stroke();
      ctx.fillStyle = '#ce93d8';
      ctx.beginPath();
      ctx.arc(handX + dir * 4, handY - 20, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (u.type === 'giant' || u.type === 'giant_dead') {
      // Huge Club
      ctx.strokeStyle = '#4e342e';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(handX + dir * 24, handY - 24 + swing * 48);
      ctx.stroke();
    }
  }

  drawProjectile(ctx, p) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    if (p.type === 'magic') {
      ctx.fillStyle = '#e040fb';
      ctx.shadowColor = '#e040fb';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'toxic') {
      ctx.fillStyle = '#76ff03';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.type === 'spear') {
      ctx.strokeStyle = '#8d6e63';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-18, 0); ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(14, -4); ctx.lineTo(24, 0); ctx.lineTo(14, 4);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#fff8e1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, 0); ctx.lineTo(8, 0);
      ctx.stroke();
      ctx.fillStyle = '#cfd8dc';
      ctx.fillRect(6, -1.5, 4, 3);
    }
    ctx.restore();
  }

  drawMinimap(ctx, canvasW, game) {
    const mw = 280;
    const mh = 26;
    const mx = (canvasW - mw) / 2;
    const my = 12;
    game.minimapRect = { x: mx, y: my, w: mw, h: mh };

    ctx.save();
    ctx.fillStyle = 'rgba(15, 18, 26, 0.78)';
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(mx, my, mw, mh);
    ctx.strokeRect(mx, my, mw, mh);

    // Mines
    ctx.fillStyle = '#ffd54f';
    for (const m of game.mines) {
      const px = mx + (m.x / WORLD_WIDTH) * mw;
      ctx.fillRect(px - 1.5, my + mh - 6, 3, 4);
    }

    // Statues
    ctx.fillStyle = '#29b6f6';
    ctx.fillRect(mx + (game.playerStatue.x / WORLD_WIDTH) * mw - 3, my + 5, 6, mh - 10);
    ctx.fillStyle = '#ef5350';
    ctx.fillRect(mx + (game.enemyStatue.x / WORLD_WIDTH) * mw - 3, my + 5, 6, mh - 10);

    // Units
    for (const u of game.units) {
      if (u.dead) continue;
      const px = mx + (u.x / WORLD_WIDTH) * mw;
      ctx.fillStyle = u === game.controlledUnit ? '#ffd54f' : (u.team === 'player' ? '#4fc3f7' : '#ff5252');
      ctx.fillRect(px - 1.5, my + mh - 12, 3, 6);
    }

    // Camera viewport box
    const vx = mx + (game.cameraX / WORLD_WIDTH) * mw;
    const vw = (this.canvas.width / WORLD_WIDTH) * mw;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(vx, my + 1, vw, mh - 2);
    ctx.restore();
  }
}
