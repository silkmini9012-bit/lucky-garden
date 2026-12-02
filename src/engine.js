/* ============================================================
   운빨성좌 — LUCKY CONSTELLATION
   Pure game engine. No DOM, no audio. Safe for headless sims.
   ============================================================ */
var LuckRPG = (function () {
  'use strict';

  var RARITY = [
    { name: '일반', color: '#a9bfd8', mult: 1.0, weight: 58, glow: 'rgba(150,175,210,.8)' },
    { name: '희귀', color: '#5fd3ff', mult: 1.8, weight: 27, glow: 'rgba(95,211,255,.85)' },
    { name: '영웅', color: '#b98cff', mult: 3.2, weight: 11, glow: 'rgba(185,140,255,.9)' },
    { name: '전설', color: '#ffc35c', mult: 6.0, weight: 3.2, glow: 'rgba(255,195,92,.95)' },
    { name: '기적', color: '#ff5fa8', mult: 11.0, weight: 0.8, glow: 'rgba(255,95,168,.95)' }
  ];

  var TYPES = [
    { name: '별빛 새', elem: '질서', tend: 0, atk: 8.0, cd: 0.95, color: '#ffd76a', glyph: 'star', role: '광선', desc: '가장 밝은 별의 노래. 한 마리에게 강하게 꽂힌다.' },
    { name: '번개 고양이', elem: '폭풍', tend: 1, atk: 5.4, cd: 0.72, color: '#7bb3ff', glyph: 'bolt', role: '연쇄', desc: '번개가 세 마리에게 튄다.' },
    { name: '서리 나비', elem: '폭풍', tend: 1, atk: 4.6, cd: 0.80, color: '#8ff0ff', glyph: 'snow', role: '빙결', desc: '날갯짓에 맞은 재앙이 느려진다.' },
    { name: '불꽃 여우', elem: '생명', tend: 2, atk: 7.6, cd: 1.15, color: '#ff8a5c', glyph: 'flame', role: '폭발', desc: '꼬리불이 터져 주변을 함께 태운다.' },
    { name: '물방울 두꺼비', elem: '생명', tend: 2, atk: 3.8, cd: 1.00, color: '#5cd6c0', glyph: 'drop', role: '치유', desc: '공격할 때마다 생명의 나무를 회복한다.' },
    { name: '달빛 사슴', elem: '심연', tend: 3, atk: 10.5, cd: 1.35, color: '#c07bff', glyph: 'moon', role: '흡혈', desc: '큰 피해. 준 피해만큼 나무가 회복된다.' },
    { name: '수호 거북', elem: '질서', tend: 0, atk: 3.2, cd: 1.25, color: '#a9c8ff', glyph: 'shield', role: '수호', desc: '주기적으로 나무에 보호막을 두른다.' },
    { name: '그림자 늑대', elem: '심연', tend: 3, atk: 6.2, cd: 1.05, color: '#ff9edb', glyph: 'nova', role: '격려', desc: '모든 정령의 치명타 확률을 높인다.' }
  ];

  var TEND_NAME = ['질서', '폭풍', '생명', '심연'];
  var TEND_COLOR = ['#ffd76a', '#7bb3ff', '#5cd6c0', '#c07bff'];

  var STAGES = [
    { name: '새벽 정원', sub: '첫 피움', gim: 'none', tint: '#6f8cff', note: '운명의 씨앗이 처음 피어난다.' },
    { name: '서리 정원', sub: '얼어붙은 꽃', gim: 'frost', tint: '#8ff0ff', note: '재앙이 느려지고, 서리 정령이 강해진다.' },
    { name: '황금 온실', sub: '욕망의 꽃', gim: 'gold', tint: '#ffc35c', note: '전설 확률 2배! 대신 씨앗값이 오른다.' },
    { name: '쌍둥이 화원', sub: '두 번의 손길', gim: 'twin', tint: '#ff9edb', note: '20% 확률로 씨앗이 두 번 피어난다.' },
    { name: '저주받은 밤정원', sub: '검은 계약', gim: 'curse', tint: '#b07cff', note: '재앙의 씨앗이 몰려오지만 보상도 두 배.' },
    { name: '무중력 온실', sub: '흔들리는 궤도', gim: 'zero', tint: '#7bb3ff', note: '모두의 속도가 제멋대로. 치명타가 오른다.' },
    { name: '검은 태양 정원', sub: '마지막 꽃', gim: 'dark', tint: '#ff5fa8', note: '재앙이 강해지고, 심연 정령이 빛난다.' },
    { name: '끝없는 밤', sub: '무한', gim: 'endless', tint: '#ffffff', note: '정원이 잠들 때까지. 기록에 도전한다.' }
  ];

  var RELICS = [
    { id: 'dice', name: '행운의 씨앗', icon: '🌰', desc: '피울 때 15% 확률로 한 번 더', tag: '행운' },
    { id: 'map', name: '전설의 이끼', icon: '🍀', desc: '전설 확률 2배', tag: '행운' },
    { id: 'seed', name: '기적의 씨앗', icon: '✨', desc: '기적 확률 2배', tag: '행운' },
    { id: 'goldfinger', name: '황금 물뿌리개', icon: '🚿', desc: '씨앗값 20% 감소', tag: '경제' },
    { id: 'heart', name: '생명의 뿌리', icon: '🌳', desc: '나무 최대 생명력 +35%', tag: '수호' },
    { id: 'merge', name: '융합의 정원사', icon: '🧑‍🌾', desc: '중복 피울 때 20% 확률로 꽃잎 +2', tag: '성장' },
    { id: 'scale', name: '광기의 온실', icon: '⚖️', desc: '씨앗 도박 대박 2배, 재앙도 2배', tag: '도박' },
    { id: 'fang', name: '탐욕의 꽃', icon: '🌺', desc: '별가루 +30%, 모든 정령 공격 +6%', tag: '경제' },
    { id: 'sand', name: '시간의 이슬', icon: '⏳', desc: '정령 공격 속도 +15%', tag: '전투' },
    { id: 'frost', name: '서리 덩굴', icon: '❄️', desc: '재앙 이동 속도 -20%', tag: '전투' },
    { id: 'ember', name: '불씨 꽃', icon: '🔥', desc: '공격 시 15% 확률로 폭발', tag: '전투' },
    { id: 'mirror', name: '달빛 거울', icon: '🪞', desc: '치명타 확률 +12%', tag: '전투' },
    { id: 'guard', name: '수호의 나무껍질', icon: '🛡️', desc: '나무 피해 15% 감소', tag: '수호' },
    { id: 'greed', name: '풍요의 항아리', icon: '🏺', desc: '웨이브마다 별가루 +20', tag: '경제' },
    { id: 'flame', name: '개화의 불꽃', icon: '💥', desc: '개화할 때마다 모든 정령 공격 +8%', tag: '성장' },
    { id: 'thread', name: '운명의 덩굴', icon: '🌿', desc: '8회마다 공짜로 피움', tag: '행운' },
    { id: 'drain', name: '흡수의 뿌리', icon: '🌑', desc: '재앙 처치 시 나무 3% 회복', tag: '수호' },
    { id: 'twin', name: '쌍둥이 꽃', icon: '🌷', desc: '피울 때 15% 확률로 한 번 더', tag: '행운' },
    { id: 'frenzy', name: '만개의 심장', icon: '🌀', desc: '만개 지속 +50%', tag: '행운' },
    { id: 'dawn', name: '여명의 이슬', icon: '🌅', desc: '웨이브 시작 시 나무 6 회복', tag: '수호' },
    { id: 'crit', name: '파열의 꽃가루', icon: '💫', desc: '치명타 피해 +40%', tag: '전투' },
    { id: 'halo', name: '전설의 꽃잎', icon: '👑', desc: '전설 이상 정령 공격 +25%', tag: '전투' },
    { id: 'bless', name: '꽃잎의 축복', icon: '🌸', desc: '3꽃잎 이상 정령 공격 +15%', tag: '전투' },
    { id: 'tithe', name: '풍요의 열매', icon: '🍑', desc: '10초마다 별가루 +2', tag: '경제' }
  ];

  var VARIANTS = [
    { id: 'hand', name: '황금 꽃가루', desc: '모든 정령 공격 +35%', atk: 1.35 },
    { id: 'rift', name: '시간의 꽃', desc: '모든 정령 공격 속도 +30%', speed: 1.3 },
    { id: 'thief', name: '도둑 나비', desc: '씨앗값 -25%, 치명타 +10%', cost: 0.75, crit: 0.10 },
    { id: 'core', name: '심장 열매', desc: '나무 최대 생명력 +50%, 웨이브마다 회복', core: 1.5 }
  ];

  var ENEMY_KINDS = {
    mote: { name: '재앙 티끌', hp: 1.0, spd: 7.0, dmg: 1.0, r: 2.2, color: '#8b6cff' },
    hound: { name: '가시 사냥개', hp: 0.7, spd: 11.0, dmg: 0.8, r: 2.0, color: '#ff6b8b' },
    brute: { name: '썩은 거인', hp: 2.6, spd: 4.2, dmg: 1.7, r: 4.2, color: '#7a5cff' },
    wisp: { name: '저주불꽃', hp: 0.8, spd: 5.5, dmg: 1.2, r: 2.4, color: '#ff9f5c', ranged: true },
    elite: { name: '재앙의 씨앗', hp: 4.2, spd: 4.8, dmg: 1.6, r: 4.8, color: '#ffcf5c', elite: true }
  };

  var BOSSES = [
    { name: '정원을 삼키는 자', color: '#b07cff', r: 8.5 },
    { name: '서리 군주', color: '#8ff0ff', r: 8.5 },
    { name: '황금 탐욕', color: '#ffc35c', r: 8.5 },
    { name: '쌍둥이 수호자', color: '#ff9edb', r: 7.5 },
    { name: '저주술사', color: '#c07bff', r: 8.5 },
    { name: '무중력 괴수', color: '#7bb3ff', r: 9 },
    { name: '검은 태양', color: '#ff5fa8', r: 10 }
  ];

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------------------------------------------------------
  function Game(seed) {
    this.seed = (seed === undefined || seed === null) ? ((Date.now() ^ (Math.random() * 1e9)) >>> 0) : (seed >>> 0);
    this.reset();
  }

  Game.prototype.reset = function () {
    this.rng = mulberry32(this.seed);
    this.stage = 0;
    this.wave = 0;
    this.phase = 'battle';
    this.graceUsed = false;
    this.time = 0;
    this.phaseT = 0;
    this.coreMax = 150;
    this.coreHp = 150;
    this.shield = 0;
    this.gold = 26;
    this.board = [null, null, null, null, null, null, null, null];
    this.enemies = [];
    this.projs = [];
    this.events = [];
    this.banner = null;
    this.relics = [];
    this.variants = [];
    this.mods = {
      costMult: 1, atkMult: 1, speedMult: 1, crit: 0.10, critMult: 1.9, goldMult: 1,
      coreDmgMult: 1, doubleSummon: 0, doubleStar: 0.10, legendBoost: 1, variantBoost: 1,
      frenzyBonus: 0, drain: 0, ember: 0, waveHeal: 0, stall: 0, gainT: 0, awakenAtk: 1,
      frenzyAtk: 1.0, critFlat: 0
    };
    this.luck = 0;
    this.frenzy = 0;
    this.frenzyCount = 0;
    this.summons = 0;
    this.rarityCount = [0, 0, 0, 0, 0];
    this.variantCount = 0;
    this.awakens = 0;
    this.pityLegend = 0;
    this.pityVariant = 0;
    this.rareStreak = 0;
    this.spawnLeft = 0;
    this.spawnTimer = 0;
    this.wavePause = 0;
    this.boss = null;
    this.kills = 0;
    this.maxWave = 0;
    this.weighDone = 0;
    this.relicChoices = [];
    this.weighCards = [];
    this.weighResult = null;
    this.stats = { dmg: 0, gold: 0, summons: 0 };
    this.awaitFirst = true;
    this.freeSummons = 0;
    this.startWave();
  };

  Game.prototype.log = function (type, data) {
    var e = data || {};
    e.type = type;
    e.t = this.time;
    this.events.push(e);
    if (this.events.length > 260) this.events.splice(0, this.events.length - 260);
    return e;
  };

  Game.prototype.stageDef = function (i) {
    return STAGES[Math.min(i || this.stage, STAGES.length - 1)];
  };

  Game.prototype.summonCost = function () {
    if (this.frenzy > 0) return 0;
    var c = 5 + Math.round(this.stage * 1.3);
    if (this.stageDef().gim === 'gold') c = Math.ceil(c * 1.4);
    return Math.max(1, Math.round(c * this.mods.costMult));
  };

  // ---------------------------------------------------------
  // Battle setup
  Game.prototype.startWave = function () {
    var st = this.stage, wv = this.wave;
    this.waveTime = 0;
    this.spawnTimer = 0.35;
    this.enemies = [];
    this.projs = [];
    this.boss = null;
    var endless = this.stageDef().gim === 'endless';
    var waveNo = endless ? this.wave % 5 : this.wave;
    var isBoss = waveNo === 4;

    if (endless) {
      // endless: every 5th is a boss, otherwise mixed
      isBoss = waveNo === 4;
    }

    var diff = Math.pow(1.73, st);
    if (endless) diff = Math.pow(1.73, 6) * Math.pow(1.09, Math.floor(this.wave / 5));
    var wmult = [1.0, 1.55, 2.2, 3.0, 1.0][waveNo];
    this.hpBase = 49 * diff * wmult * (st === 0 ? 0.55 : 1) * (st === 5 ? 0.84 : 1);
    this.dmgBase = (6 + st * 1.9) * (1 + (endless ? Math.floor(this.wave / 5) * 0.3 : 0));

    var count = [11, 13, 13, 17, 0][waveNo] + Math.min(7, Math.floor(st * 0.9));
    if (isBoss) count = 0;
    this.spawnLeft = count;
    this.spawnGap = Math.max(0.3, 0.55 - st * 0.03);
    if (!isBoss && count > 0 && !this.awaitFirst) { this.spawnEnemy(); this.spawnLeft--; }

    if (isBoss) {
      this.spawnBoss(waveNo);
    }

    if (waveNo === 0) {
      this.waiting = false;
    }
    this.log('wave', { wave: this.wave, stage: st, boss: isBoss });
    if (this.mods.waveHeal > 0) this.heal(this.mods.waveHeal);
    if (this.stageDef().gim === 'dawn') this.heal(6);
    this.banner = isBoss
      ? { big: true, text: 'BOSS', sub: (BOSSES[st] || BOSSES[0]).name, t: 2.2 }
      : { text: (st + 1) + '단계 · ' + (waveNo + 1) + '번째 별', sub: '', t: 1.4 };
    this.maxWave = Math.max(this.maxWave, this.wave);
  };

  Game.prototype.spawnBoss = function (waveNo) {
    var b = BOSSES[Math.min(this.stage, BOSSES.length - 1)] || BOSSES[0];
    var mult = waveNo === 4 ? 1 : 1;
    var hp = this.hpBase * (18 + this.stage * 1.5) * mult * (this.stage === 5 ? 0.74 : 1) * (this.stage === 6 ? 0.86 : 1);
    if (this.stageDef().gim === 'dark') hp *= 1.25;
    var boss = {
      kind: 'boss', x: 92, y: 50, hp: hp, maxHp: hp, spd: 3.6, dmg: this.dmgBase * 2.2 * (this.stage === 5 ? 0.88 : 1),
      r: b.r, color: b.color, boss: true, name: b.name, t: 0, atkCd: 2.4, slowT: 0,
      phase2: false, phase3: false, telegraph: 0
    };
    this.enemies.push(boss);
    this.boss = boss;
    this.log('boss', { name: b.name, hp: hp });
  };

  Game.prototype.spawnEnemy = function () {
    var st = this.stage, waveNo = this.wave % 5;
    var roll = this.rng();
    var kind = 'mote';
    if (waveNo === 0) kind = roll < 0.65 ? 'mote' : 'hound';
    else if (waveNo === 1) kind = roll < 0.45 ? 'mote' : roll < 0.72 ? 'hound' : 'brute';
    else if (waveNo === 2) kind = roll < 0.30 ? 'mote' : roll < 0.55 ? 'hound' : roll < 0.78 ? 'brute' : 'wisp';
    else kind = roll < 0.22 ? 'mote' : roll < 0.45 ? 'hound' : roll < 0.68 ? 'brute' : roll < 0.9 ? 'wisp' : 'elite';
    if (this.stageDef().gim === 'frost') kind = (roll < 0.5 ? 'hound' : kind);

    var k = ENEMY_KINDS[kind];
    var hp = this.hpBase * k.hp * (0.9 + this.rng() * 0.2);
    if (this.stageDef().gim === 'dark') hp *= 1.35;
    if (kind === 'elite') hp *= 3.2;
    var y = 16 + this.rng() * 68;
    var e = {
      kind: kind, x: 78 + this.rng() * 8, y: y, hp: hp, maxHp: hp,
      spd: k.spd * 1.15 * (0.9 + this.rng() * 0.2) * (this.stageDef().gim === 'frost' ? 0.78 : 1) * (1 - this.mods.stall),
      dmg: this.dmgBase * k.dmg, r: k.r, color: k.color, elite: !!k.elite, ranged: !!k.ranged,
      t: this.rng() * 3, atkCd: 1.1 + this.rng() * 0.5, slowT: 0, flash: 0, hitT: 0
    };
    this.enemies.push(e);
    return e;
  };

  // ---------------------------------------------------------
  // Summoning
  Game.prototype.rollRarity = function () {
    var w = [RARITY[0].weight, RARITY[1].weight, RARITY[2].weight, RARITY[3].weight, RARITY[4].weight];
    w[3] *= this.mods.legendBoost;
    w[4] *= this.mods.variantBoost;
    if (this.frenzy > 0) w[3] *= 3;
    if (this.stageDef().gim === 'gold') w[3] *= 2;
    if (this.pityVariant >= 180) return 4;
    if (this.summons >= 28 && this.rarityCount[3] === 0 && this.rarityCount[4] === 0) return 3;
    if (this.pityLegend >= 50) return this.rng() < 0.10 ? 4 : 3;
    if (this.rareStreak >= 9) { // 10th summon at least rare
      var total2 = w[1] + w[2] + w[3] + w[4];
      var r2 = this.rng() * total2;
      if ((r2 -= w[1]) < 0) return 1;
      if ((r2 -= w[2]) < 0) return 2;
      if ((r2 -= w[3]) < 0) return 3;
      return 4;
    }
    var total = 0, i;
    for (i = 0; i < 5; i++) total += w[i];
    var r = this.rng() * total;
    for (i = 0; i < 5; i++) { r -= w[i]; if (r < 0) return i; }
    return 0;
  };

  Game.prototype.pickType = function () {
    var empty = [];
    for (var i = 0; i < 8; i++) if (!this.board[i]) empty.push(i);
    if (empty.length && empty.length < 7 && this.rng() < 0.55) {
      return empty[Math.floor(this.rng() * empty.length)];
    }
    return Math.floor(this.rng() * 8);
  };

  Game.prototype.summon = function (opts) {
    opts = opts || {};
    if (this.phase !== 'battle' && this.phase !== 'frenzy') return null;
    var cost = this.summonCost();
    var free = !!opts.free || this.frenzy > 0;
    if (!free) {
      if (this.gold < cost) return null;
      this.gold -= cost;
    }
    this.summons++;
    this.stats.summons++;
    if (free) this.freeSummons = (this.freeSummons || 0) + 1;
    var r = this.rollRarity();
    var t = this.pickType();

    if (r < 3) this.pityLegend++; else this.pityLegend = 0;
    if (r === 4) this.pityVariant = 0; else this.pityVariant++;
    if (r >= 1) this.rareStreak = 0; else this.rareStreak++;
    this.rarityCount[r]++;

    var ev = {
      kind: 'summon', rarity: r, tid: t, star: 1, awaken: false, isNew: false,
      variant: null, plus: 1, free: free, double: false
    };

    if (r === 4) {
      this.variantCount++;
      var vm = VARIANTS[Math.floor(this.rng() * VARIANTS.length)];
      ev.variant = vm;
      this.variants.push(vm.id);
      if (vm.atk) this.mods.atkMult *= vm.atk;
      if (vm.speed) this.mods.speedMult *= vm.speed;
      if (vm.cost) { this.mods.costMult *= vm.cost; this.mods.critFlat += (vm.crit || 0); }
      if (vm.core) { this.coreMax = Math.round(this.coreMax * vm.core); this.heal(this.coreMax); }
      this.mergeGuardian(t, 4, ev, 2);
    } else {
      var gain = 1;
      if (this.rng() < this.mods.doubleStar) gain++;
      this.mergeGuardian(t, r, ev, gain);
    }

    // luck gauge
    if (this.frenzy <= 0) {
      var beforeLuck = this.luck;
      this.luck += 0.3 + (r >= 1 ? 0.7 : 0) + (r >= 3 ? 3 : 0) + (r === 4 ? 10 : 0);
      if (beforeLuck < 50 && this.luck >= 50) {
        this.gold += 20;
        this.log('trace', { gold: 20 });
      }
      if (this.luck >= 100) {
        this.luck = 0;
        this.frenzy = 8 * (1 + this.mods.frenzyBonus);
        this.frenzyCount++;
        this.log('frenzy', { dur: this.frenzy });
      }
    }
    this.log('summon', ev);

    // extra summons
    if (!opts.noExtra) {
      if (this.rng() < this.mods.doubleSummon) {
        var e2 = this.summon({ free: true, noExtra: true });
        if (e2) { e2.double = true; ev.double = true; }
      }
      if (this.mods.hasThread && this.summons % 8 === 0) {
        var e3 = this.summon({ free: true, noExtra: true });
        if (e3) e3.bonus = true;
      }
    }
    if (this.gold < 0) this.gold = 0;
    return ev;
  };

  Game.prototype.mergeGuardian = function (t, r, ev, gain) {
    var g = this.board[t];
    if (!g) {
      this.board[t] = {
        type: t, rarity: r, star: 1, cd: 0.35 + this.rng() * 0.4, born: this.time, flash: 0
      };
      ev.isNew = true;
      ev.star = 1;
      this.log('newUnit', { tid: t, rarity: r });
      return;
    }
    var before = g.rarity;
    if (r > g.rarity) { g.rarity = r; ev.rarityUp = true; }
    var target = g.star + gain;
    if (target > 5) {
      if (g.rarity < 4) {
        g.rarity++;
        g.star = 1;
        ev.awaken = true;
        this.awakens++;
        this.mods.atkMult *= (1 + 0.08 * (this.hasRelic('flame') ? 1 : 0));
        this.log('awaken', { tid: t, rarity: g.rarity });
        this.coreMax += 0; // no-op
      } else {
        g.star = 5;
        if ((g.echo || 0) < 20) g.echo = (g.echo || 0) + 1; else this.gold += 2;
        this.gold += 3;
        ev.overflow = 3;
        ev.echo = g.echo;
      }
    } else {
      g.star = target;
    }
    ev.star = g.star;
    ev.rarity = Math.max(before, g.rarity);
    ev.gain = gain;
    g.flash = 1;
    this.log('merge', { tid: t, star: g.star, rarity: g.rarity, awaken: !!ev.awaken });
  };

  Game.prototype.hasRelic = function (id) {
    for (var i = 0; i < this.relics.length; i++) if (this.relics[i].id === id) return true;
    return false;
  };

  // ---------------------------------------------------------
  // Combat
  Game.prototype.guardianAtk = function (g) {
    var t = TYPES[g.type];
    var v = t.atk * RARITY[g.rarity].mult * (1 + 0.42 * (g.star - 1)) * (1 + 0.02 * (g.echo || 0));
    v *= this.mods.atkMult;
    if (this.hasRelic('halo') && g.rarity >= 3) v *= 1.25;
    if (this.hasRelic('bless') && g.star >= 3) v *= 1.15;
    if (this.frenzy > 0) v *= 1.2;
    if (this.stageDef().gim === 'frost' && g.type === 2) v *= 1.4;
    if (this.stageDef().gim === 'dark' && (g.type === 5 || g.type === 7)) v *= 1.5;
    // tendency synergy
    var count = 0;
    for (var i = 0; i < 8; i++) {
      var o = this.board[i];
      if (o && TYPES[o.type].tend === TYPES[g.type].tend) count++;
    }
    if (count >= 2) v *= 1.12;
    return v;
  };

  Game.prototype.guardianCd = function (g) {
    var cd = TYPES[g.type].cd;
    var sp = this.mods.speedMult;
    if (this.frenzy > 0) sp *= 1.6;
    if (this.stageDef().gim === 'frost') sp *= 0.92;
    if (this.stageDef().gim === 'zero') sp *= (0.78 + ((g.type * 7 + this.stage) % 5) * 0.11);
    return cd / sp;
  };

  Game.prototype.guardianPos = function (i) {
    var col = i % 2, row = Math.floor(i / 2);
    return { x: 19 + col * 8, y: 14 + row * 24 };
  };

  Game.prototype.update = function (dt) {
    if (dt > 0.12) dt = 0.12;
    this.time += dt;
    this.phaseT += dt;
    var i, e, g;

    if (this.banner) { this.banner.t -= dt; if (this.banner.t <= 0) this.banner = null; }
    if (this.frenzy > 0) {
      this.frenzy -= dt;
      if (this.frenzy <= 0) { this.frenzy = 0; this.log('frenzyEnd', {}); }
    }

    if (this.phase !== 'battle') return;
    if (this.wavePause > 0) { this.wavePause -= dt; if (this.wavePause <= 0) this.nextWave(); return; }

    if (this.mods.gainT) {
      this.mods.gainT -= dt;
      if (this.mods.gainT <= 0) { this.mods.gainT = 10; this.gold += 2; }
    }

    for (i = 0; i < this.enemies.length; i++) this.enemies[i].hitT = Math.max(0, this.enemies[i].hitT - dt);

    if (this.awaitFirst) {
      if (this.summons > 0) { this.awaitFirst = false; this.spawnTimer = 0.4; }
    }
    // spawning
    if (!this.awaitFirst && this.spawnLeft > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        this.spawnLeft--;
        this.spawnTimer = this.spawnGap * (0.75 + this.rng() * 0.5);
      }
    }

    // guardians attack
    for (i = 0; i < 8; i++) {
      g = this.board[i];
      if (!g) continue;
      g.flash = Math.max(0, g.flash - dt * 2.5);
      g.cd -= dt;
      if (g.cd <= 0) {
        var target = this.pickTarget();
        if (target) {
          g.cd = this.guardianCd(g);
          this.fireGuardian(g, target);
        } else {
          g.cd = 0.1;
        }
      }
    }

    // projectiles
    for (i = this.projs.length - 1; i >= 0; i--) {
      var p = this.projs[i];
      if (p.delay > 0) { p.delay -= dt; continue; }
      p.x += (p.tx - p.x) * Math.min(1, dt * 12);
      p.y += (p.ty - p.y) * Math.min(1, dt * 12);
      p.life -= dt;
      if (p.life <= 0 || (Math.abs(p.x - p.tx) < 1.5 && Math.abs(p.y - p.ty) < 2.5)) {
        this.resolveProjectile(p);
        this.projs.splice(i, 1);
      }
    }

    // enemies
    for (i = this.enemies.length - 1; i >= 0; i--) {
      e = this.enemies[i];
      e.t += dt;
      if (e.slowT > 0) { e.slowT -= dt; }
      var spd = e.spd * (e.slowT > 0 ? 0.62 : 1);
      var stopX = e.ranged ? 46 : 36;
      if (e.x > stopX) {
        e.x -= spd * dt;
      } else {
        e.atkCd -= dt;
        if (e.atkCd <= 0) {
          e.atkCd = e.boss ? 1.6 : (e.elite ? 1.4 : 1.5);
          if (e.boss) this.bossAttack(e);
          else this.damageCore(e.dmg, e);
        }
      }
      if (e.hp <= 0) this.killEnemy(i);
    }

    // boss phase triggers
    if (this.boss && this.boss.hp > 0) {
      var b = this.boss;
      if (!b.phase2 && b.hp < b.maxHp * 0.62) { b.phase2 = true; this.bossNova(b, 0.55); }
      if (!b.phase3 && b.hp < b.maxHp * 0.3) { b.phase3 = true; this.bossNova(b, 0.4); }
    }

    // wave clear
    if (!this.awaitFirst && this.spawnLeft <= 0 && this.enemies.length === 0 && this.phase === 'battle') {
      this.onWaveClear();
    }
  };

  Game.prototype.pickTarget = function () {
    var best = null, bx = -1;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.hp <= 0) continue;
      // prefer closest to core (lowest x), bosses count as priority if x lower
      if (e.x < bx || bx < 0) { bx = e.x; best = e; }
      if (e.boss) { bx = e.x; best = e; }
    }
    return best;
  };

  Game.prototype.fireGuardian = function (g, target) {
    var t = TYPES[g.type];
    var pos = this.guardianPos(g.type);
    var dmg = this.guardianAtk(g);
    var critC = this.mods.crit + this.mods.critFlat + this.novaCrit();
    var crit = this.rng() < critC;
    if (crit) dmg *= this.mods.critMult;
    var p = {
      x: pos.x + 2, y: pos.y, tx: target.x, ty: target.y, target: target,
      life: 0.75, color: t.color, tid: g.type, dmg: dmg, crit: crit, delay: 0.06,
      kind: t.glyph
    };
    if (t.glyph === 'bolt') { p.chain = 3; p.aoe = 0; }
    if (t.glyph === 'flame') { p.aoe = 12; }
    if (t.glyph === 'snow') { p.slow = 2.2; }
    if (t.glyph === 'drop') { p.heal = this.coreMax * 0.006; }
    if (t.glyph === 'moon') { p.drain = 0.25; }
    if (t.glyph === 'shield') { p.shield = true; }
    if (t.glyph === 'nova') { p.nova = true; }
    if (t.glyph === 'star') { p.pierce = 1; }
    if (this.hasRelic('ember') && this.rng() < 0.15) { p.aoe = Math.max(p.aoe, 10); p.ember = true; }
    this.projs.push(p);
  };

  Game.prototype.novaCrit = function () {
    var n = 0;
    for (var i = 0; i < 8; i++) { var g = this.board[i]; if (g && g.type === 7) n++; }
    return n * 0.06;
  };

  Game.prototype.resolveProjectile = function (p) {
    var t = p.target;
    if (!t || t.hp <= 0) t = this.pickTarget();
    if (!t) return;
    var self = this;
    var apply = function (en, amount, crit, isMain) {
      en.hp -= amount;
      self.stats.dmg += amount;
      en.hitT = 0.18;
      self.log('hit', { x: en.x, y: en.y, v: Math.round(amount), crit: !!crit, color: p.color, big: !!p.ember });
      if (p.slow) en.slowT = Math.max(en.slowT, p.slow);
      if (p.drain) self.heal(amount * p.drain);
      if (en.hp <= 0) self.killEnemyByRef(en);
    };
    apply(t, p.dmg, p.crit, true);
    if (p.aoe) {
      var r = p.aoe;
      for (var i = 0; i < this.enemies.length; i++) {
        var e = this.enemies[i];
        if (e !== t && e.hp > 0 && Math.abs(e.x - t.x) < r && Math.abs(e.y - t.y) < r * 1.6) {
          apply(e, p.dmg * 0.55, false, false);
        }
      }
      this.log('boom', { x: t.x, y: t.y, color: p.color, size: p.ember ? 1.4 : 1 });
    }
    if (p.chain) {
      var hit = 0;
      for (var j = 0; j < this.enemies.length && hit < p.chain - 1; j++) {
        var e2 = this.enemies[j];
        if (e2 !== t && e2.hp > 0 && Math.abs(e2.x - t.x) < 26) {
          apply(e2, p.dmg * 0.6, false, false);
          this.log('chain', { x: t.x, y: t.y, x2: e2.x, y2: e2.y, color: p.color });
          hit++;
        }
      }
    }
    if (p.heal) this.heal(p.heal);
    if (p.shield) this.addShield(this.coreMax * 0.05);
  };

  Game.prototype.heal = function (v) {
    if (v <= 0) return;
    var before = this.coreHp;
    this.coreHp = Math.min(this.coreMax, this.coreHp + v);
    if (this.coreHp - before > 0.5) this.log('heal', { v: this.coreHp - before });
  };

  Game.prototype.addShield = function (v) {
    this.shield = Math.min(this.coreMax * 0.3, this.shield + v);
    this.log('shield', { v: v });
  };

  Game.prototype.damageCore = function (v, src) {
    if (this.phase !== 'battle') return;
    var dmg = v * (this.stageDef().gim === 'curse' ? 1.0 : 1.0);
    if (this.shield > 0) {
      var use = Math.min(this.shield, dmg);
      this.shield -= use; dmg -= use;
    }
    dmg *= this.mods.coreDmgMult;
    this.coreHp -= dmg;
    this.log('core', { v: dmg });
    if (this.coreHp > 0 && this.coreHp < this.coreMax * 0.3 && !this.graceUsed) {
      this.graceUsed = true;
      this.heal(this.coreMax * 0.28);
      this.shield = Math.min(this.coreMax * 0.3, this.shield + this.coreMax * 0.1);
      this.log('grace', {});
    }
    if (this.coreHp <= 0) { this.coreHp = 0; this.die(); }
  };

  Game.prototype.bossAttack = function (b) {
    if (b.telegraph > 0) return;
    b.telegraph = 1;
    var self = this;
    // boss alternates: minion summon and core shock
    if (b.t > 6 && Math.floor(b.t) % 9 === 0) {
      for (var i = 0; i < 3; i++) {
        var e = this.spawnEnemy();
        e.x = b.x + 4;
        e.y = b.y + (i - 1) * 12;
      }
      this.log('bossSummon', { x: b.x, y: b.y });
    } else {
      this.damageCore(b.dmg, b);
      this.log('bossHit', { x: b.x, y: b.y });
    }
    b.telegraph = 0;
  };

  Game.prototype.bossNova = function (b, ratio) {
    for (var i = 0; i < 3; i++) {
      var e = this.spawnEnemy();
      e.x = b.x - 2 + i * 3; e.y = b.y + (i - 1) * 14;
    }
    this.damageCore(b.dmg * ratio, b);
    this.log('nova', { x: b.x, y: b.y, color: b.color });
  };

  Game.prototype.killEnemyByRef = function (e) {
    var idx = this.enemies.indexOf(e);
    if (idx >= 0) this.killEnemy(idx);
  };

  Game.prototype.killEnemy = function (idx) {
    var e = this.enemies[idx];
    if (!e) return;
    this.enemies.splice(idx, 1);
    this.kills++;
    var gold = Math.round((2.2 + this.stage * 0.55) * this.mods.goldMult * (e.boss ? 12 : e.elite ? 2.2 : 1));
    this.gold += gold;
    this.stats.gold += gold;
    if (this.mods.drain) this.heal(this.coreMax * 0.03);
    this.log('kill', { x: e.x, y: e.y, color: e.color, gold: gold, boss: !!e.boss, big: e.boss || e.elite });
    if (e.boss) {
      this.boss = null;
      this.log('bossDown', {});
    }
  };

  Game.prototype.onWaveClear = function () {
    var st = this.stage, waveNo = this.wave % 5;
    var bonus = Math.round((8 + st * 2) * this.mods.goldMult);
    if (this.hasRelic('greed')) bonus += 20;
    this.gold += bonus;
    this.stats.gold += bonus;
    this.log('waveClear', { wave: this.wave, gold: bonus });
    if (this.wave >= 4) {
      if (this.stageDef().gim === 'endless') {
        this.wave++;
        this.startWave();
        return;
      }
      this.stageClear();
      return;
    }
    // weigh after wave 2 and 4 (indices 1 and 3)
    if ((waveNo === 1 || waveNo === 3) && this.weighDone < 2 && this.stageDef().gim !== 'endless') {
      this.weighDone++;
      this.openWeigh();
      return;
    }
    this.wave++;
    this.wavePause = 0.9;
    this.phase = 'battle';
    this.log('nextWave', {});
  };

  Game.prototype.nextWave = function () {
    this.startWave();
  };

  Game.prototype.stageClear = function () {
    this.heal(this.coreMax * 0.22);
    this.phase = 'relic';
    this.phaseT = 0;
    this.log('stageClear', { stage: this.stage });
    this.relicChoices = this.makeRelicChoices(3);
    if (this.stage >= 6) {
      this.phase = 'victory';
      this.log('victory', {});
    }
  };

  Game.prototype.makeRelicChoices = function (n) {
    var pool = [];
    for (var i = 0; i < RELICS.length; i++) {
      var r = RELICS[i];
      var owned = this.hasRelic(r.id);
      var stackable = ['dice', 'goldfinger', 'sand', 'fang', 'greed', 'tithe', 'mirror', 'crit', 'guard'].indexOf(r.id) >= 0;
      if (!owned || stackable) pool.push(r);
    }
    var out = [];
    for (var k = 0; k < n && pool.length; k++) {
      var idx = Math.floor(this.rng() * pool.length);
      out.push(pool[idx]);
      pool.splice(idx, 1);
    }
    return out;
  };

  Game.prototype.chooseRelic = function (idx) {
    if (this.phase !== 'relic') return;
    var r = this.relicChoices[idx];
    if (!r) return;
    this.applyRelic(r);
    this.log('relic', { id: r.id, name: r.name });
    this.relicChoices = [];
    this.nextStage();
  };

  Game.prototype.applyRelic = function (r) {
    this.relics.push(r);
    var m = this.mods;
    switch (r.id) {
      case 'dice': m.doubleSummon += 0.15; break;
      case 'map': m.legendBoost *= 2; break;
      case 'seed': m.variantBoost *= 2; break;
      case 'goldfinger': m.costMult *= 0.8; break;
      case 'heart': this.coreMax = Math.round(this.coreMax * 1.35); this.heal(this.coreMax); break;
      case 'merge': m.doubleStar += 0.2; break;
      case 'scale': this.weighLucky = true; break;
      case 'fang': m.goldMult *= 1.3; m.atkMult *= 1.06; break;
      case 'sand': m.speedMult *= 1.15; break;
      case 'frost': m.stall += 0.2; break;
      case 'ember': m.ember = 1; break;
      case 'mirror': m.crit += 0.12; break;
      case 'guard': m.coreDmgMult *= 0.85; break;
      case 'greed': break;
      case 'flame': break;
      case 'thread': m.hasThread = true; break;
      case 'drain': m.drain += 1; break;
      case 'twin': m.doubleSummon += 0.15; break;
      case 'frenzy': m.frenzyBonus += 0.5; break;
      case 'dawn': m.waveHeal += 6; break;
      case 'crit': m.critMult += 0.4; break;
      case 'halo': break;
      case 'bless': break;
      case 'tithe': m.gainT = 10; break;
      default: break;
    }
  };

  Game.prototype.nextStage = function () {
    if (this.stage >= 6) { return; }
    this.stage++;
    this.wave = 0;
    this.phase = 'battle';
    this.weighDone = 0;
    this.graceUsed = false;
    this.awaitFirst = false;
    this.phaseT = 0;
    this.log('stage', { stage: this.stage });
    this.startWave();
  };

  // ---------------------------------------------------------
  // Weigh (risk vs safe)
  Game.prototype.openWeigh = function () {
    this.phase = 'weigh';
    this.phaseT = 0;
    var lucky = 1, curse = 2;
    if (this.stageDef().gim === 'curse') { lucky = 1; curse = 3; }
    if (this.mods && this.weighLucky) { lucky = 2; curse = 2; }
    var cards = [];
    for (var i = 0; i < lucky; i++) cards.push(this.makeLuckReward());
    for (var j = 0; j < curse; j++) cards.push(this.makeCurse());
    // shuffle
    for (var k = cards.length - 1; k > 0; k--) {
      var q = Math.floor(this.rng() * (k + 1));
      var tmp = cards[k]; cards[k] = cards[q]; cards[q] = tmp;
    }
    this.weighCards = cards.slice(0, 3);
    this.weighMeta = { lucky: lucky, curse: curse };
    this.log('weighOpen', { lucky: lucky, curse: curse });
  };

  Game.prototype.makeLuckReward = function () {
    var roll = this.rng();
    if (roll < 0.34) {
      var r = this.makeRelicChoices(1)[0];
      return { kind: 'good', type: 'relic', relic: r, text: '유물 획득', sub: r ? r.name : '유물' };
    }
    if (roll < 0.64) {
      var g = Math.round(70 * this.mods.goldMult);
      return { kind: 'good', type: 'gold', gold: g, text: '별가루 폭우', sub: '+' + g + ' ✦' };
    }
    if (roll < 0.86) {
      return { kind: 'good', type: 'legend', text: '전설 소환권', sub: '전설 이상 확정!' };
    }
    return { kind: 'good', type: 'heal', heal: 0.45, text: '성좌의 숨결', sub: '코어 45% 회복' };
  };

  Game.prototype.makeCurse = function () {
    var roll = this.rng();
    if (roll < 0.38) return { kind: 'bad', type: 'hp', v: 0.10, text: '나무 균열', sub: '나무 10% 피해' };
    if (roll < 0.68) return { kind: 'bad', type: 'buff', text: '불운의 그림자', sub: '다음 웨이브 적 강화' };
    if (roll < 0.88) return { kind: 'bad', type: 'cost', text: '탐욕의 손', sub: '씨앗값 +20%' };
    return { kind: 'bad', type: 'atk', text: '별의 흐림', sub: '아군 공격 -10%' };
  };

  Game.prototype.weighPick = function (idx) {
    if (this.phase !== 'weigh') return null;
    if (idx === 'safe') {
      var g = Math.round(14 * this.mods.goldMult);
      this.gold += g;
      this.weighResult = { kind: 'safe', text: '안전한 선택', sub: '+' + g + ' ✦' };
      this.log('weighSafe', { gold: g });
      this.closeWeigh();
      return this.weighResult;
    }
    var c = this.weighCards[idx];
    if (!c) return null;
    if (c.kind === 'good') {
      if (c.type === 'relic' && c.relic) this.applyRelic(c.relic);
      if (c.type === 'gold') this.gold += c.gold;
      if (c.type === 'heal') this.heal(this.coreMax * c.heal);
      if (c.type === 'legend') { this.pityLegend = 45; this.legendTicket = true; }
    } else {
      var mult = (this.stageDef().gim === 'curse' || this.weighLucky) ? 1.6 : 1;
      if (c.type === 'hp') this.coreHp = Math.max(1, this.coreHp - this.coreMax * c.v * mult);
      if (c.type === 'buff') this.nextWaveBuff = 1.25 * mult;
      if (c.type === 'cost') this.mods.costMult *= 1.15;
      if (c.type === 'atk') this.mods.atkMult *= 0.96;
    }
    this.weighResult = c;
    this.log('weigh', { kind: c.kind, type: c.type, text: c.text });
    this.closeWeigh();
    return c;
  };

  Game.prototype.closeWeigh = function () {
    this.weighCards = [];
    this.phase = 'battle';
    this.wave++;
    this.wavePause = 1.0;
    this.phaseT = 0;
    this.log('nextWave', {});
  };

  Game.prototype.die = function () {
    if (this.phase === 'dead') return;
    this.phase = 'dead';
    this.phaseT = 0;
    this.log('dead', { stage: this.stage, wave: this.wave });
  };

  Game.prototype.startEndless = function () {
    this.stage = 7;
    this.wave = 0;
    this.maxWave = 0;
    this.phase = 'battle';
    this.graceUsed = false;
    this.awaitFirst = false;
    this.weighDone = 0;
    this.coreHp = this.coreMax;
    this.startWave();
    this.log('endless', {});
  };

  Game.prototype.restart = function (seed) {
    this.seed = seed || ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    this.reset();
  };

  // score for records
  Game.prototype.score = function () {
    return this.stage * 1000 + this.maxWave * 60 + this.summons;
  };

  return {
    Game: Game, RARITY: RARITY, TYPES: TYPES, RELICS: RELICS,
    STAGES: STAGES, VARIANTS: VARIANTS, TEND_NAME: TEND_NAME, TEND_COLOR: TEND_COLOR,
    BOSSES: BOSSES, ENEMY_KINDS: ENEMY_KINDS, mulberry32: mulberry32, clamp: clamp
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = LuckRPG;
