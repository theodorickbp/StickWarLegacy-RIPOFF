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

    this.drawSky(ctx, w, h, game.skyTheme);

    const shakeX = game.cameraShake > 0 ? (Math.random() - 0.5) * game.cameraShake : 0;
    const shakeY = game.cameraShake > 0 ? (Math.random() - 0.5) * game.cameraShake : 0;

    this.drawMountains(ctx, w, h, game.cameraX, game.skyTheme);

    ctx.save();
    ctx.translate(-game.cameraX + shakeX, shakeY);

    this.drawGround(ctx, game.skyTheme);

    this.drawStatue(ctx, game.playerStatue, game);
    this.drawStatue(ctx, game.enemyStatue, game);

    if (game.activeBuffs.healing_ward > 0) {
      ctx.save();
      ctx.fillStyle = 'rgba(105, 240, 174, 0.08)';
      ctx.fillRect(0, GROUND_Y - 140, WORLD_WIDTH, 200);
      ctx.restore();
    }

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

    // 2.5D Painter's Algorithm: sort mines and units by Y depth (back-to-front)
    const renderList = [];
    for (const mine of game.mines) {
      renderList.push({ kind: 'mine', y: mine.y, obj: mine });
    }
    for (const u of game.units) {
      if (!u.dead && !u.garrisoned) {
        renderList.push({ kind: 'unit', y: u.y, obj: u });
      }
    }
    renderList.sort((a, b) => a.y - b.y);

    for (const item of renderList) {
      if (item.kind === 'mine') this.drawGoldMine(ctx, item.obj);
      else this.drawUnit(ctx, item.obj, game);
    }

    for (const p of game.projectiles) {
      this.drawProjectile(ctx, p);
    }

    for (const pt of game.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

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
    this.drawMinimap(ctx, w, game);
  }

  drawSky(ctx, w, h, theme) {
    const grad = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    if (theme === 'sunset') {
      grad.addColorStop(0, '#3b2478');
      grad.addColorStop(0.45, '#b71c1c');
      grad.addColorStop(1, '#ff7043');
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
    const orbX = theme === 'sunset' ? w * 0.5 : w * 0.78;
    const orbY = theme === 'sunset' ? GROUND_Y - 35 : 95;
    const orbR = theme === 'sunset' ? 115 : (theme === 'blood' ? 38 : 28);
    ctx.fillStyle = theme === 'blood' ? '#ff1744' : (theme === 'night' ? '#e3f2fd' : '#fff430');
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 35;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawMountains(ctx, w, h, cameraX, theme) {
    const isDark = theme === 'night' || theme === 'blood';
    const farColor = isDark ? '#1c1b29' : (theme === 'sunset' ? '#4a1820' : '#546e7a');
    const nearColor = isDark ? '#13121c' : (theme === 'sunset' ? '#2c1214' : '#37474f');

    ctx.fillStyle = farColor;
    ctx.beginPath();
    ctx.moveTo(0, GROUND_Y);
    for (let x = -200; x <= w + 240; x += 180) {
      const worldOffset = (cameraX * 0.2) % 180;
      const px = x - worldOffset;
      const peak = 105 + Math.sin((x + Math.floor(cameraX * 0.2 / 180) * 180) * 0.01) * 50;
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
      const peak = 58 + Math.cos((x + Math.floor(cameraX * 0.4 / 140) * 140) * 0.015) * 28;
      ctx.lineTo(px + 70, GROUND_Y - peak);
      ctx.lineTo(px + 140, GROUND_Y);
    }
    ctx.closePath();
    ctx.fill();
  }

  drawGround(ctx, theme) {
    const isDark = theme === 'night' || theme === 'blood';
    // Walkable 2.5D grass plane spanning back depth (GROUND_Y - 14) to foreground (GROUND_Y + 58)
    const grassGrad = ctx.createLinearGradient(0, GROUND_Y - 14, 0, GROUND_Y + 58);
    grassGrad.addColorStop(0, isDark ? '#1d272c' : '#1e5c22');
    grassGrad.addColorStop(0.35, isDark ? '#263238' : '#2e7d32');
    grassGrad.addColorStop(1, isDark ? '#1a2327' : '#1b5e20');
    ctx.fillStyle = grassGrad;
    ctx.fillRect(0, GROUND_Y - 14, WORLD_WIDTH, 74);

    // Subtle depth horizon edge
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.04)' : 'rgba(139,195,74,0.22)';
    ctx.fillRect(0, GROUND_Y - 14, WORLD_WIDTH, 3);

    const dirtGrad = ctx.createLinearGradient(0, GROUND_Y + 58, 0, GROUND_Y + 200);
    dirtGrad.addColorStop(0, isDark ? '#14100f' : '#26381a');
    dirtGrad.addColorStop(1, '#120d0a');
    ctx.fillStyle = dirtGrad;
    ctx.fillRect(0, GROUND_Y + 58, WORLD_WIDTH, 160);

    // Subtle grass tuft markers for depth perception
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let x = 140; x < WORLD_WIDTH; x += 180) {
      ctx.fillRect(x, GROUND_Y + 6, 10, 2);
      ctx.fillRect(x + 75, GROUND_Y + 32, 14, 2);
    }
  }

  drawGoldMine(ctx, mine) {
    ctx.save();
    ctx.translate(mine.x, mine.y);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 32, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#5d4037';
    ctx.beginPath();
    ctx.moveTo(-28, 0);
    ctx.lineTo(-20, -26);
    ctx.lineTo(0, -34);
    ctx.lineTo(22, -24);
    ctx.lineTo(28, 0);
    ctx.closePath();
    ctx.fill();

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
    const enemyStatueType = game.enemyStatueType || 'swordwrath';
    const dir = isPlayer ? 1 : -1;
    const hpLvl = isPlayer ? (statue.hpLevel || 0) : 0;
    const crownLvl = isPlayer ? (statue.crownLevel || 0) : 0;
    const caInfo = game.getCastleArcherInfo ? game.getCastleArcherInfo(statue) : { total: 0, garrisonBonus: 0, garrisonedPop: 0 };
    const visibleArchers = Math.min(caInfo.total, 8);

    ctx.save();
    ctx.translate(statue.x, statue.y);

    // 1. Raised Wooden/Stone Archer Battlement Platform BEHIND the Statue (Base-only, unkillable & untargetable)
    if (visibleArchers > 0) {
      const platStart = -dir * 48;
      const platW = 86;
      const platLeft = dir > 0 ? platStart - platW : platStart;
      // Support beams
      ctx.fillStyle = isPlayer ? '#4e342e' : '#343b40';
      ctx.fillRect(platLeft + 8, -32, 7, 32);
      ctx.fillRect(platLeft + platW - 15, -32, 7, 32);
      // Lower deck
      ctx.fillStyle = isPlayer ? '#6d4c41' : '#626a70';
      ctx.fillRect(platLeft, -36, platW, 8);
      ctx.strokeStyle = isPlayer ? '#ffd54f' : '#252b30';
      ctx.lineWidth = 1.4;
      ctx.strokeRect(platLeft, -36, platW, 8);

      // Upper deck if > 4 archers
      if (visibleArchers > 4) {
        ctx.fillStyle = isPlayer ? '#5d4037' : '#343b40';
        ctx.fillRect(platLeft + 10, -64, 6, 28);
        ctx.fillRect(platLeft + platW - 16, -64, 6, 28);
        ctx.fillStyle = isPlayer ? '#795548' : '#626a70';
        ctx.fillRect(platLeft + 4, -66, platW - 8, 7);
        ctx.strokeRect(platLeft + 4, -66, platW - 8, 7);
      }

      // Draw Visible Royal Castle Archers (Distinct Hooded Ranger Skin — NOT regular Archidon!)
      const drawAnim = statue.castleShootAnim > 0 ? Math.sin((statue.castleShootAnim / 0.36) * Math.PI) : 0;
      for (let i = 0; i < visibleArchers; i++) {
        const row = Math.floor(i / 4);
        const col = i % 4;
        const ax = -dir * (58 + col * 18);
        const ay = -36 - row * 30;
        this.drawCastleArcher(ctx, ax, ay, dir, isPlayer, drawAnim, statue.upgradeLevel || 0);
      }
    }

    // 2. Statue Pedestal & Monolith (Visually upgrades with statue_hp Lv 0 -> Lv 3)
    const baseMain = statue.hitFlash > 0
      ? '#ffffff'
      : (isPlayer
          ? (hpLvl >= 3 ? '#eceff1' : hpLvl === 2 ? '#cfd8dc' : hpLvl === 1 ? '#90a4ae' : '#78909c')
          : '#737b80');
    const baseSub = isPlayer
      ? (hpLvl >= 3 ? '#b0bec5' : hpLvl === 2 ? '#78909c' : '#546e7a')
      : '#454d52';

    ctx.fillStyle = baseMain;
    ctx.fillRect(-48 - hpLvl * 2, -24, 96 + hpLvl * 4, 24);
    ctx.fillStyle = baseSub;
    ctx.fillRect(-38 - hpLvl * 2, -42, 76 + hpLvl * 4, 18);

    // Golden/Marble reinforcement trim on upgraded Statue HP
    if (isPlayer && hpLvl >= 1) {
      ctx.strokeStyle = hpLvl >= 3 ? '#ffd54f' : (hpLvl === 2 ? '#ffe082' : '#cfd8dc');
      ctx.lineWidth = hpLvl >= 3 ? 2.6 : 1.8;
      ctx.strokeRect(-48 - hpLvl * 2, -24, 96 + hpLvl * 4, 24);
      ctx.strokeRect(-38 - hpLvl * 2, -42, 76 + hpLvl * 4, 18);
    }
    if (isPlayer && hpLvl >= 2) {
      // Order Emblem Shield on Pedestal
      ctx.fillStyle = hpLvl >= 3 ? '#ffb300' : '#1565c0';
      ctx.beginPath();
      ctx.moveTo(0, -39); ctx.lineTo(11, -33); ctx.lineTo(8, -16); ctx.lineTo(0, -10); ctx.lineTo(-8, -16); ctx.lineTo(-11, -33);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fff8e1';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    if (isPlayer && hpLvl >= 3) {
      // Side Golden Obelisk Pillars
      ctx.fillStyle = '#ffd54f';
      ctx.fillRect(-52, -56, 8, 56);
      ctx.fillRect(44, -56, 8, 56);
    }

    ctx.save();
    if (!isPlayer && enemyStatueType === 'giant') {
      ctx.translate(0, -38);
      ctx.scale(1.3, 1.18);
      ctx.translate(0, 38);
    }

    // 3. Sculpted Statue Stickman Body (Marble -> Polished -> Golden-Trimmed)
    const bodyStroke = statue.hitFlash > 0
      ? '#fff9c4'
      : (isPlayer
          ? (hpLvl >= 3 ? '#fff8e1' : hpLvl >= 2 ? '#eceff1' : '#cfd8dc')
          : '#626a70');
    ctx.strokeStyle = bodyStroke;
    ctx.lineWidth = 10 + (hpLvl >= 2 ? 1.5 : 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(-16, -42); ctx.lineTo(-10, -64); ctx.lineTo(-4, -86);
    ctx.moveTo(16, -42); ctx.lineTo(10, -64); ctx.lineTo(4, -86);
    ctx.moveTo(0, -86); ctx.lineTo(0, -134);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, -124); ctx.lineTo(dir * 16, -116); ctx.lineTo(dir * 30, -108);
    ctx.moveTo(0, -124); ctx.lineTo(-dir * 14, -112); ctx.lineTo(-dir * 20, -98);
    ctx.stroke();

    // Golden Sash / Armor on Lv 3 Statue
    if (isPlayer && hpLvl >= 3) {
      ctx.strokeStyle = '#ffb300';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(-7, -126); ctx.lineTo(8, -94);
      ctx.stroke();
    }

    ctx.fillStyle = statue.hitFlash > 0 ? '#fff9c4' : (isPlayer ? (hpLvl >= 3 ? '#fff8e1' : '#eceff1') : '#aeb4b8');
    ctx.beginPath();
    ctx.arc(0, -150, 16, 0, Math.PI * 2);
    ctx.fill();

    if (!isPlayer) this.drawEnemyStatueEmblem(ctx, enemyStatueType);

    // 4. Statue Crown (Visually upgrades with statue_crown Lv 0 -> Lv 3)
    if (isPlayer) {
      if (crownLvl >= 3) {
        // Radiant Imperial Halo behind Crown
        ctx.save();
        ctx.fillStyle = 'rgba(255, 213, 79, 0.25)';
        ctx.beginPath();
        ctx.arc(0, -168, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = crownLvl >= 2 ? '#ffd54f' : (crownLvl === 1 ? '#ffb300' : '#c89b3c');
      ctx.strokeStyle = crownLvl >= 3 ? '#fff8e1' : '#6d4c00';
      ctx.lineWidth = 1.6;
      const crownH = 14 + crownLvl * 4;
      ctx.beginPath();
      ctx.moveTo(-15 - crownLvl, -162);
      ctx.lineTo(-12 - crownLvl, -162 - crownH);
      ctx.lineTo(-4, -162 - crownH * 0.45);
      ctx.lineTo(0, -162 - crownH - 4);
      ctx.lineTo(4, -162 - crownH * 0.45);
      ctx.lineTo(12 + crownLvl, -162 - crownH);
      ctx.lineTo(15 + crownLvl, -162);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Crown Jewels (Lv 2+)
      if (crownLvl >= 2) {
        ctx.fillStyle = '#e53935';
        ctx.beginPath(); ctx.arc(0, -168, 2.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#29b6f6';
        ctx.beginPath(); ctx.arc(-9, -167, 2.2, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(9, -167, 2.2, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      ctx.fillStyle = '#596168';
      ctx.strokeStyle = '#30363a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, -158); ctx.lineTo(-19, -174); ctx.lineTo(-7, -168);
      ctx.lineTo(0, -180); ctx.lineTo(7, -168); ctx.lineTo(19, -174);
      ctx.lineTo(14, -158);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();

    // Banner Flag
    ctx.fillStyle = isPlayer ? (crownLvl >= 2 ? '#0d47a1' : '#1565c0') : '#b71c1c';
    ctx.fillRect(-dir * 42, -130, 8, 90);
    ctx.beginPath();
    ctx.moveTo(-dir * 38, -130);
    ctx.lineTo(-dir * 38 - dir * 28, -115);
    ctx.lineTo(-dir * 38, -96);
    ctx.closePath();
    ctx.fill();
    if (isPlayer && crownLvl >= 1) {
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    if (caInfo.total > 0) {
      ctx.fillStyle = '#40e0ff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      const label = caInfo.garrisonedPop > 0
        ? `🏹 Base x${caInfo.total} (🏰 ${caInfo.garrisonedPop})`
        : `🏹 Base x${caInfo.total}`;
      ctx.fillText(label, -dir * 26, -200);
    }

    const barW = 104;
    const hpRatio = Math.max(0, statue.hp / statue.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-barW / 2, -188, barW, 10);
    ctx.fillStyle = isPlayer ? '#29b6f6' : '#ef5350';
    ctx.fillRect(-barW / 2 + 1, -187, (barW - 2) * hpRatio, 8);

    ctx.restore();
  }

  drawEnemyStatueEmblem(ctx, type) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const stone = '#737b80';
    const highlight = '#c0c5c7';
    const shadow = '#3b4247';

    ctx.strokeStyle = shadow;
    ctx.fillStyle = stone;
    ctx.lineWidth = 5;

    if (type === 'archidon') {
      ctx.beginPath();
      ctx.moveTo(-47, -93);
      ctx.quadraticCurveTo(-82, -112, -77, -143);
      ctx.quadraticCurveTo(-54, -129, -47, -93);
      ctx.stroke();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-47, -93);
      ctx.quadraticCurveTo(-69, -113, -77, -143);
      ctx.stroke();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-77, -143);
      ctx.lineTo(-46, -94);
      ctx.moveTo(-68, -118);
      ctx.lineTo(-73, -126);
      ctx.moveTo(-62, -109);
      ctx.lineTo(-69, -116);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-72, -120);
      ctx.lineTo(-28, -120);
      ctx.lineTo(-35, -124);
      ctx.moveTo(-28, -120);
      ctx.lineTo(-35, -116);
      ctx.stroke();
    } else if (type === 'spearton') {
      ctx.fillStyle = stone;
      ctx.beginPath();
      ctx.moveTo(-47, -101);
      ctx.lineTo(-38, -109);
      ctx.lineTo(-31, -98);
      ctx.lineTo(-36, -86);
      ctx.lineTo(-49, -89);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-42, -105);
      ctx.lineTo(-47, -191);
      ctx.stroke();
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.moveTo(-47, -204);
      ctx.lineTo(-54, -187);
      ctx.lineTo(-40, -187);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = '#858d91';
      ctx.beginPath();
      ctx.moveTo(-12, -170);
      ctx.lineTo(14, -166);
      ctx.lineTo(18, -139);
      ctx.lineTo(1, -130);
      ctx.lineTo(-14, -140);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = highlight;
      ctx.beginPath();
      ctx.moveTo(-4, -164);
      ctx.lineTo(3, -137);
      ctx.stroke();
    } else if (type === 'magikill') {
      ctx.fillStyle = '#626a70';
      ctx.beginPath();
      ctx.moveTo(-16, -162);
      ctx.lineTo(-3, -202);
      ctx.lineTo(6, -168);
      ctx.lineTo(15, -177);
      ctx.lineTo(13, -158);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-40, -91);
      ctx.lineTo(-45, -191);
      ctx.stroke();
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.moveTo(-45, -197);
      ctx.lineTo(-52, -190);
      ctx.lineTo(-45, -181);
      ctx.lineTo(-38, -190);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = shadow;
      ctx.beginPath();
      ctx.arc(-45, -190, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (type === 'giant') {
      ctx.fillStyle = '#666e73';
      ctx.beginPath();
      ctx.moveTo(-5, -113);
      ctx.lineTo(-23, -126);
      ctx.lineTo(-20, -139);
      ctx.lineTo(-7, -134);
      ctx.lineTo(4, -145);
      ctx.lineTo(19, -132);
      ctx.lineTo(16, -116);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(-45, -91);
      ctx.lineTo(-51, -148);
      ctx.stroke();
      ctx.fillStyle = '#858d91';
      ctx.beginPath();
      ctx.moveTo(-64, -143);
      ctx.lineTo(-75, -181);
      ctx.lineTo(-49, -191);
      ctx.lineTo(-34, -176);
      ctx.lineTo(-37, -143);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-68, -176);
      ctx.lineTo(-50, -184);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#737b80';
      ctx.beginPath();
      ctx.moveTo(-14, -161);
      ctx.lineTo(-16, -174);
      ctx.lineTo(0, -180);
      ctx.lineTo(16, -174);
      ctx.lineTo(14, -161);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = highlight;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-9, -169);
      ctx.lineTo(0, -165);
      ctx.lineTo(9, -169);
      ctx.stroke();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-34, -111);
      ctx.lineTo(-67, -158);
      ctx.stroke();
      ctx.fillStyle = highlight;
      ctx.beginPath();
      ctx.moveTo(-75, -171);
      ctx.lineTo(-71, -151);
      ctx.lineTo(-60, -160);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = shadow;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.strokeStyle = '#b7bdc0';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-71, -155);
      ctx.lineTo(-44, -116);
      ctx.stroke();
    }

    ctx.restore();
  }

  // Unique Royal Castle Ranger skin for base-only Castle Archers (distinct from regular Archidons)
  drawCastleArcher(ctx, ax, ay, dir, isPlayer, drawAnim, castleLvl) {
    ctx.save();
    ctx.translate(ax, ay);

    const cloakColor = isPlayer ? '#0d47a1' : '#7f0000';
    const trimColor = isPlayer ? '#ffd54f' : '#ff8a65';
    const bowColor = isPlayer ? (castleLvl >= 2 ? '#ffd54f' : '#e0f7fa') : '#ff5252';
    const pull = 3 + drawAnim * 6;

    // Royal Hooded Cloak flowing behind
    ctx.fillStyle = cloakColor;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(-dir * 11, -3);
    ctx.lineTo(dir * 3, -5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Quiver with glowing arrows
    ctx.strokeStyle = '#5d4037';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-dir * 5, -24); ctx.lineTo(-dir * 2, -12);
    ctx.stroke();
    ctx.fillStyle = isPlayer ? '#40e0ff' : '#ff5252';
    ctx.fillRect(-dir * 6 - 1, -27, 3, 3);

    // Legs & Torso (Royal Guard silhouette)
    ctx.strokeStyle = isPlayer ? '#102030' : '#260808';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -10); ctx.lineTo(-4, 0);
    ctx.moveTo(0, -10); ctx.lineTo(4, 0);
    ctx.moveTo(0, -10); ctx.lineTo(0, -23);
    ctx.stroke();

    // Front extended arm + Back drawing arm
    ctx.beginPath();
    ctx.moveTo(0, -21); ctx.lineTo(dir * 11, -22);
    ctx.moveTo(0, -21); ctx.lineTo(-dir * (4 + pull * 0.4), -20);
    ctx.stroke();

    // Head with Hooded Ranger Cowl (clearly different from regular Archidon)
    ctx.fillStyle = '#0d1117';
    ctx.beginPath();
    ctx.arc(0, -28, 4.6, 0, Math.PI * 2);
    ctx.fill();
    // Glowing Ranger Eye
    ctx.fillStyle = isPlayer ? '#40e0ff' : '#ff5252';
    ctx.fillRect(dir * 1.5, -29, 2.2, 1.4);
    // Pointed Royal Hood
    ctx.fillStyle = cloakColor;
    ctx.beginPath();
    ctx.moveTo(-dir * 7, -26);
    ctx.quadraticCurveTo(-dir * 2, -36, dir * 5, -31);
    ctx.lineTo(dir * 2, -26);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Ornate Castle Recurve Bow
    ctx.strokeStyle = bowColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(dir * 9, -22, 9.5, dir > 0 ? -1.15 : Math.PI - 1.15, dir > 0 ? 1.15 : Math.PI + 1.15);
    ctx.stroke();

    // Luminous Bowstring + Nocked Arrow
    ctx.strokeStyle = isPlayer ? 'rgba(64,224,255,0.85)' : 'rgba(255,82,82,0.85)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(dir * 13, -30.5);
    ctx.lineTo(dir * (5 - pull * 0.5), -22);
    ctx.lineTo(dir * 13, -13.5);
    ctx.stroke();

    ctx.strokeStyle = isPlayer ? '#e0f7fa' : '#ffcdd2';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(dir * (5 - pull * 0.5), -22);
    ctx.lineTo(dir * 21, -22);
    ctx.stroke();

    ctx.restore();
  }

  // Helper to draw a 2-segment articulated limb (e.g., Hip -> Knee -> Foot or Shoulder -> Elbow -> Hand)
  drawLimb(ctx, x1, y1, x2, y2, x3, y3, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.lineTo(x3, y3);
    ctx.stroke();
  }

  // Articulated 2-joint Stickman Renderer (Hip -> Knee -> Foot, Spine, Shoulder -> Elbow -> Hand)
  drawUnit(ctx, u, game) {
    ctx.save();
    ctx.translate(u.x, u.y);

    const upg = u.upg || {};
    // Subtle 2.5D depth perspective scale (slightly smaller in back, larger in foreground)
    const depthNorm = Math.max(0, Math.min(1, (u.y - (GROUND_Y - 10)) / 56));
    const depthScale = 0.90 + depthNorm * 0.16;
    const scale = (u.height / 48) * depthScale;
    const isGiant = u.type === 'giant' || u.type === 'giant_dead';
    const isZombie = u.type === 'dead' || u.type === 'toxic_dead' || u.type === 'giant_dead';
    const isControlled = game.controlledUnit === u;

    // Ground contact shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 13 * scale, 3.8 * scale, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isControlled) {
      ctx.strokeStyle = '#ffd54f';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 22 * scale, 7 * scale, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.moveTo(0, -u.height - 22);
      ctx.lineTo(-6, -u.height - 32);
      ctx.lineTo(6, -u.height - 32);
      ctx.closePath();
      ctx.fill();
    }

    const isMoving = u.state === 'move' || u.state === 'return' || u.state === 'retreat' || u.state === 'defend';
    const swing = u.attackAnim > 0 ? Math.sin((u.attackAnim / 0.32) * Math.PI) : 0;
    const dir = u.dir;

    let bodyColor = '#111111';
    let backLimbColor = '#252525';
    if (u.hitFlash > 0) {
      bodyColor = '#ffffff';
      backLimbColor = '#e0e0e0';
    } else if (isZombie) {
      bodyColor = '#2e5c1e';
      backLimbColor = '#1f4013';
    } else if (u.isGolden) {
      bodyColor = '#ffca28';
      backLimbColor = '#c79100';
    } else if (u.team === 'enemy') {
      bodyColor = '#1c0909';
      backLimbColor = '#331212';
    }

    const accent = u.isGolden ? '#ffd54f' : (u.team === 'player' ? '#29b6f6' : '#e53935');
    const giantLvl = u.type === 'giant' ? (upg.giant_growth || u.upgradeLevel || 0) : 0;
    const limbW = isGiant ? (7.2 + giantLvl * 0.6) : 3.3 * Math.max(0.85, scale);
    const torsoW = isGiant ? (8.6 + giantLvl * 0.8) : 3.9 * Math.max(0.85, scale);

    // Kinematic stride & posture calculation
    const stride = isMoving ? Math.sin(u.walkCycle) : 0;
    const strideCos = isMoving ? Math.cos(u.walkCycle) : 0;
    const bob = isMoving ? Math.abs(stride) * 2.4 * scale : (u.blocking ? 2.5 * scale : 0);

    let lean = 0;
    if (isMoving) lean = dir * 4.5 * scale;
    else if (isZombie) lean = dir * 5.5 * scale;
    else if (u.type === 'miner' && u.carryingGold > 0) lean = dir * 4 * scale;
    else if (swing > 0 && (u.type === 'swordwrath' || u.type === 'spearton' || isGiant)) lean = dir * 5.5 * scale * swing;

    const hipX = 0;
    const hipY = (-19 + bob) * scale;
    const shX = hipX + lean;
    const shY = hipY - 15.5 * scale;
    const headX = shX + lean * 0.25;
    const headY = shY - 8.2 * scale;

    // 2-segment Leg Joints (Hip -> Knee -> Foot)
    const thighLen = 10.5 * scale;
    const shinLen = 10.5 * scale;

    const calcLeg = (phaseSign) => {
      if (!isMoving) {
        const footX = hipX + dir * phaseSign * 6.5 * scale;
        const footY = 0;
        const kneeX = (hipX + footX) * 0.5 + dir * 2.5 * scale;
        const kneeY = hipY * 0.52;
        return { kx: kneeX, ky: kneeY, fx: footX, fy: footY };
      }
      const angle = stride * phaseSign * 0.72;
      const kneeBend = Math.max(0.15, (strideCos * phaseSign + 0.5) * 0.65);
      const kx = hipX + Math.sin(angle) * thighLen + dir * 2.2 * scale;
      const ky = hipY + Math.cos(angle) * thighLen;
      const shinAngle = angle - dir * kneeBend;
      const fx = kx + Math.sin(shinAngle) * shinLen;
      const fy = Math.min(0, ky + Math.cos(shinAngle) * shinLen);
      return { kx, ky, fx, fy };
    };

    const backLeg = calcLeg(-1);
    const frontLeg = calcLeg(1);

    // Cape behind body (Spearton / Magikill — upgrades with helmet/hat level)
    if (u.type === 'spearton' || u.type === 'magikill') {
      const flutter = isMoving ? Math.sin(u.walkCycle * 1.4) * 4 * scale : 0;
      const hatLvl = upg.magikill_hat || 0;
      const helmLvl = upg.spear_helmet || 0;
      ctx.fillStyle = u.type === 'magikill'
        ? (hatLvl >= 3 ? '#6a1b9a' : hatLvl >= 2 ? '#4a148c' : '#311b92')
        : (u.isGolden ? '#ff8f00' : (helmLvl >= 3 ? '#b71c1c' : accent));
      ctx.beginPath();
      ctx.moveTo(shX, shY);
      ctx.lineTo(shX - dir * ((15 + (u.type === 'magikill' ? hatLvl * 2 : helmLvl * 1.5)) * scale + flutter), hipY + 13 * scale);
      ctx.lineTo(shX - dir * 3 * scale, hipY + 8 * scale);
      ctx.closePath();
      ctx.fill();
      if ((u.type === 'magikill' && hatLvl >= 2) || (u.type === 'spearton' && helmLvl >= 3)) {
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }

    // Archidon Quiver on back (visible at bow Lv 1+)
    if (u.type === 'archidon' && ((upg.archidon_bow || 0) >= 1)) {
      const bowLvl = upg.archidon_bow || 0;
      ctx.strokeStyle = bowLvl >= 3 ? '#ffb300' : '#6d4c41';
      ctx.lineWidth = 4 * scale;
      ctx.beginPath();
      ctx.moveTo(shX - dir * 6 * scale, shY - 3 * scale);
      ctx.lineTo(shX - dir * 2 * scale, shY + 10 * scale);
      ctx.stroke();
    }

    // 1. Back Leg (Hip -> Knee -> Foot)
    this.drawLimb(ctx, hipX, hipY, backLeg.kx, backLeg.ky, backLeg.fx, backLeg.fy, limbW, backLimbColor);

    // 2. Back Arm (depends on unit role)
    const backArmPose = this.computeBackArm(u, shX, shY, scale, dir, stride, swing, isZombie);
    this.drawLimb(ctx, shX, shY, backArmPose.ex, backArmPose.ey, backArmPose.hx, backArmPose.hy, limbW * 0.92, backLimbColor);

    // 3. Curved Spine / Torso (Hip -> Shoulder)
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = torsoW;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(hipX, hipY);
    ctx.quadraticCurveTo(hipX - dir * 1.5 * scale, (hipY + shY) * 0.5, shX, shY);
    ctx.stroke();

    // Giant Shoulder Pauldron / Armor Band (Giant Growth Lv 2+)
    if (u.type === 'giant' && giantLvl >= 2) {
      ctx.fillStyle = giantLvl >= 3 ? '#ffd54f' : '#607d8b';
      ctx.strokeStyle = '#263238';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(shX, shY + 2 * scale, 7.5 * scale, Math.PI, 0);
      ctx.fill();
      ctx.stroke();
    }

    // 4. Front Leg (Hip -> Knee -> Foot)
    this.drawLimb(ctx, hipX, hipY, frontLeg.kx, frontLeg.ky, frontLeg.fx, frontLeg.fy, limbW, bodyColor);

    // 5. Head & Fierce Eyes
    ctx.fillStyle = bodyColor;
    ctx.beginPath();
    ctx.arc(headX, headY, 6.2 * scale, 0, Math.PI * 2);
    ctx.fill();

    // Small crisp eye dot facing forward (glows gold on Max Giant!)
    ctx.fillStyle = isZombie ? '#76ff03' : (u.type === 'giant' && giantLvl >= 3 ? '#ffd54f' : '#ffffff');
    ctx.beginPath();
    ctx.ellipse(headX + dir * 2.8 * scale, headY - 0.5 * scale, 1.5 * scale, 0.9 * scale, -dir * 0.2, 0, Math.PI * 2);
    ctx.fill();

    // 6. Headgear (Helmets / Hats — dynamically changes per upgrade tier)
    this.drawHeadgear(ctx, u, headX, headY, scale, dir, accent);

    // 7. Front Arm + Weapon (Shoulder -> Elbow -> Hand — dynamically changes per upgrade tier)
    this.drawFrontArmAndWeapon(ctx, u, shX, shY, backArmPose, scale, dir, stride, swing, accent, limbW, bodyColor, isZombie);

    // Miner Gold Sack (Visually upgrades with miner_bag Lv 0 -> Lv 3)
    if (u.type === 'miner') {
      const bagLvl = upg.miner_bag || 0;
      if (u.carryingGold > 0 || bagLvl >= 1) {
        const fillRatio = u.carryingGold > 0 ? (u.carryingGold / (u.goldCap || 40)) : 0.25;
        const r = (4.8 + bagLvl * 0.9 + fillRatio * 3.8) * scale;
        ctx.fillStyle = u.carryingGold > 0
          ? (bagLvl >= 3 ? '#ffea00' : '#ffd54f')
          : (bagLvl >= 3 ? '#ffb300' : bagLvl >= 2 ? '#8d6e63' : '#6d4c41');
        ctx.strokeStyle = bagLvl >= 2 ? '#ffd54f' : '#4e342e';
        ctx.lineWidth = bagLvl >= 2 ? 1.8 : 1.3;
        ctx.beginPath();
        ctx.arc(shX - dir * 9 * scale, shY + 4 * scale, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Stun stars
    if (u.stunTimer > 0) {
      ctx.fillStyle = '#ffee58';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💫', headX, headY - 14 * scale);
    }

    // HP Bar
    if (u.hp < u.maxHp || isControlled) {
      const bw = Math.max(26, 26 * scale);
      const ratio = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(-bw / 2, -u.height - 13, bw, 4.5);
      ctx.fillStyle = u.team === 'player' ? '#4fc3f7' : '#ef5350';
      ctx.fillRect(-bw / 2, -u.height - 13, bw * ratio, 4.5);
    }

    // Authentic Stick War Gold Bag capacity bar for Miners
    if (u.type === 'miner' && (isControlled || u.carryingGold > 0)) {
      const bw = Math.max(26, 26 * scale);
      const bagRatio = Math.max(0, Math.min(1, u.carryingGold / (u.goldCap || 40)));
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(-bw / 2, -u.height - 7, bw, 3.8);
      ctx.fillStyle = bagRatio >= 1 ? '#ffeb3b' : '#ffb300';
      ctx.fillRect(-bw / 2, -u.height - 7, bw * bagRatio, 3.8);
    }

    ctx.restore();
  }

  computeBackArm(u, shX, shY, scale, dir, stride, swing, isZombie) {
    if (u.type === 'archidon') {
      const pull = (4 + swing * 7) * scale;
      return {
        ex: shX - dir * (6 * scale + pull * 0.5),
        ey: shY + 1 * scale,
        hx: shX + dir * (3 * scale - pull * 0.4),
        hy: shY - 2 * scale
      };
    }
    if (u.type === 'spearton') {
      const thrust = swing * 12 * scale;
      return {
        ex: shX - dir * (5 * scale - thrust * 0.4),
        ey: shY + 6 * scale,
        hx: shX + dir * (4 * scale + thrust),
        hy: shY + 4 * scale
      };
    }
    if (u.type === 'giant' || u.type === 'giant_dead') {
      const lift = swing * 16 * scale;
      return {
        ex: shX + dir * 5 * scale,
        ey: shY - 5 * scale + lift * 0.5,
        hx: shX + dir * (13 * scale),
        hy: shY - 12 * scale + lift
      };
    }
    if (isZombie) {
      return {
        ex: shX + dir * 7 * scale,
        ey: shY + 2 * scale,
        hx: shX + dir * 15 * scale,
        hy: shY + 1 * scale
      };
    }
    return {
      ex: shX - dir * (5 + stride * 4) * scale,
      ey: shY + 6 * scale,
      hx: shX - dir * (9 + stride * 6) * scale,
      hy: shY + 11 * scale
    };
  }

  drawHeadgear(ctx, u, headX, headY, scale, dir, accent) {
    const upg = u.upg || {};

    if (u.type === 'spearton') {
      const helmLvl = upg.spear_helmet !== undefined ? upg.spear_helmet : (u.upgradeLevel || 0);
      ctx.fillStyle = u.isGolden || helmLvl >= 3 ? '#ffd54f' : (helmLvl === 2 ? '#cfd8dc' : helmLvl === 1 ? '#90a4ae' : '#607d8b');
      ctx.strokeStyle = helmLvl >= 3 ? '#6d4c00' : '#263238';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(headX, headY - 0.5 * scale, 7.2 * scale, Math.PI, 0);
      ctx.lineTo(headX + 6 * scale, headY + 4 * scale);
      ctx.lineTo(headX - 6 * scale, headY + 4 * scale);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Spartan Crest Plume (grows fuller per helm upgrade)
      if (helmLvl >= 1 || u.isGolden) {
        ctx.fillStyle = u.isGolden ? '#ff8f00' : (helmLvl >= 3 ? '#ff1744' : '#d32f2f');
        const plumeR = (4.8 + helmLvl * 1.1) * scale;
        ctx.beginPath();
        ctx.arc(headX - dir * 1.5 * scale, headY - (6 + helmLvl * 0.6) * scale, plumeR, Math.PI * 0.85, Math.PI * 2.15);
        ctx.fill();
      }
    } else if (u.type === 'magikill') {
      const hatLvl = upg.magikill_hat !== undefined ? upg.magikill_hat : (u.upgradeLevel || 0);
      ctx.fillStyle = hatLvl >= 3 ? '#4a148c' : (hatLvl >= 2 ? '#311b92' : '#1f1338');
      ctx.beginPath();
      ctx.moveTo(headX - (9 + hatLvl) * scale, headY - 2 * scale);
      ctx.lineTo(headX - dir * 2 * scale, headY - (19 + hatLvl * 2.2) * scale);
      ctx.lineTo(headX + (9 + hatLvl) * scale, headY - 2 * scale);
      ctx.closePath();
      ctx.fill();
      if (hatLvl >= 1) {
        ctx.strokeStyle = hatLvl >= 2 ? '#ffd54f' : '#ce93d8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(headX - 8 * scale, headY - 3 * scale);
        ctx.lineTo(headX + 8 * scale, headY - 3 * scale);
        ctx.stroke();
      }
      if (hatLvl >= 3) {
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.arc(headX - dir * 2 * scale, headY - (19 + hatLvl * 2.2) * scale, 2.6 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (u.type === 'swordwrath') {
      const helmLvl = upg.sword_helmet !== undefined ? upg.sword_helmet : (u.upgradeLevel || 0);
      if (helmLvl === 1) {
        ctx.strokeStyle = '#e53935';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(headX - 6.5 * scale, headY - 2.5 * scale);
        ctx.lineTo(headX + 6.5 * scale, headY - 2.5 * scale);
        ctx.stroke();
      } else if (helmLvl === 2) {
        ctx.fillStyle = '#90a4ae';
        ctx.strokeStyle = '#37474f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(headX, headY - 1 * scale, 7 * scale, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#e53935';
        ctx.fillRect(headX - 2 * scale, headY - 10 * scale, 4 * scale, 3 * scale);
      } else if (helmLvl >= 3) {
        ctx.fillStyle = '#ffd54f';
        ctx.strokeStyle = '#6d4c00';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(headX, headY - 1 * scale, 7.2 * scale, Math.PI, 0);
        ctx.lineTo(headX + 6 * scale, headY + 2 * scale);
        ctx.lineTo(headX - 6 * scale, headY + 2 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ff3d00';
        ctx.beginPath();
        ctx.moveTo(headX - 4 * scale, headY - 8 * scale);
        ctx.lineTo(headX, headY - 13 * scale);
        ctx.lineTo(headX + 4 * scale, headY - 8 * scale);
        ctx.closePath();
        ctx.fill();
      }
    } else if (u.type === 'archidon') {
      const bowLvl = upg.archidon_bow !== undefined ? upg.archidon_bow : (u.upgradeLevel || 0);
      if (bowLvl === 0) {
        ctx.strokeStyle = accent;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(headX - 6 * scale, headY - 2.5 * scale);
        ctx.lineTo(headX + 6 * scale, headY - 2.5 * scale);
        ctx.stroke();
      } else if (bowLvl === 1 || bowLvl === 2) {
        ctx.strokeStyle = bowLvl === 2 ? '#ffd54f' : accent;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(headX - 6.5 * scale, headY - 2.5 * scale);
        ctx.lineTo(headX + 6.5 * scale, headY - 2.5 * scale);
        ctx.stroke();
        ctx.fillStyle = bowLvl === 2 ? '#ffffff' : '#ffab40';
        ctx.beginPath();
        ctx.moveTo(headX - dir * 5 * scale, headY - 3 * scale);
        ctx.lineTo(headX - dir * 11 * scale, headY - 10 * scale);
        ctx.lineTo(headX - dir * 3 * scale, headY - 6 * scale);
        ctx.closePath();
        ctx.fill();
      } else if (bowLvl >= 3) {
        ctx.fillStyle = '#2e7d32';
        ctx.strokeStyle = '#ffd54f';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(headX, headY - 1.5 * scale, 7.2 * scale, Math.PI * 0.9, 0.1);
        ctx.lineTo(headX - dir * 8 * scale, headY + 1 * scale);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (u.type === 'miner') {
      const bagLvl = upg.miner_bag !== undefined ? upg.miner_bag : (u.upgradeLevel || 0);
      if (bagLvl >= 1) {
        ctx.fillStyle = bagLvl >= 3 ? '#ffd54f' : (bagLvl === 2 ? '#b0bec5' : '#ffb300');
        ctx.strokeStyle = '#37474f';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(headX, headY - 1.5 * scale, 6.8 * scale, Math.PI, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        if (bagLvl >= 3) {
          ctx.fillStyle = '#fff59d';
          ctx.beginPath();
          ctx.arc(headX + dir * 5 * scale, headY - 4.5 * scale, 2.4 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  drawFrontArmAndWeapon(ctx, u, shX, shY, backArm, scale, dir, stride, swing, accent, limbW, bodyColor, isZombie) {
    const upg = u.upg || {};
    let ex, ey, hx, hy;

    if (u.type === 'miner') {
      const pickLvl = upg.miner_pickaxe !== undefined ? upg.miner_pickaxe : (u.upgradeLevel || 0);
      const angle = -1.1 + swing * 2.1;
      ex = shX + dir * Math.cos(angle) * 7.5 * scale;
      ey = shY + Math.sin(angle) * 7.5 * scale;
      hx = ex + dir * Math.cos(angle + 0.35) * 7.5 * scale;
      hy = ey + Math.sin(angle + 0.35) * 7.5 * scale;

      this.drawLimb(ctx, shX, shY, ex, ey, hx, hy, limbW * 0.92, bodyColor);

      const px = hx + dir * Math.cos(angle - 0.3) * (14 + pickLvl * 1.2) * scale;
      const py = hy + Math.sin(angle - 0.3) * (14 + pickLvl * 1.2) * scale;
      ctx.strokeStyle = pickLvl >= 3 ? '#5d4037' : '#795548';
      ctx.lineWidth = 2.6 + pickLvl * 0.3;
      ctx.beginPath();
      ctx.moveTo(hx - dir * 3, hy + 2);
      ctx.lineTo(px, py);
      ctx.stroke();

      const headColor = pickLvl >= 3 ? '#00e5ff' : (pickLvl === 2 ? '#ffd54f' : (pickLvl === 1 ? '#eceff1' : '#90a4ae'));
      ctx.strokeStyle = headColor;
      ctx.lineWidth = 3 + pickLvl * 0.6;
      ctx.beginPath();
      ctx.moveTo(px - dir * (5 + pickLvl), py - (6 + pickLvl));
      ctx.quadraticCurveTo(px + dir * 2, py - 1, px + dir * (6 + pickLvl), py + (5 + pickLvl));
      ctx.stroke();
      if (pickLvl >= 3) {
        ctx.fillStyle = '#e0f7fa';
        ctx.beginPath();
        ctx.arc(px, py, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    if (u.type === 'swordwrath' || u.type === 'minion') {
      const bladeLvl = u.type === 'swordwrath'
        ? (upg.sword_blade !== undefined ? upg.sword_blade : (u.upgradeLevel || 0))
        : 0;
      const slashAng = -0.85 + swing * 2.05;
      ex = shX + dir * Math.cos(slashAng) * 7.5 * scale;
      ey = shY + Math.sin(slashAng) * 7.5 * scale + 2 * scale;
      hx = ex + dir * Math.cos(slashAng + 0.3) * 8 * scale;
      hy = ey + Math.sin(slashAng + 0.3) * 8 * scale;

      this.drawLimb(ctx, shX, shY, ex, ey, hx, hy, limbW * 0.92, bodyColor);

      const bladeLen = (18 + bladeLvl * 3.2) * scale;
      const tipX = hx + dir * Math.cos(slashAng - 0.15) * bladeLen;
      const tipY = hy + Math.sin(slashAng - 0.15) * bladeLen;

      if (bladeLvl >= 1) {
        ctx.strokeStyle = bladeLvl >= 2 ? '#ffd54f' : '#90a4ae';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(hx - dir * 3, hy - 3);
        ctx.lineTo(hx + dir * 3, hy + 3);
        ctx.stroke();
      }

      ctx.strokeStyle = bladeLvl >= 3 ? '#ffd54f' : (bladeLvl === 2 ? '#fff59d' : (bladeLvl === 1 ? '#eceff1' : '#b0bec5'));
      ctx.lineWidth = 2.8 + bladeLvl * 0.7;
      ctx.beginPath();
      ctx.moveTo(hx, hy);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      if (swing > 0.35) {
        ctx.save();
        ctx.strokeStyle = bladeLvl >= 3 ? 'rgba(255, 213, 79, 0.72)' : (bladeLvl >= 2 ? 'rgba(179, 229, 252, 0.6)' : 'rgba(255, 255, 255, 0.5)');
        ctx.lineWidth = 3 + bladeLvl * 0.5;
        ctx.beginPath();
        ctx.arc(shX + dir * 6 * scale, shY + 4 * scale, (25 + bladeLvl * 2) * scale, dir > 0 ? -0.9 : Math.PI - 0.5, dir > 0 ? 0.5 : Math.PI + 0.9);
        ctx.stroke();
        ctx.restore();
      }
      return;
    }

    if (u.type === 'archidon') {
      const bowLvl = upg.archidon_bow !== undefined ? upg.archidon_bow : (u.upgradeLevel || 0);
      ex = shX + dir * 7.5 * scale;
      ey = shY + 0.5 * scale;
      hx = shX + dir * 15 * scale;
      hy = shY - 1 * scale;

      this.drawLimb(ctx, shX, shY, ex, ey, hx, hy, limbW * 0.92, bodyColor);

      ctx.strokeStyle = bowLvl >= 3 ? '#ffd54f' : (bowLvl === 2 ? '#e0f7fa' : (bowLvl === 1 ? '#6d4c41' : '#8d6e63'));
      ctx.lineWidth = 2.4 + bowLvl * 0.45;
      ctx.beginPath();
      ctx.arc(hx - dir * 3 * scale, hy, (11.5 + bowLvl * 1.1) * scale, dir > 0 ? -1.15 : Math.PI - 1.15, dir > 0 ? 1.15 : Math.PI + 1.15);
      ctx.stroke();

      ctx.strokeStyle = bowLvl >= 3 ? 'rgba(255, 238, 88, 0.85)' : 'rgba(255,255,255,0.68)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(hx + dir * 2 * scale, hy - (10.5 + bowLvl) * scale);
      ctx.lineTo(backArm.hx, backArm.hy);
      ctx.lineTo(hx + dir * 2 * scale, hy + (10.5 + bowLvl) * scale);
      ctx.stroke();
      return;
    }

    if (u.type === 'spearton') {
      const weaponLvl = upg.spear_weapon !== undefined ? upg.spear_weapon : (u.upgradeLevel || 0);
      const shieldLvl = upg.spear_shield !== undefined ? upg.spear_shield : (u.shieldUpgrade || 0);

      const sx = backArm.hx;
      const sy = backArm.hy;
      ctx.strokeStyle = weaponLvl >= 3 ? '#ffb300' : (weaponLvl >= 2 ? '#5d4037' : '#795548');
      ctx.lineWidth = 2.8 + weaponLvl * 0.25;
      ctx.beginPath();
      ctx.moveTo(sx - dir * 16 * scale, sy + 2 * scale);
      ctx.lineTo(sx + dir * (29 + weaponLvl * 2) * scale, sy - 3 * scale);
      ctx.stroke();

      if (weaponLvl >= 1) {
        ctx.fillStyle = '#e53935';
        ctx.beginPath();
        ctx.moveTo(sx + dir * (26 + weaponLvl * 2) * scale, sy - 3 * scale);
        ctx.lineTo(sx + dir * (22 + weaponLvl * 2) * scale, sy + 5 * scale);
        ctx.lineTo(sx + dir * (29 + weaponLvl * 2) * scale, sy + 2 * scale);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = u.isGolden || weaponLvl >= 3 ? '#ffd54f' : (weaponLvl >= 2 ? '#fff59d' : '#eceff1');
      const tipStart = sx + dir * (29 + weaponLvl * 2) * scale;
      ctx.beginPath();
      ctx.moveTo(tipStart, sy - (6.5 + weaponLvl * 0.8) * scale);
      ctx.lineTo(tipStart + dir * (11 + weaponLvl * 2) * scale, sy - 3 * scale);
      ctx.lineTo(tipStart, sy + (0.5 + weaponLvl * 0.8) * scale);
      ctx.closePath();
      ctx.fill();

      const blockLift = u.blocking ? -5 * scale : 0;
      ex = shX + dir * 4 * scale;
      ey = shY + 7 * scale + blockLift;
      hx = shX + dir * (u.blocking ? 12 : 9) * scale;
      hy = shY + 5 * scale + blockLift;
      this.drawLimb(ctx, shX, shY, ex, ey, hx, hy, limbW * 0.92, bodyColor);

      const shieldFill = u.isGolden || shieldLvl >= 3
        ? '#ffd54f'
        : (shieldLvl === 2 ? '#b8860b' : (shieldLvl === 1 ? '#546e7a' : '#8d5524'));
      const shieldRim = shieldLvl >= 2 ? '#fff8e1' : (shieldLvl === 1 ? '#cfd8dc' : '#5d3210');
      ctx.fillStyle = shieldFill;
      ctx.strokeStyle = shieldRim;
      ctx.lineWidth = 2 + shieldLvl * 0.4;
      ctx.beginPath();
      ctx.ellipse(hx + dir * 2 * scale, hy + 2 * scale, (6 + shieldLvl * 0.5) * scale, (15 + shieldLvl * 0.8) * scale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (u.type === 'magikill') {
      const staffLvl = upg.magikill_staff !== undefined ? upg.magikill_staff : (u.staffUpgrade || 0);
      const castLift = swing * 8 * scale;
      ex = shX + dir * 7 * scale;
      ey = shY + 5 * scale - castLift * 0.5;
      hx = shX + dir * 13 * scale;
      hy = shY + 2 * scale - castLift;
      this.drawLimb(ctx, shX, shY, ex, ey, hx, hy, limbW * 0.92, bodyColor);

      ctx.strokeStyle = staffLvl >= 3 ? '#ffd54f' : (staffLvl >= 2 ? '#7b1fa2' : '#4e342e');
      ctx.lineWidth = 3 + staffLvl * 0.35;
      ctx.beginPath();
      ctx.moveTo(hx, hy + 18 * scale);
      ctx.lineTo(hx + dir * 3 * scale, hy - (20 + staffLvl * 1.5) * scale);
      ctx.stroke();

      const orbX = hx + dir * 3 * scale;
      const orbY = hy - (22 + staffLvl * 1.5) * scale;
      if (staffLvl >= 2) {
        ctx.strokeStyle = staffLvl >= 3 ? '#40e0ff' : '#ffd54f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(orbX, orbY, (7 + staffLvl * 1.2) * scale, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = staffLvl >= 3 ? '#40e0ff' : (staffLvl >= 1 ? '#e040fb' : '#ab47bc');
      ctx.beginPath();
      ctx.arc(orbX, orbY, (4.5 + staffLvl * 0.8 + swing * 2.5) * scale, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    if (u.type === 'giant' || u.type === 'giant_dead') {
      const giantLvl = u.type === 'giant' ? (upg.giant_growth !== undefined ? upg.giant_growth : (u.upgradeLevel || 0)) : 0;
      const slamAng = -1.25 + swing * 2.2;
      ex = shX + dir * Math.cos(slamAng) * 9 * scale;
      ey = shY + Math.sin(slamAng) * 9 * scale;
      hx = ex + dir * Math.cos(slamAng + 0.25) * 9 * scale;
      hy = ey + Math.sin(slamAng + 0.25) * 9 * scale;
      this.drawLimb(ctx, shX, shY, ex, ey, hx, hy, limbW, bodyColor);

      const clubLen = (23 + giantLvl * 3.2) * scale;
      const cx = hx + dir * Math.cos(slamAng - 0.15) * clubLen;
      const cy = hy + Math.sin(slamAng - 0.15) * clubLen;
      const clubAngle = Math.atan2(cy - hy, cx - hx);

      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(clubAngle);

      ctx.fillStyle = '#4e2e16';
      ctx.fillRect(-3, -3.5, 14, 7);

      ctx.fillStyle = giantLvl >= 3 ? '#263238' : (giantLvl === 2 ? '#4e342e' : '#5d3719');
      ctx.strokeStyle = giantLvl >= 3 ? '#ffd54f' : '#261409';
      ctx.lineWidth = giantLvl >= 3 ? 2.2 : 1.5;
      ctx.beginPath();
      ctx.moveTo(8, -4);
      ctx.lineTo(clubLen, -(7.5 + giantLvl * 1.4));
      ctx.lineTo(clubLen + 5, 0);
      ctx.lineTo(clubLen, (7.5 + giantLvl * 1.4));
      ctx.lineTo(8, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (giantLvl >= 1) {
        ctx.fillStyle = giantLvl >= 3 ? '#ffd54f' : '#78909c';
        ctx.fillRect(clubLen * 0.62, -(6 + giantLvl), 6, (6 + giantLvl) * 2);
      }

      if (giantLvl >= 2) {
        ctx.fillStyle = giantLvl >= 3 ? '#ffd54f' : '#eceff1';
        const spikeH = giantLvl >= 3 ? 7 : 5;
        ctx.beginPath();
        ctx.moveTo(clubLen * 0.72, -(6 + giantLvl));
        ctx.lineTo(clubLen * 0.78, -(6 + giantLvl + spikeH));
        ctx.lineTo(clubLen * 0.86, -(6 + giantLvl));
        ctx.moveTo(clubLen * 0.72, (6 + giantLvl));
        ctx.lineTo(clubLen * 0.78, (6 + giantLvl + spikeH));
        ctx.lineTo(clubLen * 0.86, (6 + giantLvl));
        ctx.moveTo(clubLen + 3, -3);
        ctx.lineTo(clubLen + 11, 0);
        ctx.lineTo(clubLen + 3, 3);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    // Dead / Toxic Dead shambling claws
    ex = shX + dir * (7 + swing * 4) * scale;
    ey = shY + 4 * scale;
    hx = shX + dir * (15 + swing * 7) * scale;
    hy = shY + (2 - swing * 4) * scale;
    this.drawLimb(ctx, shX, shY, ex, ey, hx, hy, limbW * 0.92, bodyColor);
  }

  drawProjectile(ctx, p) {
    // 1. Tapering Luminous Motion Trail for Arrows & Spears in flight
    if (!p.stuck && p.trail && p.trail.length > 1 && (p.type === 'arrow' || p.type === 'spear')) {
      ctx.save();
      ctx.lineCap = 'round';
      const baseColor = p.trailColor || (p.type === 'spear' ? '#ffd54f' : 'rgba(255, 255, 255, 0.7)');
      for (let i = 1; i < p.trail.length; i++) {
        const t = i / p.trail.length;
        ctx.strokeStyle = baseColor;
        ctx.globalAlpha = t * (p.isCastleArrow ? 0.85 : 0.58);
        ctx.lineWidth = (p.isCastleArrow ? 3.8 : (p.type === 'spear' ? 3.4 : 2.2)) * t;
        ctx.beginPath();
        ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
        ctx.lineTo(p.trail[i].x, p.trail[i].y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Projectile Body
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
      if (p.isCastleArrow) {
        ctx.strokeStyle = p.team === 'player' ? '#e0f7fa' : '#ffcdd2';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-12, 0); ctx.lineTo(9, 0);
        ctx.stroke();
        ctx.fillStyle = p.team === 'player' ? '#40e0ff' : '#ff5252';
        ctx.beginPath();
        ctx.moveTo(-12, 0); ctx.lineTo(-16, -3.5); ctx.lineTo(-9, 0); ctx.lineTo(-16, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffd54f';
        ctx.beginPath();
        ctx.moveTo(8, -2.5); ctx.lineTo(14, 0); ctx.lineTo(8, 2.5);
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
    }
    ctx.restore();
  }

  drawMinimap(ctx, canvasW, game) {
    const mw = Math.min(320, canvasW - 24);
    const mh = 38;
    const mx = (canvasW - mw) / 2;
    const my = canvasW < this.canvas.height ? 138 : 12;
    game.minimapRect = { x: mx, y: my, w: mw, h: mh };

    ctx.save();
    const radius = 8;
    ctx.beginPath();
    ctx.moveTo(mx + radius, my);
    ctx.lineTo(mx + mw - radius, my);
    ctx.quadraticCurveTo(mx + mw, my, mx + mw, my + radius);
    ctx.lineTo(mx + mw, my + mh - radius);
    ctx.quadraticCurveTo(mx + mw, my + mh, mx + mw - radius, my + mh);
    ctx.lineTo(mx + radius, my + mh);
    ctx.quadraticCurveTo(mx, my + mh, mx, my + mh - radius);
    ctx.lineTo(mx, my + radius);
    ctx.quadraticCurveTo(mx, my, mx + radius, my);
    ctx.closePath();
    const panel = ctx.createLinearGradient(0, my, 0, my + mh);
    panel.addColorStop(0, 'rgba(31, 42, 55, 0.96)');
    panel.addColorStop(1, 'rgba(12, 19, 28, 0.96)');
    ctx.fillStyle = panel;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 213, 79, 0.82)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#ffe082';
    ctx.font = 'bold 6px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('BATTLEFIELD', mx + 8, my + 9);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#90caf9';
    ctx.fillText('ORDER', mx + mw - 25, my + 9);
    ctx.fillStyle = '#ef9a9a';
    ctx.textAlign = 'left';
    ctx.fillText('CHAOS', mx + 25, my + 9);

    const trackX = mx + 8;
    const trackY = my + 14;
    const trackW = mw - 16;
    const trackH = 17;
    const roundedTrack = () => {
      ctx.beginPath();
      ctx.moveTo(trackX + 5, trackY);
      ctx.lineTo(trackX + trackW - 5, trackY);
      ctx.quadraticCurveTo(trackX + trackW, trackY, trackX + trackW, trackY + 5);
      ctx.lineTo(trackX + trackW, trackY + trackH - 5);
      ctx.quadraticCurveTo(trackX + trackW, trackY + trackH, trackX + trackW - 5, trackY + trackH);
      ctx.lineTo(trackX + 5, trackY + trackH);
      ctx.quadraticCurveTo(trackX, trackY + trackH, trackX, trackY + trackH - 5);
      ctx.lineTo(trackX, trackY + 5);
      ctx.quadraticCurveTo(trackX, trackY, trackX + 5, trackY);
      ctx.closePath();
    };
    roundedTrack();
    const terrain = ctx.createLinearGradient(0, trackY, 0, trackY + trackH);
    terrain.addColorStop(0, '#314338');
    terrain.addColorStop(1, '#1a2928');
    ctx.fillStyle = terrain;
    ctx.fill();
    ctx.save();
    roundedTrack();
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 0.7;
    for (let i = 1; i < 10; i++) {
      const x = trackX + (trackW * i) / 10;
      ctx.beginPath();
      ctx.moveTo(x, trackY + 1);
      ctx.lineTo(x, trackY + trackH - 1);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255, 213, 79, 0.17)';
    const viewX = trackX + (game.cameraX / WORLD_WIDTH) * trackW;
    const viewW = Math.max(2, (this.canvas.width / WORLD_WIDTH) * trackW);
    ctx.fillRect(viewX, trackY + 1, viewW, trackH - 2);
    ctx.strokeStyle = '#fff3c4';
    ctx.lineWidth = 1;
    ctx.strokeRect(viewX, trackY + 1, viewW, trackH - 2);

    for (const m of game.mines) {
      const x = trackX + (m.x / WORLD_WIDTH) * trackW;
      ctx.fillStyle = '#ffd54f';
      ctx.beginPath();
      ctx.arc(x, trackY + trackH / 2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const u of game.units) {
      if (u.dead) continue;
      const x = trackX + (u.x / WORLD_WIDTH) * trackW;
      const y = trackY + trackH / 2;
      ctx.fillStyle = u === game.controlledUnit ? '#fff59d' : (u.team === 'player' ? '#4fc3f7' : '#ff6b68');
      ctx.beginPath();
      ctx.arc(x, y, u === game.controlledUnit ? 2.7 : 2, 0, Math.PI * 2);
      ctx.fill();
      if (u === game.controlledUnit) {
        ctx.strokeStyle = '#fffde7';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
    }

    const drawFort = (x, color) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, trackY + 3);
      ctx.lineTo(x + 3, trackY + 6);
      ctx.lineTo(x + 3, trackY + 13);
      ctx.lineTo(x, trackY + 16);
      ctx.lineTo(x - 3, trackY + 13);
      ctx.lineTo(x - 3, trackY + 6);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f6f1df';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    };
    drawFort(trackX + (game.playerStatue.x / WORLD_WIDTH) * trackW, '#29b6f6');
    drawFort(trackX + (game.enemyStatue.x / WORLD_WIDTH) * trackW, '#ef5350');
    ctx.restore();

    ctx.restore();
  }
}
