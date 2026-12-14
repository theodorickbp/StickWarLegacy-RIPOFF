const WORLD_WIDTH = 3200;
const GROUND_Y = 470;
const MAX_POP = 50;

// Authentic Stick War: Legacy Unit Definitions (exact gold cost, pop, training time, and combat roles)
const UNIT_DEFS = {
  miner: {
    id: 'miner',
    name: 'Miner',
    role: 'Ekonomi',
    cost: 150,
    pop: 1,
    trainTime: 5.0,
    hp: 100,
    damage: 7,
    range: 34,
    attackSpeed: 1.0,
    speed: 96,
    goldCap: 40,
    mineRate: 13,
    height: 46,
    desc: 'Menambang emas untuk membiayai pasukan. Maksimal 2 Miner per bongkahan emas.',
    icon: '⛏️'
  },
  swordwrath: {
    id: 'swordwrath',
    name: 'Swordwrath',
    role: 'Infanteri Cepat',
    cost: 125,
    pop: 1,
    trainTime: 5.0,
    hp: 110,
    damage: 15,
    range: 42,
    attackSpeed: 0.65,
    speed: 148,
    height: 48,
    desc: 'Prajurit pedang cepat dan murah. Bisa melompat menyerang & memblokir saat dikontrol.',
    icon: '⚔️'
  },
  archidon: {
    id: 'archidon',
    name: 'Archidon',
    role: 'Pemanah Jarak Jauh',
    cost: 300,
    pop: 1,
    trainTime: 7.0,
    hp: 70,
    damage: 19,
    range: 440,
    attackSpeed: 1.45,
    speed: 112,
    height: 48,
    desc: 'Pemanah jarak jauh akurat (Headshot 1.5x). Bisa masuk benteng (Garrison).',
    icon: '🏹'
  },
  spearton: {
    id: 'spearton',
    name: 'Spearton',
    role: 'Tank & Phalanx',
    cost: 500,
    pop: 2,
    trainTime: 12.0,
    hp: 440,
    damage: 25,
    range: 64,
    attackSpeed: 1.05,
    speed: 102,
    blockChance: 0.58,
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
    trainTime: 20.0,
    hp: 180,
    damage: 42,
    range: 325,
    attackSpeed: 2.7,
    speed: 82,
    splashRadius: 98,
    summonCooldown: 9.0,
    maxMinions: 2,
    height: 52,
    desc: 'Menembakkan ledakan sihir area (stun) dan memanggil 2 Minion (hingga 5 dengan upgrade).',
    icon: '🔮'
  },
  giant: {
    id: 'giant',
    name: 'Giant',
    role: 'Titan Penghancur',
    cost: 1500,
    pop: 4,
    trainTime: 20.0,
    hp: 1100,
    damage: 64,
    range: 94,
    attackSpeed: 2.15,
    speed: 62,
    splashRadius: 115,
    knockback: 185,
    height: 92,
    desc: 'Raksasa dengan gada besar. Serangan area kuat yang menghempaskan dan men-stun barisan musuh.',
    icon: '👹'
  },
  minion: {
    id: 'minion',
    name: 'Minion',
    role: 'Summon',
    cost: 0,
    pop: 0,
    trainTime: 0,
    hp: 65,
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
    hp: 95,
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
    hp: 80,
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
    hp: 680,
    damage: 52,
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

// 14 Authentic Stick War: Legacy Armory Upgrade Slots (Cleanly Placed Outside & Below Units with Clear Icons/Labels)
const UPGRADE_DEFS = [
  // Statue (3 slots cleanly stacked to the LEFT of the Statue)
  { id: 'statue_crown', unit: 'Patung', shortLabel: 'Crown', icon: '👑', name: 'Statue Crown', maxLevel: 3, x: 9.0, y: 27, desc: '+15% Emas awal, +250 HP Patung & +1 Spearton bantuan darurat per upgrade.' },
  { id: 'statue_hp', unit: 'Patung', shortLabel: 'HP Patung', icon: '🏛️', name: 'Statue Fortification', maxLevel: 3, x: 9.0, y: 40, desc: '+450 Max HP Patung & +1 Swordwrath bantuan darurat per upgrade.' },
  { id: 'castle_archidon', unit: 'Patung', shortLabel: 'Menara', icon: '🏹', name: 'Castle Archidon', maxLevel: 3, x: 9.0, y: 53, desc: '+1 Pemanah Menara Patung, +20% damage panah benteng & +1 Miner bantuan.' },

  // Miner (2 slots cleanly BELOW Miner pedestal at x=15.9%)
  { id: 'miner_pickaxe', unit: 'Miner', shortLabel: 'Pickaxe', icon: '⛏️', name: 'Miner Pickaxe', maxLevel: 3, x: 12.6, y: 89.5, desc: '+25% kecepatan menambang emas Miner per upgrade.' },
  { id: 'miner_bag', unit: 'Miner', shortLabel: 'Karung', icon: '🎒', name: 'Miner Bag', maxLevel: 3, x: 19.2, y: 89.5, desc: '+20 kapasitas karung emas & +12% kecepatan jalan Miner per upgrade.' },

  // Swordwrath (2 slots cleanly BELOW Swordwrath pedestal at x=29.5%)
  { id: 'sword_helmet', unit: 'Swordwrath', shortLabel: 'Helm', icon: '🪖', name: 'Swordwrath Helmet', maxLevel: 3, x: 26.2, y: 89.5, desc: '+20% Max HP Swordwrath per upgrade.' },
  { id: 'sword_blade', unit: 'Swordwrath', shortLabel: 'Pedang', icon: '⚔️', name: 'Swordwrath Sword', maxLevel: 3, x: 32.8, y: 89.5, desc: '+20% damage pedang & +10% kecepatan serang Swordwrath per upgrade.' },

  // Archidon (1 slot cleanly BELOW Archidon pedestal at x=42.3%)
  { id: 'archidon_bow', unit: 'Archidon', shortLabel: 'Busur', icon: '🏹', name: 'Archidon Bow', maxLevel: 3, x: 42.3, y: 89.5, desc: '+20% damage panah & +12% jarak tembak Archidon per upgrade.' },

  // Spearton (3 slots cleanly BELOW Spearton pedestal at x=55.9%)
  { id: 'spear_helmet', unit: 'Spearton', shortLabel: 'Helm', icon: '🪖', name: 'Spearton Helmet', maxLevel: 3, x: 49.6, y: 89.5, desc: '+22% Max HP Spearton per upgrade.' },
  { id: 'spear_shield', unit: 'Spearton', shortLabel: 'Perisai', icon: '🛡️', name: 'Spearton Shield', maxLevel: 3, x: 55.9, y: 89.5, desc: '+12% ketahanan blokir panah & serangan musuh per upgrade.' },
  { id: 'spear_weapon', unit: 'Spearton', shortLabel: 'Tombak', icon: '🔱', name: 'Spearton Spear', maxLevel: 3, x: 62.2, y: 89.5, desc: '+20% damage tombak & Spear Throw per upgrade.' },

  // Magikill (2 slots cleanly BELOW Magikill pedestal at x=70.0%)
  { id: 'magikill_hat', unit: 'Magikill', shortLabel: 'Minion', icon: '🎩', name: 'Magikill Minion', maxLevel: 3, x: 68.8, y: 89.5, desc: '+1 batas Minion & +25% Max HP Minion per upgrade.' },
  { id: 'magikill_staff', unit: 'Magikill', shortLabel: 'Tongkat', icon: '🔮', name: 'Magikill Staff', maxLevel: 3, x: 75.4, y: 89.5, desc: '+25% damage ledakan sihir area & durasi stun per upgrade.' },

  // Giant (1 slot cleanly BELOW Giant pedestal at x=85.9%)
  { id: 'giant_growth', unit: 'Giant', shortLabel: 'Gada/HP', icon: '💪', name: 'Giant Growth', maxLevel: 3, x: 85.9, y: 89.5, desc: '+30% Giant health & +20% damage gada kayu per upgrade.' }
];

// 10 Authentic Inamorta Territory Campaign Stages (berakhir di Desert, komposisi pasukan & ekonomi emas adil)
const CAMPAIGN_LEVELS = [
  {
    id: 1,
    name: 'Order Outpost',
    nation: 'Perbatasan Order',
    enemyLabel: 'Swordwrath',
    desc: 'Serangan pertama di perbatasan Order! Bangun ekonomi Miner dan serbu dengan Swordwrath.',
    enemyStatueHp: 1300,
    enemyStartGold: 420,
    enemyGoldBonus: 0.78,
    allowedEnemyUnits: ['miner', 'swordwrath'],
    preferredUnit: 'swordwrath',
    rewardPoints: 2,
    rewardGems: 80,
    skyTheme: 'day',
    mapX: 85.0, mapY: 43.0,
    regionId: 'region-order'
  },
  {
    id: 2,
    name: 'Archidons',
    nation: 'Bangsa Archidon',
    enemyLabel: 'Mayoritas Archidon (Pemanah)',
    desc: 'Wilayah pemanah Archidon! Musuh mengandalkan hujan panah jarak jauh. Manfaatkan Garrison & serbu cepat.',
    enemyStatueHp: 1650,
    enemyStartGold: 500,
    enemyGoldBonus: 0.88,
    allowedEnemyUnits: ['miner', 'archidon'],
    preferredUnit: 'archidon',
    rewardPoints: 2,
    rewardGems: 100,
    skyTheme: 'sunset',
    mapX: 73.5, mapY: 27.5,
    regionId: 'region-archidons'
  },
  {
    id: 3,
    name: 'Swordwrath',
    nation: 'Bangsa Swordwrath',
    enemyLabel: 'Pasukan Swordwrath',
    desc: 'Wilayah Swordwrath yang menyerbu cepat tanpa henti! Siapkan barisan depan yang kuat.',
    enemyStatueHp: 1950,
    enemyStartGold: 520,
    enemyGoldBonus: 0.94,
    allowedEnemyUnits: ['miner', 'swordwrath'],
    preferredUnit: 'swordwrath',
    rewardPoints: 2,
    rewardGems: 130,
    skyTheme: 'day',
    mapX: 69.0, mapY: 41.0,
    regionId: 'region-swordwrath'
  },
  {
    id: 4,
    name: 'Speartons',
    nation: 'Bangsa Spearton',
    enemyLabel: 'Legiun Spearton',
    desc: 'Wilayah Spearton dengan perisai baja penahan panah. Bangun ekonomi kuat untuk menembus phalanx mereka!',
    enemyStatueHp: 2300,
    enemyStartGold: 560,
    enemyGoldBonus: 1.0,
    allowedEnemyUnits: ['miner', 'spearton'],
    preferredUnit: 'spearton',
    rewardPoints: 2,
    rewardGems: 160,
    skyTheme: 'dusk',
    mapX: 66.5, mapY: 57.5,
    regionId: 'region-speartons'
  },
  {
    id: 5,
    name: 'Magikill',
    nation: 'Bangsa Magikill',
    enemyLabel: 'Penyihir Magikill & Minion',
    desc: 'Wilayah penyihir Magikill! Mereka menambang emas untuk memanggil Magikill berledakan stun & Minion.',
    enemyStatueHp: 2600,
    enemyStartGold: 620,
    enemyGoldBonus: 1.05,
    allowedEnemyUnits: ['miner', 'magikill'],
    preferredUnit: 'magikill',
    rewardPoints: 3,
    rewardGems: 200,
    skyTheme: 'night',
    mapX: 52.5, mapY: 48.0,
    regionId: 'region-magikill'
  },
  {
    id: 6,
    name: 'Pertland',
    nation: 'Aliansi Pertland',
    enemyLabel: 'Swordwrath + Archidon',
    desc: 'Bebaskan Pertland! Musuh menggabungkan serangan cepat Swordwrath dan tembakan panah Archidon.',
    enemyStatueHp: 2850,
    enemyStartGold: 580,
    enemyGoldBonus: 1.08,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon'],
    preferredUnit: 'archidon',
    rewardPoints: 3,
    rewardGems: 230,
    skyTheme: 'sunset',
    mapX: 59.5, mapY: 75.5,
    regionId: 'region-pertland'
  },
  {
    id: 7,
    name: 'Westwind',
    nation: 'Aliansi Westwind',
    enemyLabel: 'Magikill + Archidon',
    desc: 'Bebaskan Westwind! Pemanah Archidon melindungi penyihir Magikill dari barisan belakang.',
    enemyStatueHp: 3150,
    enemyStartGold: 620,
    enemyGoldBonus: 1.12,
    allowedEnemyUnits: ['miner', 'archidon', 'magikill'],
    preferredUnit: 'magikill',
    rewardPoints: 3,
    rewardGems: 270,
    skyTheme: 'dusk',
    mapX: 35.5, mapY: 51.0,
    regionId: 'region-westwind'
  },
  {
    id: 8,
    name: "No Man's Land",
    nation: 'Tanah Tak Bertuan',
    enemyLabel: 'Pasukan Giant',
    desc: 'Wilayah para Giant! Musuh mengumpulkan emas tambang untuk melatih raksasa Giant penghancur barisan.',
    enemyStatueHp: 3500,
    enemyStartGold: 650,
    enemyGoldBonus: 1.15,
    allowedEnemyUnits: ['miner', 'giant'],
    preferredUnit: 'giant',
    rewardPoints: 3,
    rewardGems: 320,
    skyTheme: 'night',
    mapX: 43.0, mapY: 32.5,
    regionId: 'region-nomansland'
  },
  {
    id: 9,
    name: 'Ice Hills',
    nation: 'Klan Bukit Es',
    enemyLabel: 'Semua Unit (Campuran)',
    desc: 'Benteng bersalju di utara! Semua jenis pasukan musuh bersatu mempertahankan Ice Hills.',
    enemyStatueHp: 3900,
    enemyStartGold: 680,
    enemyGoldBonus: 1.18,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'],
    preferredUnit: 'spearton',
    rewardPoints: 4,
    rewardGems: 380,
    skyTheme: 'dusk',
    mapX: 48.0, mapY: 16.5,
    regionId: 'region-icehills'
  },
  {
    id: 10,
    name: 'Desert',
    nation: 'Final Boss: Kekaisaran Gurun',
    enemyLabel: 'Semua Unit Elit (Final Stage)',
    desc: 'Pertempuran terakhir di Gurun Inamorta! Taklukkan seluruh gabungan pasukan musuh untuk menang!',
    enemyStatueHp: 4500,
    enemyStartGold: 740,
    enemyGoldBonus: 1.24,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'],
    preferredUnit: 'giant',
    rewardPoints: 5,
    rewardGems: 500,
    skyTheme: 'blood',
    mapX: 28.0, mapY: 18.0,
    regionId: 'region-desert'
  }
];

const TOURNAMENT_ROUNDS = [
  {
    round: 1,
    label: 'Perempat Final',
    opponent: 'Baron Ironblade',
    title: 'Komandan Swordwrath & Archidon',
    enemyStatueHp: 1900,
    enemyStartGold: 520,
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
    enemyStartGold: 600,
    enemyGoldBonus: 1.08,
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
    enemyStartGold: 700,
    enemyGoldBonus: 1.2,
    allowedEnemyUnits: ['miner', 'swordwrath', 'archidon', 'spearton', 'magikill', 'giant'],
    preferredUnit: 'giant',
    skyTheme: 'blood',
    rewardGems: 260
  }
];
