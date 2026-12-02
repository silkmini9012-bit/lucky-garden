/* ============================================================
   운의 정원 v2.0 — LUCKY GARDEN: MERGE OF FATE
   Pure game engine. No DOM, no audio. Headless-safe.
   ============================================================ */
var LuckRPG = (function () {
  'use strict';

  var COLS = 4, ROWS = 3, CELLS = COLS * ROWS;

  // normalized field layout (0..1 both axes)
  var LAYOUT = {
    colX: [0.135, 0.375, 0.615, 0.855],
    rowY: [0.315, 0.475, 0.635],
    spawnY: -0.06,
    treeY: 0.945,
    treeX: 0.5,
    cellW: 0.20,
    cellH: 0.115
  };

  var UNITS = [
    { id: 'fire', name: '화염 정령', role: '폭발', color: '#ff8a3c', glow: '#ffc27a', atk: 4.6, cd: 1.02, hp: 54, style: 'fire',
      desc: '불덩이를 던져 주변 적까지 함께 태운다' },
    { id: 'frost', name: '서리 정령', role: '빙결', color: '#6fe6ff', glow: '#c4f7ff', atk: 3.3, cd: 0.88, hp: 46, style: 'frost',
      desc: '얼음 화살이 적을 얼려 느리게 만든다' },
    { id: 'bolt', name: '번개 정령', role: '연쇄', color: '#93b6ff', glow: '#dfe6ff', atk: 3.9, cd: 1.08, hp: 44, style: 'bolt',
      desc: '번개가 적 3마리를 연쇄로 꿰뚫는다' },
    { id: 'moon', name: '달빛 사수', role: '관통', color: '#c58bff', glow: '#eccfff', atk: 6.6, cd: 1.65, hp: 56, style: 'moon',
      desc: '한 줄을 꿰뚫는 달빛 화살' },
    { id: 'guard', name: '수호 거북', role: '방벽', color: '#6fe0b8', glow: '#c3ffe6', atk: 2.1, cd: 1.45, hp: 165, style: 'guard',
      desc: '단단한 등껍질. 생명나무에 보호막을 두른다' },
    { id: 'water', name: '물방울 두꺼비', role: '치유', color: '#5cd6ff', glow: '#c2f0ff', atk: 1.5, cd: 1.2, hp: 50, style: 'water',
      desc: '공격할 때마다 생명나무를 회복한다' }
  ];

  var MYTHICS = [
    { id: 'chaos', name: '혼돈의 마신', need: ['fire', 'frost', 'bolt'], grade: 3, color: '#ff4fa8', glow: '#ffa8d6',
      atk: 150, cd: 2.7, hp: 900, style: 'laser', desc: '전장을 가로지르는 혼돈 레이저' },
    { id: 'world', name: '세계수의 어머니', need: ['guard', 'water', 'moon'], grade: 3, color: '#5dffa8', glow: '#c8ffe0',
      atk: 62, cd: 2.4, hp: 1400, style: 'world', desc: '나무를 감싸는 축복, 광역 정화' }
  ];

  var GRADE_NAME = ['', '씨앗', '새싹', '개화', '만개', '신화'];
  var GRADE_COLOR = ['', '#9fb4cf', '#5fd3ff', '#b98cff', '#ffc35c', '#ff5fa8'];

  var BUFFS = [
    { id: 'half', name: '소환 반값', sub: '이번 웨이브 소환 비용 절반', color: '#7dffc4' },
    { id: 'crit', name: '전원 치명타', sub: '모든 공격이 치명타', color: '#ffd166' },
    { id: 'gamble', name: '도박 2배', sub: '다음 도박 잭팟 확률 2배', color: '#ff8ad8' },
    { id: 'speed', name: '광속 공격', sub: '정령 공격 속도 1.6배', color: '#8fd6ff' },
    { id: 'star', name: '별빛 샤워', sub: '별빛 +2', color: '#ffe9a8' },
    { id: 'gold', name: '황금 물결', sub: '금화 +35', color: '#ffc35c' }
  ];

  var RUN_RULES = [
    { id: 'night', name: '전설의 밤', short: '전설의 밤', desc: '소환에서 2성이 2배로 나온다 · 소환비 +20%', color: '#a98bff' },
    { id: 'rampage', name: '재앙의 폭주', short: '재앙의 폭주', desc: '적이 25% 빠르다 · 처치 금화 1.5배', color: '#ff5f7a' },
    { id: 'harvest', name: '풍요의 계절', short: '풍요의 계절', desc: '합성할 때 15% 확률로 별빛 +1', color: '#ffcf6a' }
  ];

  var FUSION = { name: '운명의 씨앗', atk: 240, cd: 1.25, hp: 2600, color: '#ffd76a', glow: '#fff3c0' };

  var STAGES = [
    { name: '새벽 정원', tint: '#7d8cff' },
    { name: '서리 화원', tint: '#8ff0ff' },
    { name: '검은 온실', tint: '#ff6fb0' }
  ];

  var ENEMY_KINDS = {
    mote: { name: '재앙 티끌', hp: 1.0, spd: 0.075, dmg: 1.0, r: 0.046, color: '#a06bff' },
    hound: { name: '가시 사냥개', hp: 0.72, spd: 0.105, dmg: 0.85, r: 0.044, color: '#ff6b8b' },
    brute: { name: '썩은 거인', hp: 2.6, spd: 0.050, dmg: 1.8, r: 0.072, color: '#7a5cff' },
    wisp: { name: '저주불꽃', hp: 0.85, spd: 0.065, dmg: 1.15, r: 0.046, color: '#ff9f5c' },
    elite: { name: '재앙 결정', hp: 4.6, spd: 0.055, dmg: 1.6, r: 0.074, color: '#ffd36b' },
    runner: { name: '재앙 추적자', hp: 0.55, spd: 0.145, dmg: 0.75, r: 0.040, color: '#ff4d78', pass: true },
    split: { name: '분열하는 재앙', hp: 1.35, spd: 0.052, dmg: 1.05, r: 0.052, color: '#b06bff' }
  };

  var BOSSES = [
    { name: '정원을 삼키는 자', color: '#b07cff', r: 0.135, eyes: 5 },
    { name: '서리 군주', color: '#8ff0ff', r: 0.135, eyes: 3 },
    { name: '검은 태양', color: '#ff5fa8', r: 0.145, eyes: 7 }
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
  function lerp(a, b, t) { return a + (b - a) * t; }

  // ---------------------------------------------------------
  function Game(seed) {
    this.seed = (seed === undefined || seed === null) ? ((Date.now() ^ (Math.random() * 1e9)) >>> 0) : (seed >>> 0);
    this.reset();
  }

  Game.prototype.reset = function () {
    this.rng = mulberry32(this.seed);
    this.phase = 'ready';       // ready | battle | dead | victory
    this.time = 0;
    this.wave = 0;              // 1-based after start
    this.stage = 0;
    this.paused = 0;

    this.treeMax = 220;
    this.tree = 220;
    this.shield = 0;

    this.gold = 32;
    this.star = 3;

    this.board = [];
    for (var i = 0; i < CELLS; i++) this.board.push(null);

    this.enemies = [];
    this.projs = [];
    this.events = [];
    this.banners = [];

    this.mods = { atk: 1, cd: 1, crit: 0.10, critMult: 2.1, goldMult: 1 };
    this.buff = null;
    this.buffPending = false;

    this.summons = 0;
    this.merges = 0;
    this.kills = 0;
    this.gambles = 0;
    this.jackpots = 0;
    this.mythicCount = 0;
    this.mythicDone = {};
    this.maxCombo = 0;
    this.maxGrade = 1;
    this.fusionKills = 0;
    this.comets = 0;
    this.combo = 0;
    this.comboT = 0;

    this.auto = false;
    this.autoUnlocked = false;
    this.autoT = 0;
    this.shake = 0;
    this.pendingWave = false;
    this.graceUsed = false;
    this.rule = (this.rng() < 0.45) ? RUN_RULES[Math.floor(this.rng() * RUN_RULES.length)] : null;
    this.meteor = null;
    this.freeze = 0;
    this.fusedUsed = false;
    this.fusionOffer = false;
    this.fusionPause = false;
    this.fusionCount = 0;

    this.forcedFire = 3;        // first three summons are fire (tutorial merge)
    this.forceGambleGood = 1;   // first gamble is a big win
    this.tut = { step: 1, done: false };
    this.awaitFirst = true;

    this.spawnLeft = 0;
    this.spawnTimer = 0;
    this.spawnGap = 0.9;
    this.waveT = 0;
    this.boss = null;
    this.deadT = 0;
    this.endless = false;
  };

  Game.prototype.log = function (type, data) {
    var e = data || {};
    e.type = type;
    e.t = this.time;
    this.events.push(e);
    if (this.events.length > 400) this.events.splice(0, this.events.length - 400);
    return e;
  };

  Game.prototype.start = function () {
    if (this.phase !== 'ready') return;
    this.phase = 'battle';
    this.startWave();
  };

  // ---------------------------------------------------------
  // helpers
  Game.prototype.stageName = function () {
    return (STAGES[Math.min(this.stage, STAGES.length - 1)] || STAGES[0]).name;
  };
  Game.prototype.cellPos = function (i) {
    var c = i % COLS, r = Math.floor(i / COLS);
    return { x: LAYOUT.colX[c], y: LAYOUT.rowY[r] };
  };
  Game.prototype.summonCost = function () {
    var c = 6 + this.stage * 1;
    if (this.buff && this.buff.id === 'half') c = Math.ceil(c * 0.5);
    if (this.rule && this.rule.id === 'night') c = Math.ceil(c * 1.2);
    return c;
  };
  Game.prototype.emptyCells = function () {
    var out = [];
    for (var i = 0; i < CELLS; i++) if (!this.board[i]) out.push(i);
    return out;
  };
  Game.prototype.boardFull = function () { return this.emptyCells().length === 0; };
  Game.prototype.unitAt = function (i) { return this.board[i]; };

  Game.prototype.typeIndex = function (id) {
    for (var i = 0; i < UNITS.length; i++) if (UNITS[i].id === id) return i;
    return -1;
  };

  Game.prototype.unitStats = function (u) {
    if (u.mythic === 'fate') {
      return { atk: FUSION.atk, hp: FUSION.hp, cd: FUSION.cd, color: FUSION.color, glow: FUSION.glow };
    }
    if (u.mythic) {
      var m = MYTHICS[u.mythic === 'chaos' ? 0 : 1];
      return { atk: m.atk * (1 + 0.18 * (this.mythicCount - 1)), hp: m.hp, cd: m.cd, color: m.color, glow: m.glow };
    }
    var b = UNITS[u.type];
    var g = u.grade - 1;
    return {
      atk: b.atk * Math.pow(2.08, g),
      hp: b.hp * Math.pow(1.95, g),
      cd: b.cd,
      color: b.color,
      glow: b.glow
    };
  };

  // ---------------------------------------------------------
  // summoning
  Game.prototype.pickType = function () {
    if (this.boardFull()) return Math.floor(this.rng() * UNITS.length);
    var counts = [0, 0, 0, 0, 0, 0], total = 0, i;
    for (i = 0; i < CELLS; i++) {
      var u = this.board[i];
      if (u && !u.mythic) { counts[u.type]++; total++; }
    }
    if (total > 0 && this.rng() < 0.5) {
      var r = this.rng() * total, acc = 0;
      for (i = 0; i < counts.length; i++) {
        acc += counts[i];
        if (r < acc) return i;
      }
    }
    return Math.floor(this.rng() * UNITS.length);
  };

  Game.prototype.pickCell = function (type) {
    var empty = this.emptyCells();
    if (!empty.length) return -1;
    var laneHas = [false, false, false, false], i, j;
    for (i = 0; i < CELLS; i++) if (this.board[i]) laneHas[i % COLS] = true;

    var best = [], bd = -1e9;
    for (i = 0; i < empty.length; i++) {
      var idx = empty[i];
      var lane = idx % COLS, row = Math.floor(idx / COLS);
      var p = this.cellPos(idx);
      var s = laneHas[lane] ? 0 : 7.0;          // cover empty lanes first
      s += (ROWS - 1 - row) * 0.9;               // front rows block earlier
      var d = 9;
      for (j = 0; j < CELLS; j++) {
        var u = this.board[j];
        if (u && !u.mythic && u.type === type) {
          var q = this.cellPos(j);
          var dd = Math.abs(p.x - q.x) * 2.4 + Math.abs(p.y - q.y);
          if (dd < d) d = dd;
        }
      }
      s -= d * 1.6;                              // then cluster the same type
      if (s > bd + 1e-6) { bd = s; best = [idx]; }
      else if (Math.abs(s - bd) < 1e-6) best.push(idx);
    }
    if (best.length && this.rng() < 0.7) return best[Math.floor(this.rng() * best.length)];
    return empty[Math.floor(this.rng() * empty.length)];
  };

  Game.prototype.summon = function (opts) {
    opts = opts || {};
    if (this.phase !== 'battle') return { err: 'phase' };
    var free = !!opts.free;
    var cost = free ? 0 : this.summonCost();
    if (this.boardFull()) return { err: 'full' };
    if (!free && this.gold < cost) return { err: 'gold' };

    this.gold -= cost;
    this.summons++;

    var t;
    if (this.forcedFire > 0) { t = 0; this.forcedFire--; }
    else t = this.pickType();

    var cell = this.pickCell(t);
    if (cell < 0) return { err: 'full' };
    var grade = 1;
    if (this.rule && this.rule.id === 'night' && this.rng() < 0.2) grade = 2;
    var st = this.unitStats({ type: t, grade: grade, mythic: null });
    this.board[cell] = {
      type: t, grade: grade, hp: st.hp, maxHp: st.hp, cd: st.cd * (0.3 + this.rng() * 0.5),
      born: this.time, flash: 0.9, atkAnim: 0, shieldFx: 0
    };
    if (this.awaitFirst) { this.awaitFirst = false; this.spawnTimer = 0.5; }
    if (this.tut.step === 1 && this.summons >= 1) this.tut.step = 2;

    this.log('summon', { cell: cell, type: t, grade: grade, cost: cost, free: free });
    var merges = this.checkTriples();
    return { ok: true, cell: cell, type: t, cost: cost, merges: merges };
  };

  // merge all triplets (auto merge)
  Game.prototype.checkTriples = function () {
    var made = 0, guard = 0;
    while (guard++ < 20) {
      var found = this.findTriple();
      if (!found) break;
      this.doMerge(found.a, found.b, found.c, true);
      made++;
    }
    return made;
  };

  Game.prototype.findTriple = function () {
    var groups = {}, i, u;
    for (i = 0; i < CELLS; i++) {
      u = this.board[i];
      if (!u || u.mythic || u.grade >= 5) continue;
      var k = u.type + ':' + u.grade;
      (groups[k] = groups[k] || []).push(i);
    }
    for (var k in groups) {
      if (groups[k].length >= 3) {
        var g = groups[k].slice(0, 3);
        return { a: g[0], b: g[1], c: g[2] };
      }
    }
    return null;
  };

  // merge b into a (a survives)
  Game.prototype.mergeCells = function (from, to) {
    if (from === to) return null;
    var a = this.board[from], b = this.board[to];
    if (!a) return null;
    if (!b) {
      this.board[to] = a; this.board[from] = null;
      this.log('move', { from: from, to: to });
      return { ok: true, moved: true };
    }
    if (a.mythic || b.mythic) return null;
    if (a.type === b.type && a.grade === b.grade && a.grade < 5) {
      this.doMerge(from, to, -1, false);
      return { ok: true, cell: to, type: a.type, grade: a.grade + 1 };
    }
    // swap
    this.board[from] = b; this.board[to] = a;
    this.log('swap', { from: from, to: to });
    return { ok: true, swapped: true };
  };

  Game.prototype.doMerge = function (i, j, k, auto) {
    var u = this.board[i];
    if (!u || u.mythic) return false;
    var grade = Math.min(5, u.grade + 1);
    var st = this.unitStats({ type: u.type, grade: grade, mythic: null });
    var hpRatio = clamp(u.hp / Math.max(1, u.maxHp), 0.55, 1);
    var cells = [i, j];
    if (k >= 0 && this.board[k]) cells.push(k);
    for (var n = 0; n < cells.length; n++) this.board[cells[n]] = null;
    var keeps = j;
    this.board[keeps] = {
      type: u.type, grade: grade, hp: st.hp * hpRatio, maxHp: st.hp,
      cd: st.cd * 0.35, born: this.time, flash: 1, atkAnim: 0, shieldFx: 0
    };
    this.merges++;
    if (grade > this.maxGrade) this.maxGrade = grade;
    if (this.rule && this.rule.id === 'harvest' && this.rng() < 0.15) {
      this.star += 1;
      this.log('bonusStar', { cell: keeps });
    }
    if (this.tut.step === 2) this.tut.step = 3;
    this.combo++;
    this.comboT = 2.2;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.log('merge', {
      cell: keeps, type: u.type, grade: grade, auto: !!auto,
      color: UNITS[u.type].color, big: grade >= 3, max: grade >= 5
    });
    if (grade >= 4) this.shake = 1;
    return true;
  };

  // merge button: pair up duplicates that are not yet a triple
  Game.prototype.autoMergeAll = function () {
    var made = 0, guard = 0;
    while (guard++ < 30) {
      var groups = {}, i, u;
      for (i = 0; i < CELLS; i++) {
        u = this.board[i];
        if (!u || u.mythic || u.grade >= 5) continue;
        var key = u.type + ':' + u.grade;
        (groups[key] = groups[key] || []).push(i);
      }
      var did = false;
      for (var kk in groups) {
        if (groups[kk].length >= 2) {
          this.doMerge(groups[kk][0], groups[kk][1], -1, false);
          made++; did = true;
          break;
        }
      }
      if (!did) break;
    }
    if (made) this.log('mergeAll', { count: made });
    return made;
  };

  // ---------------------------------------------------------
  // mythic recipes
  Game.prototype.mythicReady = function () {
    for (var m = 0; m < MYTHICS.length; m++) {
      var rec = MYTHICS[m];
      if (this.mythicDone[rec.id]) continue;
      var picked = [], used = {};
      var ok = true;
      for (var n = 0; n < rec.need.length; n++) {
        var want = this.typeIndex(rec.need[n]);
        var best = -1, bestGrade = 0;
        for (var i = 0; i < CELLS; i++) {
          var u = this.board[i];
          if (!u || u.mythic || u.type !== want || u.grade < rec.grade || used[i]) continue;
          if (u.grade > bestGrade) { bestGrade = u.grade; best = i; }
        }
        if (best < 0) { ok = false; break; }
        used[best] = 1;
        picked.push(best);
      }
      if (ok) return { recipe: rec, cells: picked };
    }
    return null;
  };

  Game.prototype.summonMythic = function () {
    var ready = this.mythicReady();
    if (!ready) return { err: 'none' };
    var rec = ready.recipe;
    var cell = ready.cells[0];
    for (var i = 0; i < ready.cells.length; i++) this.board[ready.cells[i]] = null;
    var stats = { atk: rec.atk * (1 + 0.18 * this.mythicCount), hp: rec.hp, cd: rec.cd };
    this.board[cell] = {
      mythic: rec.id, type: rec.id === 'chaos' ? 0 : 4, grade: 5,
      hp: stats.hp, maxHp: stats.hp, cd: 0.8, born: this.time, flash: 1.4, atkAnim: 0, shieldFx: 0
    };
    this.mythicCount++;
    this.mythicDone[rec.id] = true;
    this.shake = 1.6;
    this.log('mythic', { cell: cell, id: rec.id, name: rec.name, color: rec.color, glow: rec.glow });
    return { ok: true, cell: cell, recipe: rec };
  };

  // ---------------------------------------------------------
  // gamble
  Game.prototype.gambleCost = function () { return 3; };

  Game.prototype.gamble = function () {
    if (this.phase !== 'battle') return { err: 'phase' };
    var cost = this.gambleCost();
    if (this.star < cost) return { err: 'star' };
    if (this.boardFull()) return { err: 'full' };
    this.star -= cost;
    this.gambles++;

    var jackpot2 = !!(this.buff && this.buff.id === 'gamble');
    var r = this.rng(), outcome;
    if (this.forceGambleGood > 0) { this.forceGambleGood--; outcome = 'big'; r = 0.2; }
    else if (r < 0.07 * (jackpot2 ? 2 : 1)) outcome = 'jackpot';
    else if (r < 0.07 + 0.30) outcome = 'big';
    else if (r < 0.37 + 0.38) outcome = 'mid';
    else outcome = 'miss';

    if (outcome === 'miss') {
      this.star += 1;
      this.log('gamble', { outcome: 'miss', cell: -1, grade: 0, refund: 1 });
      return { ok: true, outcome: 'miss', refund: 1 };
    }
    var grade = outcome === 'jackpot' ? 5 : outcome === 'big' ? 3 : 2;
    var t = Math.floor(this.rng() * UNITS.length);
    var cell = this.pickCell(t);
    if (cell < 0) cell = this.emptyCells()[0];
    if (cell === undefined || cell < 0) { this.star += cost; return { err: 'full' }; }
    var st = this.unitStats({ type: t, grade: grade, mythic: null });
    this.board[cell] = {
      type: t, grade: grade, hp: st.hp, maxHp: st.hp, cd: st.cd * 0.4,
      born: this.time, flash: 1.2, atkAnim: 0, shieldFx: 0
    };
    if (outcome === 'jackpot') { this.jackpots++; this.shake = 1.5; }
    if (grade > this.maxGrade) this.maxGrade = grade;
    if (this.tut.step === 3) this.tut.step = 4;
    this.log('gamble', {
      outcome: outcome, cell: cell, type: t, grade: grade, color: UNITS[t].color,
      jackpot: outcome === 'jackpot'
    });
    this.checkTriples();
    return { ok: true, outcome: outcome, cell: cell, type: t, grade: grade };
  };

  // ---------------------------------------------------------
  // waves
  Game.prototype.waveHp = function (w) {
    return 22 * Math.pow(1.42, w - 1) * (this.stage >= 1 ? 1.05 : 1) * (this.stage >= 2 ? 1.07 : 1);
  };
  Game.prototype.waveDmg = function (w) {
    return (6.2 + w * 0.72) * Math.pow(1.05, w - 1);
  };

  Game.prototype.startWave = function () {
    this.wave++;
    this.stage = Math.min(STAGES.length - 1, Math.floor((this.wave - 1) / 4));
    this.waveT = 0;
    this.enemies = [];
    this.projs = [];
    this.boss = null;
    this.paused = 0;
    this.buff = null;

    var isBoss = (this.wave % 4 === 0);
    var count = isBoss ? 0 : Math.round(5 + this.wave * 1.9);
    this.spawnLeft = count;
    this.spawnGap = Math.max(0.26, 0.78 - this.wave * 0.032);
    this.spawnTimer = 0.5;
    this.bossWave = isBoss;

    // luck roulette for this wave
    this.spinRoulette();

    if (isBoss) {
      this.spawnBoss();
      this.log('bossWave', { wave: this.wave, name: this.boss ? this.boss.name : '' });
    } else {
      this.log('wave', { wave: this.wave, stage: this.stage, count: count });
    }
    if (this.wave === 8 && !this.fusedUsed) {
      this.fusionOffer = true;
      this.fusionPause = true;
      this.log('fusionOffer', {});
    } else if (this.wave >= 3 && this.rng() < 0.38 && !this.meteor) {
      this.spawnMeteor();
    }
  };

  // ---------------------------------------------------------
  // 돌발 이벤트: 별빛 유성
  Game.prototype.spawnMeteor = function () {
    var empty = this.emptyCells();
    if (!empty.length) return;
    var cell = empty[Math.floor(this.rng() * empty.length)];
    this.meteor = { cell: cell, t: 7, max: 7 };
    this.log('meteor', { cell: cell });
  };

  Game.prototype.takeMeteor = function () {
    if (!this.meteor) return null;
    var m = this.meteor;
    this.meteor = null;
    this.star += 3;
    this.comets++;
    this.log('meteorGet', { cell: m.cell });
    return m;
  };

  // ---------------------------------------------------------
  // 8웨이브: 운명의 대융합
  Game.prototype.acceptFusion = function () {
    if (!this.fusionPause) return { err: 'none' };
    this.fusionPause = false;
    this.fusionOffer = false;
    this.fusedUsed = true;
    var list = [], i;
    for (i = 0; i < CELLS; i++) {
      var u = this.board[i];
      if (u && !u.mythic) list.push(i);
    }
    list.sort(function (a, b) {
      return (this.board[b].grade * 1000 + this.board[b].hp) - (this.board[a].grade * 1000 + this.board[a].hp);
    }.bind(this));
    var take = list.slice(0, 3);
    var cell = take.length ? take[0] : this.emptyCells()[0];
    if (cell === undefined) cell = 5;
    for (i = 0; i < take.length; i++) this.board[take[i]] = null;
    this.board[cell] = {
      mythic: 'fate', type: 0, grade: 5, hp: FUSION.hp, maxHp: FUSION.hp,
      cd: 0.45, ttl: 16, born: this.time, flash: 1.5, atkAnim: 0, shieldFx: 0
    };
    this.star += 2;
    this.shake = 1.6;
    this.log('fusion', { cell: cell, name: FUSION.name });
    return { ok: true, cell: cell };
  };

  Game.prototype.declineFusion = function () {
    if (!this.fusionPause) return { err: 'none' };
    this.fusionPause = false;
    this.fusionOffer = false;
    this.fusedUsed = true;
    this.star += 4;
    this.log('fusionSkip', {});
    return { ok: true };
  };

  Game.prototype.fateBeam = function (u, cellIdx) {
    var st = this.unitStats(u);
    var hits = 0;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.hp <= 0) continue;
      this.hit(e, st.atk * (e.boss ? 1.1 : 1), true, '#ffd76a');
      hits++;
    }
    this.shake = 0.7;
    this.log('fateBeam', { x: LAYOUT.colX[cellIdx % COLS], y: LAYOUT.rowY[Math.floor(cellIdx / COLS)], hits: hits });
    return true;
  };

  Game.prototype.bossGimmick = function (b) {
    if (b.gimmick === 'freeze') {
      this.freeze = 2.6;
      this.log('bossFreeze', { name: b.name, color: b.color });
    } else if (b.gimmick === 'drain') {
      b.g2 = true;
      b.spd *= 1.45;
      b.dmg *= 1.2;
      this.log('bossDrain', { name: b.name, color: b.color });
    } else {
      b.g2 = true;
      for (var i = 0; i < 3; i++) {
        var m = this.spawnEnemy('hound');
        m.x = b.x + (i - 1) * 0.05;
        m.y = b.y + 0.03;
      }
      this.log('bossMinions', { name: b.name, color: b.color });
    }
  };

  Game.prototype.spinRoulette = function () {
    var pick;
    if (this.wave === 1) pick = BUFFS[0];              // half price on wave 1: smooth onboarding
    else pick = BUFFS[Math.floor(this.rng() * BUFFS.length)];
    this.buff = pick;
    // apply instant buffs
    if (pick.id === 'star') this.star += 2;
    if (pick.id === 'gold') this.gold += 35;
    this.log('roulette', { id: pick.id, name: pick.name, sub: pick.sub, color: pick.color });
  };

  Game.prototype.spawnBoss = function () {
    var b = BOSSES[Math.min(this.stage, BOSSES.length - 1)];
    var hp = this.waveHp(this.wave) * 18;
    var boss = {
      boss: true, kind: 'boss', name: b.name, color: b.color, eyes: b.eyes,
      lane: 1 + Math.floor(this.rng() * 2), x: 0, y: LAYOUT.spawnY,
      hp: hp, maxHp: hp, spd: 0.028, dmg: this.waveDmg(this.wave) * 1.9, r: b.r,
      atkCd: 1.6, atkTimer: 1.4, slow: 0, flash: 0, t: 0, slamTimer: 5, phase: 0, wob: this.rng() * 6.28, hitT: 0, elite: false,
      gimmick: ['brute', 'freeze', 'drain'][Math.min(2, this.stage)], g2: false, drainAcc: 0
    };
    boss.x = LAYOUT.colX[boss.lane];
    this.enemies.push(boss);
    this.boss = boss;
  };

  Game.prototype.spawnEnemy = function (kind) {
    var w = this.wave;
    if (!kind) {
      var r = this.rng();
      if (w <= 2) kind = r < 0.72 ? 'mote' : 'hound';
      else if (w <= 6) kind = r < 0.45 ? 'mote' : r < 0.75 ? 'hound' : 'brute';
      else if (w <= 10) kind = r < 0.3 ? 'mote' : r < 0.55 ? 'hound' : r < 0.8 ? 'brute' : 'wisp';
      else if (w <= 7) kind = r < 0.18 ? 'mote' : r < 0.4 ? 'hound' : r < 0.6 ? 'brute' : r < 0.78 ? 'wisp' : r < 0.92 ? 'split' : 'elite';
      else kind = r < 0.13 ? 'mote' : r < 0.32 ? 'hound' : r < 0.5 ? 'brute' : r < 0.64 ? 'wisp'
        : r < 0.78 ? 'split' : r < 0.92 ? 'runner' : 'elite';
    }
    var k = ENEMY_KINDS[kind];
    var hp = this.waveHp(w) * k.hp * (0.9 + this.rng() * 0.2);
    if (kind === 'elite') hp *= 2.6;
    var lane = Math.floor(this.rng() * COLS);
    var e = {
      boss: false, kind: kind, name: k.name, color: k.color, lane: lane, pass: !!k.pass,
      x: LAYOUT.colX[lane] + (this.rng() - 0.5) * 0.02,
      y: LAYOUT.spawnY - this.rng() * 0.05,
      hp: hp, maxHp: hp, spd: k.spd * (0.92 + this.rng() * 0.16) * (this.rule && this.rule.id === 'rampage' ? 1.25 : 1),
      dmg: this.waveDmg(w) * k.dmg, r: k.r,
      atkCd: 1.25, atkTimer: 1.0, slow: 0, flash: 0, t: this.rng() * 3,
      elite: kind === 'elite', hitT: 0, wob: this.rng() * 6.28
    };
    this.enemies.push(e);
    return e;
  };

  // ---------------------------------------------------------
  // combat
  Game.prototype.update = function (dt) {
    if (this.phase !== 'battle') { this.deadT += dt; return; }
    if (dt > 0.08) dt = 0.08;
    this.time += dt;
    this.waveT += dt;

    if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; }
    if (this.fusionPause) return;

    var i, u, e;
    if (this.meteor) {
      this.meteor.t -= dt;
      if (this.meteor.t <= 0) { this.log('meteorMiss', { cell: this.meteor.cell }); this.meteor = null; }
    }

    // spawning
    if (this.spawnLeft > 0 && !this.awaitFirst) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.spawnEnemy();
        this.spawnLeft--;
        this.spawnTimer = this.spawnGap * (0.7 + this.rng() * 0.6);
      }
    }

    // auto summon
    if (this.auto && this.autoUnlocked) {
      this.autoT -= dt;
      if (this.autoT <= 0) {
        this.autoT = 0.42;
        if (this.gold >= this.summonCost() && !this.boardFull()) this.summon();
        this.checkTriples();
      }
    }

    if (this.freeze > 0) this.freeze -= dt;

    // units act
    for (i = 0; i < CELLS; i++) {
      u = this.board[i];
      if (!u) continue;
      u.flash = Math.max(0, u.flash - dt * 2.2);
      u.atkAnim = Math.max(0, u.atkAnim - dt * 4);
      u.shieldFx = Math.max(0, u.shieldFx - dt * 2);
      if (u.ttl !== undefined) {
        u.ttl -= dt;
        if (u.ttl <= 0) {
          this.board[i] = null;
          this.log('fateEnd', { cell: i });
          continue;
        }
      }
      if (this.freeze > 0) { u.cd = 0.1; continue; }
      var st = this.unitStats(u);
      if (u.cd > 0) { u.cd -= dt * this.mods.cd; continue; }
      var target = this.pickTarget(this.cellPos(i));
      var acted = false;
      if (u.mythic === 'fate') {
        acted = this.fateBeam(u, i);
      } else if (u.mythic === 'world') {
        this.worldPulse(u, i);
        acted = true;
      } else if (u.mythic === 'chaos') {
        acted = this.chaosLaser(u, i);
      } else if (target) {
        acted = this.unitAttack(u, i, target);
      }
      if (acted) { u.cd = st.cd; u.atkAnim = 1; }
      else u.cd = 0.08;
    }

    // projectiles
    for (i = this.projs.length - 1; i >= 0; i--) {
      var p = this.projs[i];
      p.life -= dt;
      if (p.hit) {                       // beam-style, already resolved
        this.projs.splice(i, 1); continue;
      }
      var dx = p.tx - p.x, dy = p.ty - p.y;
      var d = Math.sqrt(dx * dx + dy * dy);
      var step = p.spd * dt;
      if (d <= step || p.life <= 0) {
        p.x = p.tx; p.y = p.ty;
        this.resolveProj(p);
        this.projs.splice(i, 1);
      } else {
        p.x += dx / d * step; p.y += dy / d * step;
      }
    }

    // enemies
    for (i = this.enemies.length - 1; i >= 0; i--) {
      e = this.enemies[i];
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt * 3);
      e.hitT = Math.max(0, e.hitT - dt);
      if (e.slow > 0) e.slow -= dt;
      var blocked = this.enemyBlocker(e);
      if (blocked >= 0) {
        this.enemyAttack(e, blocked, dt);
      } else {
        var sp = e.spd * (e.slow > 0 ? 0.55 : 1);
        e.y += sp * dt;
        if (e.y > LAYOUT.treeY - 0.02) {
          e.y = LAYOUT.treeY - 0.02;
          this.enemyAttackTree(e, dt);
        }
      }
      if (e.boss) {
        e.slamTimer -= dt;
        if (e.slamTimer <= 0) { e.slamTimer = 6.5; this.bossSlam(e); }
        if (!e.phase && e.hp < e.maxHp * 0.6) { e.phase = 1; this.bossGimmick(e); }
        if (e.gimmick === 'drain' && e.g2) {
          e.drainAcc += dt * 3.2;
          if (e.drainAcc > 1) { this.damageTree(e.drainAcc, e); e.drainAcc = 0; }
        }
      }
      if (e.hp <= 0) this.killEnemy(i);
    }

    // wave clear
    if (this.spawnLeft <= 0 && this.enemies.length === 0 && this.phase === 'battle') {
      this.onWaveClear();
    }
  };

  Game.prototype.pickTarget = function (from) {
    var best = null, bestY = -1;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.hp <= 0) continue;
      var dx = Math.abs(e.x - from.x);
      var dy = from.y - e.y;
      var atTree = e.y > LAYOUT.rowY[ROWS - 1] + 0.1;
      if (!atTree) {
        if (dx > 0.30) continue;
        if (dy > 0.58 || dy < -0.34) continue;
      }
      if (e.y > bestY) { bestY = e.y; best = e; }
    }
    return best;
  };

  Game.prototype.enemyBlocker = function (e) {
    if (e.pass) return -1;
    // nearest occupied cell in this lane whose center is below the enemy
    var c = e.lane;
    for (var r = 0; r < ROWS; r++) {
      var idx = r * COLS + c;
      var u = this.board[idx];
      if (!u) continue;
      var y = LAYOUT.rowY[r];
      if (e.y >= y - LAYOUT.cellH * 0.72 && e.y <= y + LAYOUT.cellH * 0.5) return idx;
      if (e.y < y) return -1;  // next row is lower; not reached yet
    }
    return -1;
  };

  Game.prototype.isDead = function (u) { return u && u.hp <= 0; };

  Game.prototype.enemyAttack = function (e, cellIdx, dt) {
    e.atkTimer -= dt;
    if (e.atkTimer > 0) return;
    e.atkTimer = e.atkCd;
    var u = this.board[cellIdx];
    if (!u) return;
    var dmg = e.dmg;
    // guard units take less
    if (!u.mythic && UNITS[u.type].style === 'guard') dmg *= 0.8;
    u.hp -= dmg;
    u.flash = 0.5;
    this.log('unitHit', { cell: cellIdx, v: Math.round(dmg), color: e.color, x: LAYOUT.colX[cellIdx % COLS], y: LAYOUT.rowY[Math.floor(cellIdx / COLS)] });
    if (u.hp <= 0) {
      this.board[cellIdx] = null;
      this.log('unitDown', { cell: cellIdx, x: LAYOUT.colX[cellIdx % COLS], y: LAYOUT.rowY[Math.floor(cellIdx / COLS)] });
      this.shake = Math.max(this.shake || 0, 0.5);
    }
  };

  Game.prototype.enemyAttackTree = function (e, dt) {
    e.atkTimer -= dt;
    if (e.atkTimer > 0) return;
    e.atkTimer = e.atkCd;
    this.damageTree(e.dmg, e);
  };

  Game.prototype.damageTree = function (v, src) {
    if (this.shield > 0) {
      var use = Math.min(this.shield, v);
      this.shield -= use; v -= use;
    }
    this.tree -= v;
    this.log('treeHit', { v: Math.round(v), x: src ? src.x : 0.5 });
    this.shake = Math.max(this.shake || 0, 0.35);
    if (this.tree > 0 && this.tree < this.treeMax * 0.28 && !this.graceUsed) {
      this.graceUsed = true;
      this.tree = Math.min(this.treeMax, this.tree + this.treeMax * 0.34);
      this.shield = Math.min(this.treeMax * 0.4, this.shield + this.treeMax * 0.12);
      this.log('grace', {});
    }
    if (this.tree <= 0) { this.tree = 0; this.die(); }
  };

  Game.prototype.healTree = function (v) {
    if (v <= 0) return;
    this.tree = Math.min(this.treeMax, this.tree + v);
  };

  Game.prototype.unitAttack = function (u, cellIdx, target) {
    var pos = this.cellPos(cellIdx);
    var st = this.unitStats(u);
    var dmg = st.atk * this.mods.atk;
    var crit = this.rng() < this.mods.crit || (this.buff && this.buff.id === 'crit');
    if (this.buff && this.buff.id === 'crit') dmg *= 1.4;
    if (crit) dmg *= this.mods.critMult;

    var style = u.mythic ? 'fire' : UNITS[u.type].style;
    if (u.mythic === 'world') style = 'water';

    if (style === 'bolt' && !u.mythic) {
      // instant chain
      var chain = [target], last = target;
      var pts = [{ x: pos.x, y: pos.y - 0.03 }, { x: target.x, y: target.y }];
      for (var n = 0; n < 2; n++) {
        var nxt = null, nd = 0.24;
        for (var i = 0; i < this.enemies.length; i++) {
          var e = this.enemies[i];
          if (e.hp <= 0 || chain.indexOf(e) >= 0) continue;
          var dd = Math.abs(e.x - last.x) + Math.abs(e.y - last.y) * 0.6;
          if (dd < nd) { nd = dd; nxt = e; }
        }
        if (!nxt) break;
        chain.push(nxt);
        pts.push({ x: nxt.x, y: nxt.y });
        last = nxt;
      }
      for (var c = 0; c < chain.length; c++) {
        this.hit(chain[c], dmg * (c === 0 ? 1 : 0.62), crit && c === 0, st.color);
      }
      this.log('bolt', { pts: pts, color: st.color });
      return true;
    }
    if (style === 'moon' && !u.mythic) {
      // piercing line up the lane
      var lane = cellIdx % COLS;
      var hits = 0, topY = 0;
      for (var m = 0; m < this.enemies.length; m++) {
        var en = this.enemies[m];
        if (en.hp <= 0) continue;
        if (Math.abs(en.x - LAYOUT.colX[lane]) > 0.14) continue;
        if (en.y > pos.y) continue;
        this.hit(en, dmg * (hits === 0 ? 1 : 0.7), crit, st.color);
        topY = Math.min(topY, en.y - 0.02);
        hits++;
      }
      if (hits) this.log('beam', { x: pos.x, y: pos.y, ty: Math.max(0, topY), color: st.color, w: 1 });
      return hits > 0;
    }
    if (style === 'guard' && !u.mythic) {
      // slow pulse that shields the tree
      this.hit(target, dmg, crit, st.color);
      this.shield = Math.min(this.treeMax * 0.35, this.shield + 3.2 * u.grade);
      u.shieldFx = 1;
      this.log('shield', { v: 3.2 * u.grade });
      return true;
    }
    if (style === 'water' && !u.mythic) {
      this.hit(target, dmg * 0.75, crit, st.color);
      // mends the most wounded ally, and a trickle for the tree
      var hurt = -1, ratio = 0.92;
      for (var w = 0; w < CELLS; w++) {
        var ally = this.board[w];
        if (!ally || ally === u) continue;
        var rr = ally.hp / Math.max(1, ally.maxHp);
        if (rr < ratio) { ratio = rr; hurt = w; }
      }
      if (hurt >= 0) {
        var a2 = this.board[hurt];
        a2.hp = Math.min(a2.maxHp, a2.hp + a2.maxHp * 0.16);
        var p2 = this.cellPos(hurt);
        this.log('unitHeal', { x: p2.x, y: p2.y, v: Math.round(a2.maxHp * 0.16) });
      } else {
        this.healTree(this.treeMax * 0.012 * u.grade);
        this.log('heal', { v: this.treeMax * 0.012 * u.grade, x: pos.x, y: pos.y });
      }
      return true;
    }
    // fire / frost / mythic world projectile
    var p = {
      x: pos.x, y: pos.y - 0.02, tx: target.x, ty: target.y, target: target,
      spd: 0.85, life: 2.2, dmg: dmg, crit: crit, color: st.color,
      style: style, splash: style === 'fire' ? 0.075 : 0, slow: style === 'frost' ? 1.7 : 0,
      grade: u.grade, mythic: u.mythic || null
    };
    if (u.mythic === 'world') { p.style = 'world'; p.splash = 0.12; }
    this.projs.push(p);
    return true;
  };

  Game.prototype.resolveProj = function (p) {
    var t = p.target;
    if (!t || t.hp <= 0) t = this.pickTarget({ x: p.tx, y: p.ty + 0.2 });
    if (!t) return;
    this.hit(t, p.dmg, p.crit, p.color);
    if (p.slow) t.slow = Math.max(t.slow, p.slow);
    if (p.splash) {
      for (var i = 0; i < this.enemies.length; i++) {
        var e = this.enemies[i];
        if (e === t || e.hp <= 0) continue;
        if (Math.abs(e.x - t.x) < p.splash && Math.abs(e.y - t.y) < p.splash * 1.5) {
          this.hit(e, p.dmg * 0.55, false, p.color);
        }
      }
      this.log('splash', { x: t.x, y: t.y, color: p.color, r: p.splash, big: p.mythic !== null });
    }
  };

  Game.prototype.hit = function (e, amount, crit, color) {
    if (!e || e.hp <= 0) return;
    e.hp -= amount;
    e.hitT = 0.2;
    this.log('hit', { x: e.x, y: e.y, v: Math.round(amount), crit: !!crit, color: color, boss: !!e.boss });
  };

  Game.prototype.worldPulse = function (u, cellIdx) {
    var pos = this.cellPos(cellIdx);
    this.healTree(this.treeMax * 0.035);
    this.shield = Math.min(this.treeMax * 0.4, this.shield + 12);
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.hp <= 0) continue;
      if (Math.abs(e.x - pos.x) < 0.5 && Math.abs(e.y - pos.y) < 0.55) {
        this.hit(e, this.unitStats(u).atk * 0.6, false, '#5dffa8');
      }
    }
    this.log('worldPulse', { x: pos.x, y: pos.y });
  };

  Game.prototype.chaosLaser = function (u, cellIdx) {
    var pos = this.cellPos(cellIdx);
    var st = this.unitStats(u);
    var hits = 0;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.hp <= 0) continue;
      if (e.y > pos.y + 0.05) continue;
      if (Math.abs(e.x - pos.x) > 0.62) continue;
      this.hit(e, st.atk, true, '#ff4fa8');
      hits++;
    }
    this.shake = 1;
    this.log('laser', { x: pos.x, y: pos.y, color: '#ff4fa8', big: true });
    return true;
  };

  Game.prototype.bossSlam = function (b) {
    for (var i = 0; i < CELLS; i++) {
      var u = this.board[i];
      if (!u) continue;
      var p = this.cellPos(i);
      if (Math.abs(p.x - b.x) < 0.35 && Math.abs(p.y - b.y) < 0.3) {
        u.hp -= b.dmg * 1.4;
        u.flash = 0.7;
        if (u.hp <= 0) {
          this.board[i] = null;
          this.log('unitDown', { cell: i, x: p.x, y: p.y });
        }
      }
    }
    this.shake = 1.2;
    this.log('slam', { x: b.x, y: b.y, color: b.color });
  };

  Game.prototype.killEnemy = function (idx) {
    var e = this.enemies[idx];
    if (!e) return;
    this.enemies.splice(idx, 1);
    this.kills++;
    for (var fq = 0; fq < CELLS; fq++) {
      if (this.board[fq] && this.board[fq].mythic === 'fate') { this.fusionKills++; break; }
    }
    var gold = Math.round((2.6 + this.wave * 0.55) * this.mods.goldMult * (e.boss ? 14 : e.elite ? 3 : 1) * (this.rule && this.rule.id === 'rampage' ? 1.5 : 1));
    this.gold += gold;
    if (e.kind === 'split' && !e.splitDone) {
      for (var sp2 = 0; sp2 < 2; sp2++) {
        var ko = ENEMY_KINDS.mote;
        var chp = this.waveHp(this.wave) * ko.hp * 0.45;
        var ce = {
          boss: false, kind: 'mote', name: ko.name, color: ko.color, lane: e.lane, pass: false,
          x: e.x + (sp2 ? 0.035 : -0.035), y: e.y + 0.01,
          hp: chp, maxHp: chp, spd: ko.spd * 1.05, dmg: this.waveDmg(this.wave) * ko.dmg * 0.7,
          r: ko.r * 0.85, atkCd: 1.25, atkTimer: 1.0, slow: 0, flash: 0, t: this.rng() * 3,
          elite: false, hitT: 0, wob: this.rng() * 6.28, splitDone: true
        };
        this.enemies.push(ce);
      }
      this.log('splitSpawn', { x: e.x, y: e.y });
    }
    var star = e.boss ? 3 : (e.elite && this.rng() < 0.4 ? 1 : 0);
    this.star += star;
    if (e.boss) { this.boss = null; this.star += 0; this.shake = 1.4; }
    this.log('kill', {
      x: e.x, y: e.y, color: e.color, gold: gold, star: star,
      boss: !!e.boss, big: e.boss || e.elite, kind: e.kind
    });
  };

  Game.prototype.onWaveClear = function () {
    var bonus = Math.round(6 + this.wave * 1.4);
    this.gold += bonus;
    this.star += 1;
    this.healTree(this.treeMax * 0.06);
    this.log('waveClear', { wave: this.wave, gold: bonus });
    if (!this.autoUnlocked && this.wave >= 3) {
      this.autoUnlocked = true;
      this.log('autoUnlock', {});
    }
    if (this.wave >= 12 && !this.endless) {
      this.phase = 'victory';
      this.log('victory', { wave: this.wave, kills: this.kills });
      return;
    }
    this.paused = 1.5;
    var self = this;
    this.log('nextWave', { in: 1.5 });
    this.pendingWave = true;
  };

  // called from update when the pause runs out
  Game.prototype.tickPause = function (dt) {
    if (this.pendingWave) {
      this.paused -= dt;
      if (this.paused <= 0) { this.pendingWave = false; this.startWave(); }
    }
  };

  Game.prototype.die = function () {
    if (this.phase === 'dead') return;
    this.phase = 'dead';
    this.deadT = 0;
    this.log('dead', { wave: this.wave, kills: this.kills });
  };

  Game.prototype.startEndless = function () {
    this.endless = true;
    this.phase = 'battle';
    this.tree = this.treeMax;
    this.shield = 0;
    this.pendingWave = false;
    this.startWave();
    this.log('endless', {});
  };

  Game.prototype.restart = function (seed) {
    this.seed = seed || ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
    this.reset();
  };

  Game.prototype.score = function () {
    return this.wave * 100 + this.kills * 3 + this.merges * 5 + this.jackpots * 50;
  };

  // pause handling inside update: pendingWave uses tickPause
  var _update = Game.prototype.update;
  Game.prototype.update = function (dt) {
    if (this.phase !== 'battle') { this.deadT += dt; return; }
    if (dt > 0.08) dt = 0.08;
    if (this.pendingWave) { this.tickPause(dt); return; }
    _update.call(this, dt);
  };

  return {
    Game: Game, UNITS: UNITS, MYTHICS: MYTHICS, BUFFS: BUFFS, STAGES: STAGES,
    ENEMY_KINDS: ENEMY_KINDS, BOSSES: BOSSES, LAYOUT: LAYOUT,
    COLS: COLS, ROWS: ROWS, CELLS: CELLS,
    GRADE_NAME: GRADE_NAME, GRADE_COLOR: GRADE_COLOR,
    mulberry32: mulberry32, clamp: clamp, lerp: lerp
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = LuckRPG;
