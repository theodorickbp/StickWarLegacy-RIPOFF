const STORAGE_KEY = 'perang_stickman_save_v2';

const DEFAULT_UPGRADES = {
  statue_crown: 0,
  statue_hp: 0,
  castle_archidon: 0,
  miner_pickaxe: 0,
  miner_bag: 0,
  sword_helmet: 0,
  sword_blade: 0,
  archidon_bow: 0,
  spear_helmet: 0,
  spear_shield: 0,
  spear_weapon: 0,
  magikill_hat: 0,
  magikill_staff: 0,
  giant_growth: 0
};

const DEFAULT_SAVE = {
  unlockedLevel: 1,
  completedLevels: [],
  gems: 250,
  upgradePoints: 2,
  upgrades: { ...DEFAULT_UPGRADES },
  bestEndlessNight: 0,
  tournamentRound: 1,
  tournamentCrowns: 0,
  wins: 0
};

const SaveSystem = {
  data: null,

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = {
          ...DEFAULT_SAVE,
          ...parsed,
          upgrades: { ...DEFAULT_UPGRADES, ...(parsed.upgrades || {}) }
        };
      } else {
        this.data = JSON.parse(JSON.stringify(DEFAULT_SAVE));
      }
    } catch (e) {
      this.data = JSON.parse(JSON.stringify(DEFAULT_SAVE));
    }
    return this.data;
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch (e) {}
  },

  isCampaignComplete() {
    if (!Array.isArray(this.data.completedLevels) || typeof CAMPAIGN_LEVELS === 'undefined') return false;
    return CAMPAIGN_LEVELS.every(level => this.data.completedLevels.includes(level.id));
  },

  reset() {
    this.data = JSON.parse(JSON.stringify(DEFAULT_SAVE));
    this.save();
  }
};

SaveSystem.load();
