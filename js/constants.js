const WORLD_WIDTH = 3200;
const GROUND_Y = 470;
const MAX_POP = 50;

const UNIT_DEFS = {
  miner: {
    id: 'miner',
    name: 'Miner',
    role: 'Ekonomi',
    cost: 150,
    pop: 1,
    trainTime: 3.5,
    hp: 65,
    damage: 7,
    range: 34,
    attackSpeed: 1.1,
    speed: 95,
    goldCap: 40,
    mineRate: 12,
    height: 46,
    desc: 'Menambang emas untuk membiayai pasukan. Bisa bertarung ringan saat terdesak.',
    icon: '⛏️'
  },
  swordwrath: {
    id: 'swordwrath',
    name: 'Swordwrath',
    role: 'Infanteri Cepat',
    cost: 125,
    pop: 1,
    trainTime: 3.0,
    hp: 95,
    damage: 14,
    range: 42,
    attackSpeed: 0.65,
    speed: 145,
    height: 48,
    desc: 'Prajurit pedang cepat dan murah. Sangat efektif dalam jumlah banyak.',
    icon: '⚔️'
  },
  archidon: {
    id: 'archidon',
    name: 'Archidon',
    role: 'Pemanah Jarak Jauh',
    cost: 300,
    pop: 1,
    trainTime: 4.5,
    hp: 70,
    damage: 18,
    range: 430,
    attackSpeed: 1.45,
    speed: 112,
    height: 48,
    desc: 'Pemanah akurat jarak jauh. Bisa masuk benteng (Garrison) untuk menembak dari menara.',
    icon: '🏹'
  },
  spearton: {
    id: 'spearton',
    name: 'Spearton',
    role: 'Tank & Phalanx',
    cost: 500,
    pop: 2,
    trainTime: 6.5,
    hp: 270,
    damage: 24,
    range: 64,
    attackSpeed: 1.05,
    speed: 102,
    blockChance: 0.55,
    height: 54,
    desc: 'Prajurit elit bertombak & perisai. Tahan panah dan mampu melempar tombak saat dikontrol.',
    icon: '🛡️'
  },
  magikill: {
    id: 'magikill',
    name: 'Magikill',
    role: 'Penyihir & Summoner',
    cost: 1200,
    pop: 5,
    trainTime: 10.0,
    hp: 135,
    damage: 38,
    range: 320,
    attackSpeed: 2.8,
    speed: 82,
    splashRadius: 95,
    summonCooldown: 9.0,
    maxMinions: 2,
    height: 52,
    desc: 'Menembakkan ledakan sihir area (stun) dan memanggil Minion untuk bertempur.',
    icon: '🔮'
  },
  giant: {
    id: 'giant',
    name: 'Giant',
    role: 'Titan Penghancur',
    cost: 1500,
    pop: 4,
    trainTime: 12.0,
    hp: 680,
    damage: 58,
    range: 92,
    attackSpeed: 2.1,
    speed: 62,
    splashRadius: 110,
    knockback: 180,
    height: 92,
    desc: 'Raksasa dengan gada besar. Serangan area kuat yang menghempaskan barisan musuh.',
    icon: '👹'
  },
  minion: {
    id: 'minion',
    name: 'Minion',
    role: 'Summon',
    cost: 0,
    pop: 0,
    trainTime: 0,
    hp: 55,
    damage: 11,
    range: 36,
    attackSpeed: 0.75,
    speed: 132,
    height: 36,
    desc: 'Prajurit panggilan Magikill.',
    icon: '👤'
  },
  dead: {
    id: 'dead',
    name: 'Dead',
    role: 'Zombie',
    cost: 0,
    pop: 1,
    trainTime: 0,
    hp: 85,
    damage: 13,
    range: 38,
    attackSpeed: 0.9,
    speed: 98,
    height: 46,
    desc: 'Mayat hidup dari Day-Z (Zombie).',
    icon: '🧟'
  },
  toxic_dead: {
    id: 'toxic_dead',
    name: 'Toxic Dead',
    role: 'Ranged Zombie',
    cost: 0,
    pop: 1,
    trainTime: 0,
    hp: 75,
    damage: 16,
    range: 340,
    attackSpeed: 1.7,
    speed: 86,
    height: 46,
    desc: 'Melontarkan racun jarak jauh.',
    icon: '☣️'
  },
  giant_dead: {
    id: 'giant_dead',
    name: 'Giant Dead',
    role: 'Boss Zombie',
    cost: 0,
    pop: 3,
    trainTime: 0,
    hp: 560,
    damage: 48,
    range: 88,
    attackSpeed: 2.2,
    speed: 56,
    splashRadius: 95,
    knockback: 150,
    height: 88,
    desc: 'Raksasa mayat hidup yang sangat tangguh.',
    icon: '💀'
  }
};

const TRAINABLE_UNITS = ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'];

const SPELL_DEFS = {
  miner_hustle: {
    id: 'miner_hustle',
    name: 'Miner Hustle',
    cost: 60,
    cooldown: 22,
    duration: 20,
    icon: '⚡',
    desc: 'Miner menambang & berlari +65% lebih cepat selama 20 detik.'
  },
  swordwrath_rage: {
    id: 'swordwrath_rage',
    name: 'Swordwrath Rage',
    cost: 80,
    cooldown: 25,
    duration: 15,
    icon: '🔥',
    desc: 'Swordwrath menyerang & bergerak +55% lebih cepat selama 15 detik.'
  },
  arrow_rain: {
    id: 'arrow_rain',
    name: 'Arrow Rain',
    cost: 120,
    cooldown: 30,
    duration: 4,
    icon: '🌧️',
    desc: 'Menghujani garis depan musuh dengan puluhan panah tajam.'
  },
  healing_ward: {
    id: 'healing_ward',
    name: 'Healing Ward',
    cost: 100,
    cooldown: 28,
    duration: 8,
    icon: '💚',
    desc: 'Memulihkan HP seluruh pasukan Order secara bertahap.'
  },
  golden_spearton: {
    id: 'golden_spearton',
    name: 'Golden Spearton',
    cost: 180,
    cooldown: 35,
    duration: 0,
    icon: '👑',
    desc: 'Memanggil 1 Golden Spearton elit dengan HP & damage ekstra.'
  }
};

// 14 Authentic Stick War: Legacy Armory Upgrade Slots positioned around Statue & Units
const UPGRADE_DEFS = [
  // Statue (3 slots on left side of statue)
  { id: 'statue_crown', name: 'Statue Crown', maxLevel: 3, x: 25.5, y: 25, desc: '+15% Emas awal pertempuran & +250 HP Patung Order per upgrade.' },
  { id: 'statue_hp', name: 'Statue Fortification', maxLevel: 3, x: 25.5, y: 37.5, desc: '+450 Max HP Patung Order per upgrade.' },
  { id: 'castle_archidon', name: 'Castle Archidon', maxLevel: 3, x: 25.5, y: 50, desc: '+1 Pemanah Menara Patung & +20% damage panah benteng per upgrade.' },

  // Miner (2 slots: Pickaxe & Bag)
  { id: 'miner_pickaxe', name: 'Miner Pickaxe', maxLevel: 3, x: 25.5, y: 74, desc: '+25% kecepatan menambang emas Miner per upgrade.' },
  { id: 'miner_bag', name: 'Miner Bag', maxLevel: 3, x: 31.5, y: 82, desc: '+20 kapasitas karung emas & +12% kecepatan jalan Miner per upgrade.' },

  // Swordwrath (2 slots: Helmet & Sword)
  { id: 'sword_helmet', name: 'Swordwrath Helmet', maxLevel: 3, x: 34.5, y: 69, desc: '+20% Max HP Swordwrath per upgrade.' },
  { id: 'sword_blade', name: 'Swordwrath Sword', maxLevel: 3, x: 39.5, y: 82, desc: '+20% damage pedang & +10% kecepatan serang Swordwrath per upgrade.' },

  // Archidon (1 slot: Bow)
  { id: 'archidon_bow', name: 'Archidon Bow', maxLevel: 3, x: 47.5, y: 82, desc: '+20% damage panah & +12% jarak tembak Archidon per upgrade.' },

  // Spearton (3 slots: Helmet, Shield, Spear)
  { id: 'spear_helmet', name: 'Spearton Helmet', maxLevel: 3, x: 51, y: 69, desc: '+22% Max HP Spearton per upgrade.' },
  { id: 'spear_shield', name: 'Spearton Shield', maxLevel: 3, x: 51.8, y: 82, desc: '+12% ketahanan blokir panah & serangan musuh per upgrade.' },
  { id: 'spear_weapon', name: 'Spearton Spear', maxLevel: 3, x: 57.5, y: 82, desc: '+20% damage tombak & Spear Throw per upgrade.' },

  // Magikill (2 slots: Minion Hat & Staff)
  { id: 'magikill_hat', name: 'Magikill Minion', maxLevel: 3, x: 60.5, y: 69, desc: '+1 batas Minion & +25% Max HP Minion per upgrade.' },
  { id: 'magikill_staff', name: 'Magikill Staff', maxLevel: 3, x: 66.5, y: 82, desc: '+25% damage ledakan sihir area & durasi stun per upgrade.' },

  // Giant (1 slot: Giant Growth)
  { id: 'giant_growth', name: 'Giant Growth', maxLevel: 3, x: 75.5, y: 69, desc: '+30% Giant health & +20% damage gada per upgrade.' }
];

// 8 Inamorta Campaign Stages following the dotted map path (matching Screenshot 3)
const CAMPAIGN_LEVELS = [
  {
    id: 1,
    name: 'Order Outpost',
    nation: 'Rebel Ambush',
    desc: 'Serangan penyergapan pertama! Latih Miner dan Swordwrath untuk menghancurkan musuh.',
    enemyStatueHp: 1200,
    enemyStartGold: 350,
    enemyGoldBonus: 0.75,
    allowedEnemyUnits: ['miner', 'swordwrath'],
    rewardPoints: 2,
    rewardGems: 80,
    skyTheme: 'day',
    mapX: 83.5, mapY: 41.5
  },
  {
    id: 2,
    name: 'Archidons',
    nation: 'Bangsa Archidon',
    desc: 'Bangsa pemanah menguasai dataran tinggi. Gunakan Garrison atau serbu cepat!',
    enemyStatueHp: 1550,
    enemyStartGold: 480,
    enemyGoldBonus: 0.88,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon'],
    preferredUnit: 'archidon',
    rewardPoints: 2,
    rewardGems: 100,
    skyTheme: 'sunset',
    mapX: 70.0, mapY: 29.0
  },
  {
    id: 3,
    name: 'Swordwrath',
    nation: 'Bangsa Swordwrath',
    desc: 'Gelombang Swordwrath menyerbu tanpa henti. Pertahankan garis depanmu!',
    enemyStatueHp: 1900,
    enemyStartGold: 620,
    enemyGoldBonus: 0.98,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon'],
    preferredUnit: 'swordwrath',
    rewardPoints: 2,
    rewardGems: 130,
    skyTheme: 'day',
    mapX: 67.2, mapY: 42.5
  },
  {
    id: 4,
    name: 'Speartons',
    nation: 'Bangsa Spearton',
    desc: 'Barisan perisai Spearton menahan panah. Gabungkan Spearton & Archidon!',
    enemyStatueHp: 2350,
    enemyStartGold: 780,
    enemyGoldBonus: 1.08,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton'],
    preferredUnit: 'spearton',
    rewardPoints: 2,
    rewardGems: 160,
    skyTheme: 'dusk',
    mapX: 63.5, mapY: 60.0
  },
  {
    id: 5,
    name: 'Magikill',
    nation: 'Bangsa Magikill',
    desc: 'Penyihir Magikill memanggil Minion & melontarkan ledakan stun area.',
    enemyStatueHp: 2700,
    enemyStartGold: 950,
    enemyGoldBonus: 1.15,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill'],
    preferredUnit: 'magikill',
    rewardPoints: 3,
    rewardGems: 200,
    skyTheme: 'night',
    mapX: 53.0, mapY: 49.0
  },
  {
    id: 6,
    name: 'Pertland',
    nation: 'Aliansi Selatan',
    desc: 'Gabungan pasukan Spearton & Archidon menjaga pelabuhan selatan Pertland.',
    enemyStatueHp: 3000,
    enemyStartGold: 1100,
    enemyGoldBonus: 1.22,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill'],
    preferredUnit: 'spearton',
    rewardPoints: 3,
    rewardGems: 230,
    skyTheme: 'sunset',
    mapX: 60.8, mapY: 75.5
  },
  {
    id: 7,
    name: 'Westwind',
    nation: 'Legiun Barat',
    desc: 'Raksasa Giant pertama muncul memimpin pasukan Barat yang perkasa!',
    enemyStatueHp: 3400,
    enemyStartGold: 1250,
    enemyGoldBonus: 1.28,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'],
    preferredUnit: 'giant',
    rewardPoints: 3,
    rewardGems: 270,
    skyTheme: 'dusk',
    mapX: 36.2, mapY: 52.0
  },
  {
    id: 8,
    name: "No Man's Land",
    nation: 'Chaos Empire (Final)',
    desc: 'Pertempuran puncak memperebutkan tahta Inamorta melawan seluruh pasukan Chaos!',
    enemyStatueHp: 4200,
    enemyStartGold: 1500,
    enemyGoldBonus: 1.38,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'],
    preferredUnit: 'giant',
    rewardPoints: 4,
    rewardGems: 380,
    skyTheme: 'blood',
    mapX: 42.0, mapY: 33.5
  }
];

const TOURNAMENT_ROUNDS = [
  {
    round: 1,
    label: 'Perempat Final',
    opponent: 'Baron Ironblade',
    title: 'Komandan Swordwrath',
    enemyStatueHp: 1900,
    enemyStartGold: 620,
    enemyGoldBonus: 0.95,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon'],
    preferredUnit: 'swordwrath',
    skyTheme: 'day',
    rewardGems: 90
  },
  {
    round: 2,
    label: 'Semi Final',
    opponent: 'Jenderal Kytchu',
    title: 'Master Archidon & Spearton',
    enemyStatueHp: 2650,
    enemyStartGold: 900,
    enemyGoldBonus: 1.15,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton'],
    preferredUnit: 'spearton',
    skyTheme: 'dusk',
    rewardGems: 140
  },
  {
    round: 3,
    label: 'Grand Final',
    opponent: 'Kaisar Inamorta',
    title: 'Juara Bertahan Turnamen',
    enemyStatueHp: 3800,
    enemyStartGold: 1350,
    enemyGoldBonus: 1.32,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'],
    preferredUnit: 'giant',
    skyTheme: 'blood',
    rewardGems: 260
  }
];
