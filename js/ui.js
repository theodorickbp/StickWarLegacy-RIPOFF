class GameUI {
  constructor() {
    this.game = null;
    this.toastTimeout = null;
    this.armoryReturnScreen = 'screen-menu';
    this.selectedUpgradeId = 'giant_growth';
    this.selectedCampaignId = SaveSystem.data.unlockedLevel || 1;
    this.spellTrayOpen = false;
  }

  init(game) {
    this.game = game;
    this.buildTrainButtons();
    this.buildSpellButtons();
    this.renderCampaignMap();
    this.renderArmory();
    this.renderTournament();
    this.bindLanEvents();
    this.bindVirtualControls();

    // HOME SCREEN (SS 1)
    document.getElementById('btn-home-play').onclick = () => {
      const best = SaveSystem.data.bestEndlessNight;
      document.getElementById('mode-dayz-sub').textContent =
        best > 0 ? `Rekor Bertahan: Malam ke-${best}` : 'Bertahan dari Gelombang Zombie Tiap Malam';
      document.getElementById('play-mode-modal').classList.remove('hidden');
    };

    document.getElementById('btn-close-mode').onclick = () => {
      document.getElementById('play-mode-modal').classList.add('hidden');
    };

    document.getElementById('btn-home-upgrade').onclick = () => {
      this.openArmory('screen-menu');
    };

    // PLAY MODE CHOICES
    document.getElementById('mode-campaign').onclick = () => {
      document.getElementById('play-mode-modal').classList.add('hidden');
      this.selectedCampaignId = SaveSystem.data.unlockedLevel || 1;
      this.renderCampaignMap();
      this.showScreen('screen-campaign');
    };

    document.getElementById('mode-tournament').onclick = () => {
      document.getElementById('play-mode-modal').classList.add('hidden');
      this.renderTournament();
      this.showScreen('screen-tournament');
    };

    document.getElementById('mode-dayz').onclick = () => {
      document.getElementById('play-mode-modal').classList.add('hidden');
      this.startGame({ mode: 'endless', levelConfig: { name: 'Day-Z (Zombie)', skyTheme: 'blood' } });
    };

    document.getElementById('mode-lan').onclick = () => {
      document.getElementById('play-mode-modal').classList.add('hidden');
      this.openLanLobby();
    };

    // LAN LOBBY BUTTONS
    document.getElementById('btn-lan-host').onclick = async () => {
      this.setLanStatus('Menghubungkan ke server LAN...', '#ffd54f');
      try {
        await LAN.connect();
        LAN.createRoom();
      } catch (err) {
        this.setLanStatus(err.message, '#ff8a80');
      }
    };

    document.getElementById('btn-lan-join').onclick = async () => {
      const code = document.getElementById('input-lan-code').value.trim().toUpperCase();
      if (code.length < 4) {
        this.setLanStatus('Masukkan 4 huruf Kode Room terlebih dahulu!', '#ff8a80');
        return;
      }
      this.setLanStatus(`Bergabung ke Room ${code}...`, '#ffd54f');
      try {
        await LAN.connect();
        LAN.joinRoom(code);
      } catch (err) {
        this.setLanStatus(err.message, '#ff8a80');
      }
    };

    document.getElementById('btn-lan-start').onclick = () => {
      LAN.send({ type: 'start_match' });
      this.startGame({ mode: 'lan', lanRole: 'host', levelConfig: { name: 'LAN PvP (Order vs Chaos)', skyTheme: 'sunset' } });
    };

    document.getElementById('btn-lan-back').onclick = () => {
      LAN.leaveRoom();
      this.showScreen('screen-menu');
    };

    // ARMORY SCREEN (SS 2)
    document.getElementById('btn-armory-ready').onclick = () => {
      if (this.armoryReturnScreen === 'screen-campaign') this.renderCampaignMap();
      else if (this.armoryReturnScreen === 'screen-tournament') this.renderTournament();
      this.showScreen(this.armoryReturnScreen);
    };

    document.getElementById('btn-armory-upgrade').onclick = () => this.performSelectedUpgrade();

    // CAMPAIGN MAP (SS 3)
    document.getElementById('btn-map-main-menu').onclick = () => this.showScreen('screen-menu');
    document.getElementById('btn-map-upgrade').onclick = () => this.openArmory('screen-campaign');
    document.getElementById('btn-map-play').onclick = () => {
      const lvl = CAMPAIGN_LEVELS.find(l => l.id === this.selectedCampaignId) || CAMPAIGN_LEVELS[0];
      this.startGame({ mode: 'campaign', levelConfig: lvl });
    };

    // TOURNAMENT SCREEN
    document.getElementById('btn-tourn-upgrade').onclick = () => this.openArmory('screen-tournament');
    document.getElementById('btn-tourn-play').onclick = () => {
      const roundIdx = Math.min(TOURNAMENT_ROUNDS.length, SaveSystem.data.tournamentRound || 1);
      const rCfg = TOURNAMENT_ROUNDS[roundIdx - 1];
      this.startGame({
        mode: 'tournament',
        levelConfig: { ...rCfg, name: `Turnamen: ${rCfg.label} vs ${rCfg.opponent}` }
      });
    };

    document.querySelectorAll('.btn-back-menu').forEach(btn => {
      btn.onclick = () => {
        this.game.running = false;
        this.showScreen('screen-menu');
      };
    });

    // IN-GAME HUD CONTROLS
    document.getElementById('stance-garrison').onclick = () => this.game.setStance('garrison');
    document.getElementById('stance-defend').onclick = () => this.game.setStance('defend');
    document.getElementById('stance-attack').onclick = () => this.game.setStance('attack');

    document.getElementById('btn-spell-toggle').onclick = () => {
      this.spellTrayOpen = !this.spellTrayOpen;
      document.getElementById('spell-bar').classList.toggle('hidden', !this.spellTrayOpen);
    };

    document.getElementById('btn-pause').onclick = () => {
      if (!this.game.running) return;
      this.game.paused = !this.game.paused;
      document.getElementById('pause-overlay').classList.toggle('hidden', !this.game.paused);
    };

    document.getElementById('btn-resume').onclick = () => {
      this.game.paused = false;
      document.getElementById('pause-overlay').classList.add('hidden');
    };

    document.getElementById('btn-quit-match').onclick = () => {
      this.game.running = false;
      this.game.paused = false;
      if (this.game.mode === 'lan') LAN.leaveRoom();
      document.getElementById('pause-overlay').classList.add('hidden');
      this.returnAfterMatch();
    };

    document.getElementById('btn-mute').onclick = () => {
      SFX.muted = !SFX.muted;
      document.getElementById('btn-mute').textContent = SFX.muted ? '🔇' : '🔊';
    };

    document.getElementById('btn-release-unit').onclick = () => {
      this.game.controlledUnit = null;
      this.updateControlHint(null);
    };

    document.getElementById('btn-result-retry').onclick = () => {
      document.getElementById('result-overlay').classList.add('hidden');
      if (this.game.mode === 'lan') {
        this.openLanLobby();
      } else {
        this.startGame({ mode: this.game.mode, levelConfig: this.game.levelConfig });
      }
    };

    document.getElementById('btn-result-next').onclick = () => {
      document.getElementById('result-overlay').classList.add('hidden');
      this.returnAfterMatch();
    };
  }

  bindVirtualControls() {
    const joy = document.getElementById('v-joystick');
    const knob = document.getElementById('v-knob');
    let joyActive = false;

    const handleJoy = (clientX) => {
      const rect = joy.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const dx = Math.max(-32, Math.min(32, clientX - cx));
      knob.style.transform = `translate(${dx}px, 0px)`;
      this.game.virtualMoveDir = Math.abs(dx) < 6 ? 0 : Math.sign(dx);
    };

    const endJoy = () => {
      joyActive = false;
      knob.style.transform = 'translate(0px, 0px)';
      this.game.virtualMoveDir = 0;
    };

    joy.addEventListener('pointerdown', (e) => { joyActive = true; joy.setPointerCapture(e.pointerId); handleJoy(e.clientX); });
    joy.addEventListener('pointermove', (e) => { if (joyActive) handleJoy(e.clientX); });
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);

    document.getElementById('v-btn-special').onclick = () => this.game.triggerManualSpecial();
    document.getElementById('v-btn-attack').onclick = () => this.game.triggerManualAttack();

    const blockBtn = document.getElementById('v-btn-block');
    blockBtn.addEventListener('pointerdown', () => { this.game.virtualBlock = true; });
    blockBtn.addEventListener('pointerup', () => { this.game.virtualBlock = false; this.game.keys['ShiftLeft'] = false; });
    blockBtn.addEventListener('pointerleave', () => { this.game.virtualBlock = false; this.game.keys['ShiftLeft'] = false; });
  }

  bindLanEvents() {
    LAN.on('room_created', (msg) => {
      document.getElementById('lan-room-code-display').textContent = msg.code;
      document.getElementById('lan-room-box').classList.remove('hidden');
      document.getElementById('btn-lan-start').classList.add('hidden');
      const lanUrl = msg.ips && msg.ips.length ? `http://${msg.ips[0]}:${msg.port}` : window.location.origin;
      this.setLanStatus(`Room ${msg.code} dibuat! Suruh teman buka ${lanUrl} di Wi-Fi sama lalu masukkan kode ${msg.code}.`, '#69f0ae');
    });

    LAN.on('guest_joined', (msg) => {
      document.getElementById('btn-lan-start').classList.remove('hidden');
      this.setLanStatus(`Pemain 2 (Chaos) bergabung ke Room ${msg.code}! Klik MULAI PERTEMPURAN.`, '#ffd54f');
    });

    LAN.on('room_joined', (msg) => {
      this.setLanStatus(`Berhasil gabung Room ${msg.code} sebagai CHAOS (Kanan)! Menunggu Host memulai...`, '#69f0ae');
    });

    LAN.on('match_started', () => {
      this.startGame({ mode: 'lan', lanRole: 'guest', levelConfig: { name: 'LAN PvP (Chaos vs Order)', skyTheme: 'sunset' } });
    });

    LAN.on('state_sync', (msg) => this.game.applyLanStateSnapshot(msg));
    LAN.on('guest_cmd', (msg) => this.game.handleLanGuestCmd(msg));

    LAN.on('match_end', (msg) => {
      if (this.game.mode === 'lan' && this.game.lanRole === 'guest') {
        this.game.ended = true;
        this.game.running = false;
        const win = msg.winner === 'guest';
        if (win) SFX.victory(); else SFX.defeat();
        this.showResult({ victory: win, mode: 'lan', kills: 0, time: msg.time || 0, rewardGems: win ? 100 : 0, rewardPoints: 0 });
      }
    });

    LAN.on('opponent_left', () => {
      this.setLanStatus('Lawan terputus dari Room LAN.', '#ff8a80');
      if (this.game.running && this.game.mode === 'lan') {
        this.game.notify('Lawan terputus dari LAN!', '#ef5350');
      }
    });

    LAN.on('error', (msg) => this.setLanStatus(msg.message || 'Terjadi kesalahan LAN.', '#ff8a80'));
  }

  openLanLobby() {
    document.getElementById('lan-room-box').classList.add('hidden');
    document.getElementById('btn-lan-start').classList.add('hidden');
    this.setLanStatus('Pastikan menjalankan "node server.js" di laptop Host agar bisa main di Wi-Fi / LAN yang sama.', '#e0d3bc');
    this.showScreen('screen-lan');
  }

  setLanStatus(text, color = '#ffd54f') {
    const el = document.getElementById('lan-status');
    el.textContent = text;
    el.style.color = color;
  }

  returnAfterMatch() {
    if (this.game.mode === 'campaign') {
      this.selectedCampaignId = SaveSystem.data.unlockedLevel || 1;
      this.renderCampaignMap();
      this.showScreen('screen-campaign');
    } else if (this.game.mode === 'tournament') {
      this.renderTournament();
      this.showScreen('screen-tournament');
    } else if (this.game.mode === 'lan') {
      this.openLanLobby();
    } else {
      this.showScreen('screen-menu');
    }
  }

  showScreen(id) {
    document.querySelectorAll('.screen').forEach(s => s.classList.add('hidden'));
    document.getElementById(id).classList.remove('hidden');
  }

  openArmory(returnTo) {
    this.armoryReturnScreen = returnTo || 'screen-menu';
    this.renderArmory();
    this.showScreen('screen-armory');
  }

  startGame(options) {
    this.showScreen('screen-game');
    this.spellTrayOpen = false;
    document.getElementById('spell-bar').classList.add('hidden');
    document.getElementById('pause-overlay').classList.add('hidden');
    document.getElementById('result-overlay').classList.add('hidden');
    this.game.startMatch(options);
  }

  renderArmory() {
    const d = SaveSystem.data;
    document.getElementById('armory-points').textContent = d.upgradePoints;

    const layer = document.getElementById('armory-slots-layer');
    layer.innerHTML = '';

    UPGRADE_DEFS.forEach(up => {
      const cur = d.upgrades[up.id] || 0;
      const pct = Math.round((cur / up.maxLevel) * 100);
      const slot = document.createElement('button');
      slot.className = `upg-slot ${this.selectedUpgradeId === up.id ? 'selected' : ''} ${cur >= up.maxLevel ? 'maxed' : ''}`;
      slot.style.left = `${up.x}%`;
      slot.style.top = `${up.y}%`;
      slot.title = `${up.name} (${cur}/${up.maxLevel})`;
      slot.innerHTML = `<div class="upg-fill" style="height:${pct}%"></div>`;
      slot.onclick = () => {
        this.selectedUpgradeId = up.id;
        this.renderArmory();
      };
      layer.appendChild(slot);
    });

    const selected = UPGRADE_DEFS.find(u => u.id === this.selectedUpgradeId) || UPGRADE_DEFS[0];
    const selLvl = d.upgrades[selected.id] || 0;
    document.getElementById('armory-sel-name').textContent = selected.name;
    document.getElementById('armory-sel-desc').textContent = selected.desc;
    document.getElementById('armory-sel-level').textContent =
      selLvl >= selected.maxLevel ? 'MAX' : `Level ${selLvl}/${selected.maxLevel}`;

    const upgBtn = document.getElementById('btn-armory-upgrade');
    upgBtn.disabled = selLvl >= selected.maxLevel || d.upgradePoints <= 0;
    upgBtn.textContent = selLvl >= selected.maxLevel ? 'MAXED' : 'UPGRADE';
  }

  performSelectedUpgrade() {
    const d = SaveSystem.data;
    const selected = UPGRADE_DEFS.find(u => u.id === this.selectedUpgradeId);
    if (!selected) return;
    const cur = d.upgrades[selected.id] || 0;
    if (cur >= selected.maxLevel || d.upgradePoints <= 0) return;

    d.upgradePoints--;
    d.upgrades[selected.id] = cur + 1;
    SaveSystem.save();
    SFX.gold();
    this.renderArmory();
  }

  renderCampaignMap() {
    const d = SaveSystem.data;
    document.getElementById('map-gems').textContent = d.gems;
    document.getElementById('map-points').textContent = d.upgradePoints;

    // Draw brown dotted trail ONLY from completed stage i -> stage i+1
    const pathsLayer = document.getElementById('map-paths-layer');
    if (pathsLayer) {
      pathsLayer.innerHTML = '';
      for (let i = 0; i < CAMPAIGN_LEVELS.length - 1; i++) {
        const fromLvl = CAMPAIGN_LEVELS[i];
        const toLvl = CAMPAIGN_LEVELS[i + 1];
        if (d.completedLevels.includes(fromLvl.id)) {
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          line.setAttribute('x1', (fromLvl.mapX / 100) * 1100);
          line.setAttribute('y1', (fromLvl.mapY / 100) * 620);
          line.setAttribute('x2', (toLvl.mapX / 100) * 1100);
          line.setAttribute('y2', (toLvl.mapY / 100) * 620);
          line.setAttribute('stroke', '#4e3015');
          line.setAttribute('stroke-width', '7');
          line.setAttribute('stroke-dasharray', '2 14');
          line.setAttribute('stroke-linecap', 'round');
          pathsLayer.appendChild(line);
        }
      }
    }

    const layer = document.getElementById('map-nodes-layer');
    layer.innerHTML = '';

    CAMPAIGN_LEVELS.forEach(lvl => {
      const unlocked = lvl.id <= d.unlockedLevel;
      const completed = d.completedLevels.includes(lvl.id);

      const dot = document.createElement('button');
      dot.className = `map-node ${completed ? 'completed' : (unlocked ? 'unlocked' : 'locked')}`;
      dot.style.left = `${lvl.mapX}%`;
      dot.style.top = `${lvl.mapY}%`;
      dot.title = `Stage ${lvl.id}: ${lvl.name}`;
      if (unlocked) {
        dot.onclick = () => {
          this.selectedCampaignId = lvl.id;
          this.renderCampaignMap();
        };
      }
      layer.appendChild(dot);

      if (lvl.id === this.selectedCampaignId) {
        const flag = document.createElement('div');
        flag.className = 'crown-flag';
        flag.style.left = `${lvl.mapX}%`;
        flag.style.top = `${lvl.mapY}%`;
        flag.innerHTML = `<div class="flag-banner">👑</div><div class="flag-pole"></div>`;
        layer.appendChild(flag);
      }
    });

    const curLvl = CAMPAIGN_LEVELS.find(l => l.id === this.selectedCampaignId) || CAMPAIGN_LEVELS[0];
    document.getElementById('map-stage-name').textContent = `Stage ${curLvl.id}: ${curLvl.name} (${curLvl.nation})`;
    document.getElementById('map-stage-desc').textContent = `${curLvl.desc} • Hadiah: +${curLvl.rewardGems} Gems, +${curLvl.rewardPoints} Poin Upgrade`;
  }

  renderTournament() {
    const d = SaveSystem.data;
    const currentRound = d.tournamentRound || 1;
    document.getElementById('tourn-crowns').textContent = d.tournamentCrowns || 0;
    document.getElementById('tourn-gems').textContent = d.gems;

    const grid = document.getElementById('tournament-bracket');
    grid.innerHTML = '';

    TOURNAMENT_ROUNDS.forEach(r => {
      const status = r.round < currentRound ? 'cleared' : (r.round === currentRound ? 'current' : 'locked');
      const card = document.createElement('div');
      card.className = `tourn-card ${status}`;
      card.innerHTML = `
        <div class="camp-badge">${r.label} ${status === 'cleared' ? '✅' : (status === 'current' ? '⚔️ AKTIF' : '🔒')}</div>
        <h3>${r.opponent}</h3>
        <div class="camp-nation">${r.title}</div>
        <p>Patung Musuh: ${r.enemyStatueHp} HP</p>
        <div class="camp-rewards">💎 Hadiah: +${r.rewardGems} Gems</div>
      `;
      grid.appendChild(card);
    });
  }

  buildTrainButtons() {
    const bar = document.getElementById('unit-train-bar');
    bar.innerHTML = '';
    TRAINABLE_UNITS.forEach(type => {
      const def = UNIT_DEFS[type];
      const btn = document.createElement('button');
      btn.className = 'circle-unit-btn';
      btn.id = `train-${type}`;
      btn.title = `${def.name}: ${def.desc} (Pop: ${def.pop})`;
      btn.innerHTML = `
        <span class="cu-icon">${def.icon}</span>
        <span class="cu-cost">${def.cost}</span>
        <span class="cu-badge hidden" id="qbadge-${type}">0</span>
      `;
      btn.onclick = () => this.game.queueUnit(type);
      bar.appendChild(btn);
    });
  }

  buildSpellButtons() {
    const bar = document.getElementById('spell-bar');
    bar.innerHTML = '';
    Object.values(SPELL_DEFS).forEach(sp => {
      const btn = document.createElement('button');
      btn.className = 'circle-spell-btn';
      btn.id = `spell-${sp.id}`;
      btn.title = `${sp.name}: ${sp.desc}`;
      btn.innerHTML = `
        <span class="cs-icon">${sp.icon}</span>
        <span class="cs-cost">💎${sp.cost}</span>
        <span class="cs-cd" id="cd-${sp.id}"></span>
      `;
      btn.onclick = () => this.game.castSpell(sp.id);
      bar.appendChild(btn);
    });
  }

  updateStanceButtons(stance) {
    ['garrison', 'defend', 'attack'].forEach(s => {
      document.getElementById(`stance-${s}`).classList.toggle('active', s === stance);
    });
  }

  updateControlHint(unit) {
    const controls = document.getElementById('floating-unit-controls');
    if (!unit) {
      controls.classList.add('hidden');
      return;
    }
    controls.classList.remove('hidden');
    document.getElementById('control-unit-name').textContent = `${UNIT_DEFS[unit.type].icon} ${UNIT_DEFS[unit.type].name}`;
  }

  showToast(msg, color = '#ffd54f') {
    const el = document.getElementById('game-toast');
    el.textContent = msg;
    el.style.borderColor = color;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  updateHUD(game) {
    document.getElementById('hud-gold').textContent = Math.floor(game.getMyGold());
    document.getElementById('hud-pop').textContent = `${game.getPlayerPop()}/${MAX_POP}`;

    const badge = document.getElementById('hud-phase-badge');
    if (game.mode === 'lan') {
      badge.textContent = game.lanRole === 'host' ? '🌐 LAN: ORDER (P1)' : '🌐 LAN: CHAOS (P2)';
    } else if (game.mode === 'endless') {
      badge.textContent = `🧟 Day-Z • Malam ${game.ai.endlessNight} • Kill ${game.stats.kills}`;
    } else {
      badge.textContent = game.ai ? game.ai.phaseLabel : 'Pertempuran';
    }

    const myGold = game.getMyGold();
    const myPop = game.getPlayerPop();
    const myQueue = game.getMyQueue();

    TRAINABLE_UNITS.forEach(type => {
      const def = UNIT_DEFS[type];
      const btn = document.getElementById(`train-${type}`);
      const canAfford = myGold >= def.cost && myPop + def.pop <= MAX_POP;
      btn.classList.toggle('cant-afford', !canAfford);

      const qCount = myQueue.filter(q => q.type === type).length;
      const qEl = document.getElementById(`qbadge-${type}`);
      qEl.textContent = qCount;
      qEl.classList.toggle('hidden', qCount === 0);
    });

    Object.values(SPELL_DEFS).forEach(sp => {
      const cd = Math.ceil(game.spellCooldowns[sp.id] || 0);
      const cdEl = document.getElementById(`cd-${sp.id}`);
      const btn = document.getElementById(`spell-${sp.id}`);
      cdEl.textContent = cd > 0 ? `${cd}s` : '';
      btn.classList.toggle('on-cd', cd > 0 || SaveSystem.data.gems < sp.cost);
    });
  }

  showResult(info) {
    const overlay = document.getElementById('result-overlay');
    overlay.classList.remove('hidden');
    const title = document.getElementById('result-title');
    title.textContent = info.victory ? '🏆 KEMENANGAN!' : '💀 KALAH!';
    title.style.color = info.victory ? '#ffd54f' : '#ff8a80';

    const mins = Math.floor(info.time / 60);
    const secs = String(info.time % 60).padStart(2, '0');
    document.getElementById('result-stats').innerHTML = `
      <div>⏱️ Waktu Pertempuran: <strong>${mins}:${secs}</strong></div>
      ${info.mode !== 'lan' ? `<div>⚔️ Musuh Dikalahkan: <strong>${info.kills}</strong></div>` : ''}
      ${info.mode === 'endless' ? `<div>🌙 Bertahan Sampai: <strong>Malam ke-${info.endlessNight}</strong></div>` : ''}
      ${info.rewardGems > 0 ? `<div>💎 Hadiah Permata: <strong>+${info.rewardGems}</strong></div>` : ''}
      ${info.rewardPoints > 0 ? `<div>⬆️ Poin Upgrade: <strong>+${info.rewardPoints}</strong></div>` : ''}
    `;
  }
}

window.addEventListener('DOMContentLoaded', () => {
  const canvas = document.getElementById('game-canvas');
  const ui = new GameUI();
  const game = new StickWarGame(canvas, ui);
  ui.init(game);
});
