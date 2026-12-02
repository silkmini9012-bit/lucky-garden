/* 운의 정원 — UI + canvas renderer */
(function () {
  'use strict';
  var RAR = LuckRPG.RARITY, TY = LuckRPG.TYPES, REL = LuckRPG.RELICS, STG = LuckRPG.STAGES;
  var EMOJI = ['🐦', '🐈', '🦋', '🦊', '🐸', '🦌', '🐢', '🐺'];
  var $ = function (s) { return document.querySelector(s); };
  var clamp = LuckRPG.clamp;

  var game = null, running = false, auto = false, muted = false;
  var canvas, ctx, view = { w: 360, h: 420, dpr: 1 };
  var stars = [], islands = [], flowers = [];
  var fx = [], floats = [], shake = 0, slowT = 0;
  var lastT = 0, phaseLock = null, modalOpen = null;
  var summonCd = 0, queued = 0, autoCd = 0, autoOn = false;
  var lastToast = 0, lastSummonAt = 0, tipT = 0, goldShown = 0, lastFloater = 0;
  var cutQueue = [], cutT = 0, cutActive = null;
  var firstRun = true, summonCountThisRun = 0;
  var record = loadRecord();
  var ui = {};

  /* ---------------------------------------------------------- */
  function loadRecord() {
    try {
      var r = JSON.parse(localStorage.getItem('ugarden.record.v1') || '{}');
      return { bestStage: r.bestStage || 0, bestWave: r.bestWave || 0, clears: r.clears || 0, runs: r.runs || 0, summons: r.summons || 0, variant: r.variant || 0, bestTime: r.bestTime || 0 };
    } catch (e) { return { bestStage: 0, bestWave: 0, clears: 0, runs: 0, summons: 0, variant: 0, bestTime: 0 }; }
  }
  function saveRecord() { try { localStorage.setItem('ugarden.record.v1', JSON.stringify(record)); } catch (e) { } }

  function init() {
    canvas = $('#cv'); ctx = canvas.getContext('2d');
    ui.field = $('#field'); ui.roster = $('#roster'); ui.banner = $('#banner'); ui.flash = $('#flash');
    ui.hpfill = $('#hud .hpbar i'); ui.hpshield = $('#hud .hpbar u'); ui.hpbar = $('#hud .hpbar'); ui.hptext = $('#hud .hptext');
    ui.gold = $('#hud .goldbox b'); ui.stage = $('#hud .stagebadge b'); ui.stagename = $('#hud .stagebadge span');
    ui.luck = $('#luck i'); ui.luckwrap = $('#luck'); ui.luckLabel = $('#luck b');
    ui.summon = $('#summonBtn'); ui.cost = $('#summonBtn .core small'); ui.auto = $('#autoBtn');
    ui.cutin = $('#cutin'); ui.modal = $('#modal'); ui.sheet = $('#modal .sheet');
    ui.toasts = $('#toasts'); ui.tip = $('#tip'); ui.frenzyTag = $('#frenzyTag');
    ui.remain = $('#remain b'); ui.bossbar = $('#bossbar'); ui.bossfill = $('#bossbar .bb i'); ui.bossname = $('#bossbar .bn span:last-child');

    buildRoster();
    buildStars();
    resize();
    window.addEventListener('resize', resize);
    if (window.ResizeObserver) new ResizeObserver(resize).observe(ui.field);

    $('#startBtn').addEventListener('click', startRun);
    $('#soundBtn').addEventListener('click', toggleSound);
    $('#soundHud').addEventListener('click', toggleSound);
    ui.summon.addEventListener('pointerdown', function (e) { e.preventDefault(); tapSummon(); });
    ui.auto.addEventListener('click', toggleAuto);
    $('#infoBtn').addEventListener('click', showInfo);
    $('#modal').addEventListener('pointerdown', function (e) { if (e.target === ui.modal && modalOpen === 'info') closeModal(); });

    updateTitleRecord();
    updateSoundIcon();
    requestAnimationFrame(loop);
  }

  function buildRoster() {
    ui.roster.innerHTML = '';
    ui.slots = [];
    for (var i = 0; i < 8; i++) {
      var d = document.createElement('div');
      d.className = 'slot empty';
      d.innerHTML = '<span class="em">' + EMOJI[i] + '</span><span class="nm">' + TY[i].name + '</span><span class="pt"><i></i><i></i><i></i><i></i><i></i></span><span class="rar"></span>';
      ui.roster.appendChild(d);
      ui.slots.push(d);
    }
  }

  function buildStars() {
    stars = []; islands = []; flowers = [];
    var i;
    for (i = 0; i < 90; i++) stars.push({ x: Math.random(), y: Math.random() * 0.85, r: 0.5 + Math.random() * 1.5, p: Math.random() * 6.28, s: 0.4 + Math.random() * 1.2 });
    for (i = 0; i < 5; i++) {
      var cx = 8 + Math.random() * 80, cy = 55 + Math.random() * 35, w = 8 + Math.random() * 14;
      islands.push({ x: cx, y: cy, w: w, h: 3 + Math.random() * 4 });
    }
    for (i = 0; i < 26; i++) flowers.push({ x: Math.random(), y: 0.86 + Math.random() * 0.13, c: Math.random() < 0.5 ? '#7df0b6' : (Math.random() < 0.5 ? '#ffd479' : '#b58cff'), s: 0.5 + Math.random() * 1.1, p: Math.random() * 6 });
  }

  function resize() {
    var r = ui.field.getBoundingClientRect();
    view.w = Math.max(240, r.width); view.h = Math.max(180, r.height);
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  }

  /* ---------------------------------------------------------- */
  function startRun() {
    Sfx.unlock();
    game = new LuckRPG.Game();
    window.__ug = { game: game, summon: doSummon, Sfx: Sfx, cut: function (tid, r) { showCutin({ tid: tid || 3, rarity: r || 3, star: 5, variant: null }); },
    holdCut: function (sec) { cutT = sec || 30; },
    endCut: function () { cutT = 0; hideCutin(); } };
    running = true; phaseLock = null; modalOpen = null;
    summonCd = 0; queued = 0; autoCd = 0; auto = false; autoOn = false;
    ui.auto.classList.remove('on'); ui.auto.querySelector('small').textContent = 'OFF';
    goldShown = game.gold;
    summonCountThisRun = 0;
    fx = []; floats = []; shake = 0; slowT = 0; cutQueue = []; cutT = 0;
    closeModal(true);
    $('#title').classList.add('hide');
    ui.hpbar.classList.remove('low');
    refreshRoster(true);
    showBanner('새벽 정원', '황금 버튼을 눌러 씨앗을 피워라', false);
    setTip('황금 버튼을 누르면 씨앗이 피어난다', 4.5);
    if (firstRun) { firstRun = false; }
    saveRecord();
  }

  function restartRun() {
    closeModal(true);
    startRun();
  }

  function toggleAuto() {
    auto = !auto;
    ui.auto.classList.toggle('on', auto);
    ui.auto.querySelector('small').textContent = auto ? 'ON' : 'OFF';
    Sfx.tap();
    setTip(auto ? '자동 피우기 ON — 손을 쉬어도 된다' : '자동 피우기 OFF', 2.2);
  }
  function toggleSound() {
    Sfx.unlock();
    muted = !Sfx.isMuted();
    Sfx.setMuted(muted);
    updateSoundIcon();
  }
  function updateSoundIcon() {
    $('#soundBtn').textContent = muted ? '🔇' : '🔊';
    $('#soundHud').textContent = muted ? '🔇' : '🔊';
  }

  function tapSummon() {
    Sfx.unlock();
    if (!running || !game) return;
    if (game.phase !== 'battle') { return; }
    if (summonCd > 0) { queued = Math.min(3, queued + 1); return; }
    doSummon();
  }

  function doSummon() {
    if (!game || game.phase !== 'battle') return;
    if (ui.remain) ui.remain.textContent = (game.enemies.length + game.spawnLeft);
    var cost = game.summonCost();
    if (game.gold < cost && game.frenzy <= 0) {
      var now = performance.now();
      if (now - lastToast > 550) {
        lastToast = now;
        toast('별가루가 부족하다 · 재앙을 처치하자', '');
        Sfx.error();
      }
      return;
    }
    var before = game.summons;
    game.summon();
    if (game.summons === before) return;
    summonCd = game.frenzy > 0 ? 0.12 : 0.18;
    summonCountThisRun++;
    ui.summon.classList.add('pulse');
    setTimeout(function () { ui.summon.classList.remove('pulse'); }, 240);
    if (navigator.vibrate && summonCountThisRun % 10 === 0) { try { navigator.vibrate(6); } catch (e) { } }
  }

  /* ---------------------------------------------------------- */
  function errBox(msg) {
    var d = document.getElementById('errbox');
    if (!d) return;
    d.style.display = 'block';
    d.textContent = String(msg).slice(0, 500);
  }
  window.addEventListener('error', function (e) { errBox((e.message || '') + ' @' + (e.lineno || 0) + ':' + (e.colno || 0)); });

  function loop(ts) {
    try { loopInner(ts); } catch (e) { errBox((e && e.stack) || e); }
    requestAnimationFrame(loop);
  }

  function loopInner(ts) {
    var dt = lastT ? Math.min(0.05, (ts - lastT) / 1000) : 0.016;
    lastT = ts;
    var time = ts / 1000;

    if (running && game) {
      var edt = dt;
      if (slowT > 0) { slowT -= dt; edt = dt * 0.3; }
      game.update(edt);
      drainEvents();
      if (summonCd > 0) summonCd -= dt;
      if (summonCd <= 0 && queued > 0 && game.phase === 'battle') { queued--; doSummon(); }
      if (auto && game.phase === 'battle') {
        autoCd -= dt;
        if (autoCd <= 0) {
          autoCd = game.frenzy > 0 ? 0.22 : 0.55;
          if (game.gold >= game.summonCost() || game.frenzy > 0) doSummon();
        }
      }
      checkPhase();
      updateHUD(dt);
    }
    if (cutT > 0) {
      cutT -= dt;
      if (cutT <= 0) hideCutin();
    } else if (cutQueue.length) {
      showCutin(cutQueue.shift());
    }
    if (shake > 0) shake = Math.max(0, shake - dt * 42);
    if (tipT > 0) { tipT -= dt; if (tipT <= 0) ui.tip.classList.add('hide'); }

    draw(time, dt);
  }

  function checkPhase() {
    if (!game) return;
    if (game.phase === 'battle' || game.phase === 'dead' || game.phase === 'victory') {
      if (game.phase === 'battle' && modalOpen && modalOpen !== 'info' && modalOpen !== 'weighresult') closeModal(true);
    }
    if (game.phase === 'weigh' && modalOpen !== 'weigh') showWeigh();
    else if (game.phase === 'relic' && modalOpen !== 'relic') showRelic();
    else if (game.phase === 'dead' && modalOpen !== 'dead') showDead();
    else if (game.phase === 'victory' && modalOpen !== 'victory') showVictory();
  }

  /* ---------------------------------------------------------- */
  // Events → juice
  function drainEvents() {
    if (!game) return;
    var evs = game.events;
    if (!evs.length) return;
    var i;
    for (i = 0; i < evs.length; i++) handleEvent(evs[i]);
    game.events.length = 0;
  }

  function handleEvent(e) {
    var now = performance.now();
    switch (e.type) {
      case 'hit':
        hitFx(e.x, e.y, e.color, e.crit, e.v);
        Sfx.hit(e.crit);
        break;
      case 'boom':
        burst(e.x, e.y, e.color, 10, 1.1 * (e.size || 1));
        Sfx.boom(false);
        break;
      case 'chain':
        chainFx(e);
        break;
      case 'kill':
        burst(e.x, e.y, e.color, e.big ? 18 : 7, e.big ? 2 : 1);
        if (e.big) { float('+' + e.gold, e.x, e.y, '#ffd479', 15); Sfx.boom(true); }
        break;
      case 'core':
        shake = Math.max(shake, 7);
        flashScreen('rgba(255,70,100,.35)');
        Sfx.core();
        break;
      case 'grace':
        flashScreen('rgba(255,230,150,.55)');
        healFx(10, 50);
        toast('별의 가호! 나무가 다시 피어났다', 'good');
        Sfx.heal();
        break;
      case 'heal':
        break;
      case 'shield':
        ringFx(11, 50, '#9fd8ff', 1.4);
        break;
      case 'summon':
        onSummonEvent(e);
        break;
      case 'newUnit':
        slotFx(e.tid, true);
        float('새 정령!', null, null, '#9dffc4', 11, e.tid);
        break;
      case 'merge':
        slotFx(e.tid, false);
        Sfx.merge(e.star);
        float('+' + (e.star) + '꽃잎', null, null, RAR[e.rarity].color, 12, e.tid);
        if (e.star === 5) { float('만개 직전!', null, null, '#ffd479', 13, e.tid); }
        if (e.rarity >= 3 && e.star === 1) { }
        break;
      case 'awaken':
        slotFx(e.tid, true);
        burstAtSlot(e.tid, RAR[e.rarity].color, 26, 2);
        toast('개화! <b>' + TY[e.tid].name + '</b>가 ' + RAR[e.rarity].name + '로 피어났다', 'r3');
        shake = Math.max(shake, 10);
        flashScreen('rgba(255,240,190,.5)');
        Sfx.awaken();
        break;
      case 'frenzy':
        Sfx.frenzy();
        ui.frenzyTag.classList.add('on');
        ui.luckwrap.classList.remove('full');
        toast('만개(萬開)! 씨앗이 공짜다', 'r3');
        flashScreen('rgba(230,140,255,.55)');
        shake = Math.max(shake, 12);
        break;
      case 'frenzyEnd':
        ui.frenzyTag.classList.remove('on');
        break;
      case 'wave':
        if (e.boss) { ui.bossbar.classList.add('on'); Sfx.boss(); }
        break;
      case 'boss':
        ui.bossname.textContent = e.name;
        break;
      case 'bossDown':
        ui.bossbar.classList.remove('on');
        break;
      case 'trace':
        toast('운명의 흔적 보상 · +' + e.gold + ' ✦', 'good');
        break;
      case 'waveClear':
        float('+' + e.gold + ' ✦', 50, 20, '#ffd479', 14);
        break;
      case 'stageClear':
        toast('정원이 한 걸음 더 자랐다! 가호를 고르자', 'good');
        break;
      case 'dead':
        break;
      case 'victory':
        break;
      case 'weighOpen':
        break;
      case 'relic':
        Sfx.relic();
        break;
      default: break;
    }
    if (e.t > 0 && e.t < 0.001) { }
  }

  function onSummonEvent(e) {
    var r = e.rarity;
    var t = TY[e.tid];
    refreshRoster(false, e.tid);
    burstAtSlot(e.tid, RAR[r].color, r >= 3 ? 20 : 8, r >= 3 ? 1.6 : 1);
    Sfx.summon(r);
    if (r >= 3) {
      flashScreen(r === 4 ? 'rgba(255,120,220,.55)' : 'rgba(255,235,180,.6)');
      shake = Math.max(shake, r === 4 ? 14 : 9);
      slowT = Math.max(slowT, r === 4 ? 1.0 : 0.55);
      cutQueue.push({ rarity: r, tid: e.tid, star: e.star, variant: e.variant, isNew: e.isNew });
      if (cutQueue.length > 2) cutQueue.shift();
    } else {
      if (r === 2) {
        toast('<b>' + t.name + '</b> · 영웅', 'r3');
      } else if (performance.now() - lastToast > 340 && r === 1) {
        toast(t.name + ' · 희귀', 'r2');
      }
    }
    if (e.variant) {
      setTimeout(function () { toast('돌연변이 각인: <b>' + e.variant.name + '</b> — ' + e.variant.desc, 'r3'); }, 900);
    }
    lastToast = performance.now();
    if (summonCountThisRun === 1) setTip('같은 정령이 나오면 자동으로 융합된다', 4);
    if (summonCountThisRun === 5) setTip('꽃잎 5개가 모이면 개화한다', 4);
  }

  function showCutin(c) {
    cutActive = c;
    ui.cutin.className = 'on' + (c.rarity === 4 ? ' variant' : '');
    var v = c.variant;
    var kick = c.rarity === 4 ? '기 적 이  깨어났다' : '전 설 의  개 화';
    var rar = c.rarity === 4 ? '기적 · 규칙 변이' : '전설';
    ui.cutin.innerHTML = '<div class="rays"></div><div class="glow"></div>' +
      '<div class="ct"><div class="kick">' + kick + '</div>' +
      '<div class="em">' + EMOJI[c.tid] + '</div>' +
      '<div class="nm">' + TY[c.tid].name + '</div>' +
      '<div class="rar">' + rar + ' · ' + c.star + '꽃잎</div>' +
      '<div class="ds">' + (v ? v.name + ' — ' + v.desc : TY[c.tid].desc) + '</div></div>';
    cutT = c.rarity === 4 ? 3.0 : 2.2;
    if (c.rarity === 4 && navigator.vibrate) { try { navigator.vibrate([30, 40, 60]); } catch (e) { } }
  }
  function hideCutin() {
    ui.cutin.className = ''; ui.cutin.innerHTML = ''; cutActive = null;
    if (cutQueue.length) { showCutin(cutQueue.shift()); }
  }

  /* ---------------------------------------------------------- */
  function refreshRoster(force, tid) {
    if (!game) return;
    for (var i = 0; i < 8; i++) {
      var g = game.board[i], el = ui.slots[i];
      if (!g) {
        if (el.dataset.on !== '0') { el.className = 'slot empty'; el.dataset.on = '0'; }
        continue;
      }
      var sig = g.rarity + ':' + g.star + ':' + (g.echo || 0);
      if (!force && el.dataset.sig === sig) continue;
      el.dataset.sig = sig; el.dataset.on = '1';
      var r = RAR[g.rarity];
      el.className = 'slot';
      el.style.setProperty('--rc', r.color);
      var pts = el.querySelectorAll('.pt i');
      for (var k = 0; k < 5; k++) pts[k].className = k < g.star ? 'on' : '';
      var rar = el.querySelector('.rar');
      rar.style.background = r.color;
      rar.style.boxShadow = '0 0 6px ' + r.color;
      el.style.borderColor = g.rarity >= 3 ? r.color : 'rgba(160,170,255,.18)';
      el.style.boxShadow = g.rarity >= 3 ? '0 0 12px ' + r.glow + ' inset' : 'none';
    }
  }

  function slotFx(tid, big) {
    var el = ui.slots[tid];
    if (!el) return;
    el.classList.remove('merge');
    void el.offsetWidth;
    el.classList.add('merge');
    if (big) {
      el.classList.add('flash');
      setTimeout(function () { el.classList.remove('flash'); }, 320);
    }
  }
  function burstAtSlot(tid, color, n, power) {
    var g = game.board[tid];
    var p = LuckRPG.Game.prototype.guardianPos ? game.guardianPos(tid) : { x: 18, y: 50 };
    burst(p.x, p.y, color, n, power);
  }

  /* ---------------------------------------------------------- */
  function updateHUD(dt) {
    if (!game) return;
    var hp = clamp(game.coreHp / game.coreMax, 0, 1);
    ui.hpfill.style.transform = 'scaleX(' + hp + ')';
    ui.hpshield.style.transform = 'scaleX(' + clamp(game.shield / game.coreMax, 0, 1) + ')';
    ui.hptext.textContent = Math.ceil(game.coreHp) + ' / ' + Math.round(game.coreMax);
    ui.hpbar.classList.toggle('low', hp < 0.32);
    goldShown += (game.gold - goldShown) * Math.min(1, dt * 12);
    if (Math.abs(goldShown - game.gold) < 0.5) goldShown = game.gold;
    ui.gold.textContent = Math.round(goldShown);
    var sd = game.stageDef();
    ui.stage.textContent = (game.stage + 1) + '-' + Math.min(5, (game.wave % 5) + 1);
    ui.stagename.textContent = sd.name;
    var lk = game.frenzy > 0 ? 100 : game.luck;
    ui.luck.style.width = clamp(lk, 0, 100) + '%';
    ui.luckLabel.textContent = game.frenzy > 0 ? '만개 ' + Math.ceil(game.frenzy) + 's' : Math.floor(game.luck) + '%';
    ui.luckwrap.classList.toggle('full', game.luck >= 92 && game.frenzy <= 0);
    if (ui.remain) ui.remain.textContent = (game.enemies.length + game.spawnLeft);
    var cost = game.summonCost();
    ui.cost.textContent = game.frenzy > 0 ? '무료' : '✦ ' + cost;
    ui.summon.classList.toggle('cant', game.gold < cost && game.frenzy <= 0);
    ui.summon.classList.toggle('attention', !!game.awaitFirst);
    ui.summon.classList.toggle('free', game.frenzy > 0);
    if (game.boss) {
      ui.bossbar.classList.add('on');
      ui.bossfill.style.transform = 'scaleX(' + clamp(game.boss.hp / game.boss.maxHp, 0, 1) + ')';
      ui.bossname.textContent = game.boss.name;
    } else {
      ui.bossbar.classList.remove('on');
    }
  }

  /* ---------------------------------------------------------- */
  // Modals
  function openModal(kind, html) {
    modalOpen = kind;
    ui.sheet.innerHTML = html;
    ui.modal.classList.remove('hidden');
  }
  function closeModal(force) {
    ui.modal.classList.add('hidden');
    if (!force) modalOpen = null; else modalOpen = null;
    ui.sheet.innerHTML = '';
  }

  function showRelic() {
    if (!game) return;
    var list = game.relicChoices;
    if (!list.length) return;
    var html = '<h2>정원의 가호</h2><div class="sub">새벽이 밝았다. 하나를 골라 정원에 새기자.</div><div class="cards">';
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      html += '<button class="card" data-relic="' + i + '"><span class="ic">' + r.icon + '</span><span class="tx"><b>' + r.name + '</b><span>' + r.desc + '</span></span><span class="tag">' + r.tag + '</span></button>';
    }
    html += '</div>';
    openModal('relic', html);
    var btns = ui.sheet.querySelectorAll('[data-relic]');
    for (var k = 0; k < btns.length; k++) {
      btns[k].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-relic'), 10);
        var rr = game.relicChoices[idx];
        game.chooseRelic(idx);
        closeModal(true);
        toast('가호 획득: <b>' + (rr ? rr.name : '') + '</b>', 'good');
        Sfx.relic();
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { } }
      });
    }
  }

  function showWeigh() {
    if (!game) return;
    var meta = game.weighMeta || { lucky: 1, curse: 2 };
    var html = '<h2>운명의 씨앗</h2><div class="sub">세 개의 씨앗 중 하나를 골라 심어라.<br>' +
      '<b style="color:#ffd479">기적의 씨앗 ' + meta.lucky + '개</b> · <b style="color:#ff8aa8">재앙의 씨앗 ' + meta.curse + '개</b>' +
      (game.stageDef().gim === 'curse' ? '<br>저주받은 밤 — 보상도 재앙도 두 배' : '') + '</div><div class="seedrow">';
    for (var i = 0; i < 3; i++) html += '<button class="seed" data-seed="' + i + '">🌰<span>심기</span></button>';
    html += '</div><button class="safe" id="safeBtn">이번엔 심지 않기 · +12 ✦</button>';
    openModal('weigh', html);
    var seeds = ui.sheet.querySelectorAll('[data-seed]');
    for (var k = 0; k < seeds.length; k++) {
      seeds[k].addEventListener('click', function () {
        var idx = parseInt(this.getAttribute('data-seed'), 10);
        var res = game.weighPick(idx);
        weighResult(res);
      });
    }
    ui.sheet.querySelector('#safeBtn').addEventListener('click', function () {
      var res = game.weighPick('safe');
      weighResult(res);
    });
  }

  function weighResult(res) {
    if (!res) { closeModal(true); return; }
    var good = res.kind === 'good';
    var html = '<h2>' + (good ? '기적의 씨앗' : res.kind === 'bad' ? '재앙의 씨앗' : '안전한 선택') + '</h2>' +
      '<div class="sub" style="font-size:14px;color:' + (good ? '#9fffc8' : res.kind === 'bad' ? '#ff9fb4' : '#cfe0ff') + '">' + res.text + '<br><span style="font-size:11px;color:#aab3dd">' + res.sub + '</span></div>';
    modalOpen = 'weighresult';
    ui.sheet.innerHTML = html;
    if (good) { Sfx.legendary(); flashScreen('rgba(180,255,200,.35)'); }
    else if (res.kind === 'bad') { Sfx.core(); shake = Math.max(shake, 8); flashScreen('rgba(255,60,90,.3)'); }
    else { Sfx.tap(); }
    clearTimeout(weighResult.timer);
    weighResult.timer = setTimeout(function () { if (modalOpen === 'weighresult') closeModal(true); }, 1250);
  }

  function showDead() {
    if (!game) return;
    running = true;
    var st = Math.min(7, game.stage + 1);
    var time = Math.round(game.time);
    if (st > record.bestStage) record.bestStage = st;
    if (game.wave > record.bestWave) record.bestWave = game.wave;
    record.runs++; record.summons += game.summons; record.variant += game.variantCount;
    saveRecord();
    Sfx.dead();
    var html = '<h2>정원이 잠들었다</h2><div class="sub">' + sdName(game.stage) + ' · ' + Math.min(5, game.wave % 5 + 1) + '번째 별에서 쓰러졌다.<br>다시 씨앗을 심으면 더 멀리 갈 수 있다.</div>';
    html += statsHtml();
    html += '<button class="bigstart" id="retryBtn" style="height:56px;font-size:19px;border-radius:16px">다시 피우기<small>한 번 더, 운을 믿어라</small></button>';
    html += '<button class="close" id="deadInfo">확률 · 도감 보기</button>';
    openModal('dead', html);
    $('#retryBtn').addEventListener('click', restartRun);
    $('#deadInfo').addEventListener('click', showInfo);
  }

  function showVictory() {
    if (!game) return;
    record.clears++; record.runs++; record.summons += game.summons; record.variant += game.variantCount;
    if (game.stage + 1 > record.bestStage) record.bestStage = game.stage + 1;
    saveRecord();
    Sfx.win();
    var html = '<h2>정원을 되찾았다</h2><div class="sub">검은 태양이 꺼지고, 별이 다시 피어났다.<br>이제 끝없는 밤이 기다린다.</div>';
    html += statsHtml();
    html += '<button class="bigstart" id="endlessBtn" style="height:56px;font-size:19px;border-radius:16px">끝없는 밤<small>기록에 도전한다</small></button>';
    html += '<button class="close" id="againBtn">새 정원에서 다시 시작</button>';
    openModal('victory', html);
    $('#endlessBtn').addEventListener('click', function () {
      closeModal(true);
      game.startEndless();
      showBanner('끝없이 피어나는 정원', '여기에는 마지막 꽃이 없다', true);
    });
    $('#againBtn').addEventListener('click', restartRun);
  }

  function statsHtml() {
    var mins = Math.floor(game.time / 60), secs = Math.round(game.time % 60);
    var varc = 0;
    for (var i = 0; i < 5; i++) if (i === 4) varc = game.rarityCount[4];
    var html = '<div class="stats">';
    html += stat('도달', sdName(game.stage), '');
    html += stat('피운 씨앗', game.summons + '회', '');
    html += stat('전설', game.rarityCount[3] + '회', '');
    html += stat('기적', game.rarityCount[4] + '회', '');
    html += stat('처치', game.kills + '', '');
    html += stat('시간', mins + '분 ' + (secs < 10 ? '0' : '') + secs + '초', '');
    html += '</div>';
    return html;
  }
  function stat(label, value) { return '<div class="stat"><span>' + label + '</span><b>' + value + '</b></div>'; }

  function showInfo() {
    var rates = '<table class="rates"><tr><td>등급</td><td>기본 확률</td></tr>';
    var total = 0, i;
    for (i = 0; i < 5; i++) total += RAR[i].weight;
    for (i = 0; i < 5; i++) {
      rates += '<tr><td style="color:' + RAR[i].color + '">' + RAR[i].name + '</td><td>' + (RAR[i].weight / total * 100).toFixed(1) + '%</td></tr>';
    }
    rates += '</table>';
    var gal = '<div class="gallery">';
    for (i = 0; i < 8; i++) gal += '<div class="gcell"><span>' + EMOJI[i] + '</span><b>' + TY[i].name + '</b><i>' + TY[i].role + ' · ' + TY[i].elem + '</i></div>';
    gal += '</div>';
    var pity = '';
    if (game) {
      pity = '<div class="stats" style="margin:8px 0 2px">' +
        stat('전설 천장', Math.max(0, 50 - game.pityLegend) + '회 남음') +
        stat('기적 천장', Math.max(0, 180 - game.pityVariant) + '회 남음') + '</div>';
    }
    var html = '<h2>운명의 확률표</h2><div class="sub">10회마다 최소 희귀 · 50회 전설 확정 · 180회 기적 확정<br>피울 때마다 흔적이 쌓여 50%에서 보상, 100%에서 만개.</div>' + pity +
      rates + '<div class="sub" style="margin-top:10px">정원의 정령 8종 — 같은 정령이 나오면 자동 융합</div>' + gal +
      '<button class="close" id="infoClose">닫기</button>';
    openModal('info', html);
    $('#infoClose').addEventListener('click', function () { closeModal(true); });
  }

  function updateTitleRecord() {
    var el = $('#recordLine');
    if (!el) return;
    if (!record.runs) { el.textContent = '첫 씨앗을 심어보세요 · 이동 없이 버튼 하나'; return; }
    el.textContent = '최고 기록 ' + (record.bestStage || 1) + '단계 · ' + record.runs + '번의 정원 · 클리어 ' + record.clears + '회';
  }

  /* ---------------------------------------------------------- */
  // Canvas
  function draw(time, dt) {
    var w = view.w, h = view.h;
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    var sx = shake ? (Math.random() - 0.5) * shake : 0;
    var sy = shake ? (Math.random() - 0.5) * shake : 0;
    ctx.save();
    ctx.translate(sx, sy);

    drawSky(time, w, h);
    drawIslands(w, h);
    drawGround(time, w, h);
    if (game) {
      drawTree(time, w, h);
      drawGuardians(time, w, h);
      drawEnemies(time, w, h);
      drawProjectiles(w, h);
    }
    drawParticles(dt, w, h);
    drawFireflies(time, w, h);
    drawPetals(time, w, h);
    ctx.restore();
  }

  function drawPetals(time, w, h) {
    for (var i = 0; i < 9; i++) {
      var t = time * 0.12 + i * 1.7;
      var x = ((i * 0.11 + 0.06 * Math.sin(t)) % 1) * w;
      var y = ((i * 0.09 + t * 0.03) % 1) * h * 0.85;
      var a = 0.18 + 0.2 * Math.abs(Math.sin(t * 1.3));
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.6);
      ctx.fillStyle = 'rgba(255,190,220,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(0, 0, 3, 1.4, 0, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  function drawFireflies(time, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < 14; i++) {
      var t = time * (0.25 + (i % 4) * 0.08) + i * 2.4;
      var x = (0.12 + 0.82 * ((i * 0.137 + 0.5 * Math.sin(t * 0.6)) % 1)) * w;
      var y = (0.3 + 0.55 * ((i * 0.21 + 0.12 * Math.cos(t)) % 1)) * h;
      var a = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.7));
      ctx.fillStyle = 'rgba(210,255,190,' + a.toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(x, y, 1.4, 0, 6.283); ctx.fill();
    }
    ctx.restore();
  }

  function drawSky(time, w, h) {
    var tint = game ? game.stageDef().tint : '#6f8cff';
    var g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0a0524');
    g.addColorStop(0.5, '#120a35');
    g.addColorStop(1, '#1d0f3e');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    var tg = ctx.createRadialGradient(w * 0.5, -h * 0.1, 10, w * 0.5, -h * 0.1, h * 0.75);
    tg.addColorStop(0, hexA(tint, 0.16));
    tg.addColorStop(1, hexA(tint, 0));
    ctx.fillStyle = tg; ctx.fillRect(0, 0, w, h);
    // moon
    var mx = w * 0.82, my = h * 0.14, mr = w * 0.075;
    var mg = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3);
    mg.addColorStop(0, 'rgba(255,245,210,.75)');
    mg.addColorStop(0.35, 'rgba(200,180,255,.16)');
    mg.addColorStop(1, 'rgba(120,100,255,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(mx, my, mr * 3, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(255,250,232,.92)';
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.283); ctx.fill();
    ctx.fillStyle = 'rgba(200,195,235,.25)';
    ctx.beginPath(); ctx.arc(mx - mr * 0.25, my - mr * 0.2, mr * 0.18, 0, 6.283); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + mr * 0.3, my + mr * 0.15, mr * 0.12, 0, 6.283); ctx.fill();

    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      var a = 0.35 + 0.65 * Math.abs(Math.sin(time * s.s + s.p));
      ctx.fillStyle = 'rgba(220,230,255,' + (a * 0.85).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(s.x * w, s.y * h, s.r, 0, 6.283); ctx.fill();
    }
    // constellation lines
    ctx.strokeStyle = 'rgba(150,170,255,.12)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(w * 0.62, h * 0.06); ctx.lineTo(w * 0.7, h * 0.12); ctx.lineTo(w * 0.78, h * 0.05); ctx.lineTo(w * 0.88, h * 0.09);
    ctx.stroke();
  }

  function drawIslands(w, h) {
    for (var i = 0; i < islands.length; i++) {
      var s = islands[i];
      var x = s.x / 100 * w, y = s.y / 100 * h;
      ctx.fillStyle = 'rgba(20,10,44,.55)';
      ctx.beginPath();
      ctx.moveTo(x - s.w, y);
      ctx.quadraticCurveTo(x, y - s.h * 1.6, x + s.w, y);
      ctx.quadraticCurveTo(x, y + s.h * 1.2, x - s.w, y);
      ctx.fill();
      ctx.fillStyle = 'rgba(90,60,160,.18)';
      ctx.beginPath(); ctx.ellipse(x, y - s.h * 0.3, s.w * 0.7, s.h * 0.5, 0, 0, 6.283); ctx.fill();
    }
  }

  function drawGround(time, w, h) {
    var y = h * 0.86;
    var g = ctx.createLinearGradient(0, y, 0, h);
    g.addColorStop(0, 'rgba(20,40,50,0)');
    g.addColorStop(0.35, 'rgba(24,52,54,.7)');
    g.addColorStop(1, 'rgba(10,30,32,.95)');
    ctx.fillStyle = g; ctx.fillRect(0, y - 10, w, h - y + 10);
    ctx.strokeStyle = 'rgba(70,150,120,.25)'; ctx.lineWidth = 1;
    for (var k = 0; k < 18; k++) {
      var gx = (k * 0.058 + 0.02) * w;
      var gh = 6 + (k % 4) * 4;
      ctx.beginPath(); ctx.moveTo(gx, h); ctx.quadraticCurveTo(gx + 3, h - gh, gx + 1, h - gh - 2); ctx.stroke();
    }
    for (var i = 0; i < flowers.length; i++) {
      var f = flowers[i];
      var fx2 = f.x * w, fy = f.y * h;
      var a = 0.4 + 0.4 * Math.sin(time * 1.2 + f.p);
      ctx.globalAlpha = a; ctx.fillStyle = f.c;
      ctx.shadowColor = f.c; ctx.shadowBlur = 8;
      ctx.beginPath(); ctx.arc(fx2, fy, f.s * 1.6, 0, 6.283); ctx.fill();
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
  }

  function drawTree(time, w, h) {
    var hp = game ? clamp(game.coreHp / game.coreMax, 0, 1) : 1;
    var cx = w * 0.072, base = h * 1.0;
    var sway = Math.sin(time * 0.7) * w * 0.004;
    // glow
    var col = hp > 0.45 ? '125,240,190' : hp > 0.22 ? '255,210,120' : '255,110,130';
    var g = ctx.createRadialGradient(cx, h * 0.45, 4, cx, h * 0.45, w * 0.33);
    g.addColorStop(0, 'rgba(' + col + ',.26)');
    g.addColorStop(0.5, 'rgba(' + col + ',.09)');
    g.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, h * 0.45, w * 0.33, 0, 6.283); ctx.fill();

    // trunk
    ctx.strokeStyle = 'rgba(70,48,90,.95)';
    ctx.lineCap = 'round';
    ctx.lineWidth = w * 0.035;
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.01, base);
    ctx.quadraticCurveTo(cx - w * 0.02, h * 0.68, cx + sway, h * 0.46);
    ctx.stroke();
    ctx.lineWidth = w * 0.018;
    ctx.beginPath();
    ctx.moveTo(cx, h * 0.6);
    ctx.quadraticCurveTo(cx - w * 0.09, h * 0.52, cx - w * 0.13, h * 0.4);
    ctx.moveTo(cx, h * 0.54);
    ctx.quadraticCurveTo(cx + w * 0.1, h * 0.48, cx + w * 0.14, h * 0.36);
    ctx.moveTo(cx, h * 0.5);
    ctx.quadraticCurveTo(cx + w * 0.02, h * 0.36, cx + w * 0.06, h * 0.28);
    ctx.stroke();

    // canopy
    var blobs = [[0.02, 0.28, 0.14], [-0.05, 0.36, 0.11], [0.09, 0.38, 0.10], [-0.01, 0.18, 0.10], [0.07, 0.5, 0.08], [-0.07, 0.48, 0.075], [0.13, 0.25, 0.08], [-0.1, 0.26, 0.07]];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var bx = cx + (b[0] * w) + sway, by = h * b[1], br = w * b[2];
      var rg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
      rg.addColorStop(0, 'rgba(' + col + ',.55)');
      rg.addColorStop(0.55, 'rgba(' + col + ',.18)');
      rg.addColorStop(1, 'rgba(' + col + ',0)');
      ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(bx, by, br, 0, 6.283); ctx.fill();
    }
    // leaves/sparkles
    for (var k = 0; k < 14; k++) {
      var a = time * 0.4 + k * 0.9;
      var lx = cx + Math.cos(a) * w * (0.06 + (k % 4) * 0.03);
      var ly = h * (0.24 + (k % 5) * 0.05) + Math.sin(a * 1.3) * 6;
      ctx.fillStyle = 'rgba(255,235,170,' + (0.3 + 0.4 * Math.abs(Math.sin(a * 2))) + ')';
      ctx.beginPath(); ctx.arc(lx, ly, 1.5, 0, 6.283); ctx.fill();
    }
    // hanging light vines
    for (var v = 0; v < 5; v++) {
      var vx = cx + (-0.06 + v * 0.035) * w;
      var vy = h * (0.26 + (v % 3) * 0.04);
      ctx.strokeStyle = hexA('#bfffd0', 0.18); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(vx, vy); ctx.quadraticCurveTo(vx + 4, vy + h * 0.06, vx - 3, vy + h * 0.11); ctx.stroke();
      for (var q = 0; q < 3; q++) {
        ctx.fillStyle = 'rgba(255,240,170,' + (0.35 + 0.3 * Math.sin(time * 1.6 + v + q)) + ')';
        ctx.beginPath(); ctx.arc(vx + Math.sin(q * 2 + v) * 3, vy + h * (0.04 + q * 0.025), 1.3, 0, 6.283); ctx.fill();
      }
    }
    // life ring at base
    if (game) {
      ctx.strokeStyle = 'rgba(' + col + ',.35)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(cx, h * 0.93, w * 0.06, w * 0.016, 0, 0, 6.283); ctx.stroke();
    }
  }

  function X(v) { return v / 100 * view.w; }
  function Y(v) { return v / 100 * view.h; }

  function drawGuardians(time, w, h) {
    for (var i = 0; i < 8; i++) {
      var g = game.board[i];
      if (!g) continue;
      var p = game.guardianPos(i);
      var x = X(p.x), y = Y(p.y);
      var t = TY[i], r = RAR[g.rarity];
      var pulse = 1 + 0.06 * Math.sin(time * 2 + i);
      var size = (7.4 + g.rarity * 1.0 + g.star * 0.45) * (view.w / 390);
      // aura
      var ag = ctx.createRadialGradient(x, y, 1, x, y, size * 3.4);
      ag.addColorStop(0, r.color.replace('#', 'rgba(').length ? hexA(r.color, 0.35) : r.color);
      ag.addColorStop(0.55, hexA(t.color, 0.12));
      ag.addColorStop(1, hexA(t.color, 0));
      ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(x, y, size * 3.4, 0, 6.283); ctx.fill();
      // rune ring
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * (0.4 + i * 0.03));
      ctx.strokeStyle = hexA(r.color, 0.55);
      ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.arc(0, 0, size * 1.55, 0.3, 2.4); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, size * 1.55, 3.45, 5.6); ctx.stroke();
      ctx.rotate(-time * 0.8);
      ctx.strokeStyle = hexA(t.color, 0.3);
      ctx.beginPath(); ctx.arc(0, 0, size * 1.95, 0, 6.283); ctx.stroke();
      ctx.restore();
      // body
      ctx.save();
      ctx.translate(x, y);
      var bodyG = ctx.createRadialGradient(-size * 0.3, -size * 0.3, 1, 0, 0, size * 1.15);
      bodyG.addColorStop(0, '#ffffff');
      bodyG.addColorStop(0.22, t.color);
      bodyG.addColorStop(1, hexA(t.color, 0.15));
      ctx.fillStyle = bodyG;
      ctx.beginPath(); ctx.arc(0, 0, size * pulse, 0, 6.283); ctx.fill();
      // glyph
      ctx.globalAlpha = 0.95;
      glyph(t.glyph, 0, 0, size * 0.85, '#fff9e8');
      ctx.globalAlpha = 1;
      ctx.restore();
      // petals (star count)
      for (var s = 0; s < g.star; s++) {
        var ang = time * 0.9 + s * (6.283 / 5);
        var px = x + Math.cos(ang) * size * 2.35;
        var py = y + Math.sin(ang) * size * 1.15;
        ctx.fillStyle = '#ffe6a8';
        ctx.beginPath(); ctx.arc(px, py, 1.6, 0, 6.283); ctx.fill();
      }
      if (g.rarity >= 3) {
        ctx.fillStyle = hexA(r.color, 0.9);
        ctx.font = '700 8px "Apple SD Gothic Neo",sans-serif';
        ctx.textAlign = 'center';
      }
    }
  }

  function drawEnemies(time, w, h) {
    for (var i = 0; i < game.enemies.length; i++) {
      var e = game.enemies[i];
      var x = X(e.x), y = Y(e.y);
      var r = e.r * (view.w / 390) * 3.2;
      if (e.boss) {
        // boss aura
        var bg = ctx.createRadialGradient(x, y, 1, x, y, r * 3);
        bg.addColorStop(0, hexA(e.color, 0.4));
        bg.addColorStop(1, hexA(e.color, 0));
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, r * 3, 0, 6.283); ctx.fill();
        ctx.save(); ctx.translate(x, y); ctx.rotate(time * 0.5);
        ctx.strokeStyle = hexA(e.color, 0.7); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, r * 1.7, 0, 4.4); ctx.stroke();
        ctx.restore();
      }
      // body wobble
      ctx.fillStyle = e.color;
      ctx.beginPath();
      var pts = 9;
      for (var k = 0; k < pts; k++) {
        var a = k / pts * 6.283;
        var wob = 1 + 0.12 * Math.sin(time * 3 + i + k * 1.7);
        var px = x + Math.cos(a) * r * wob;
        var py = y + Math.sin(a) * r * wob * 0.92;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      var eg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.4, 1, x, y, r);
      eg.addColorStop(0, hexA(e.color, 0.95));
      eg.addColorStop(1, hexA(e.color, 0.55));
      ctx.fillStyle = eg; ctx.fill();
      // thorns
      ctx.fillStyle = hexA(e.color, 0.75);
      for (var th = 0; th < 6; th++) {
        var ta = time * 0.6 + th * 1.05 + i;
        var tx = x + Math.cos(ta) * r * 1.02, ty = y + Math.sin(ta) * r * 0.95;
        ctx.beginPath();
        ctx.moveTo(tx + Math.cos(ta) * r * 0.5, ty + Math.sin(ta) * r * 0.5);
        ctx.lineTo(tx + Math.cos(ta + 0.35) * r * 0.18, ty + Math.sin(ta + 0.35) * r * 0.18);
        ctx.lineTo(tx + Math.cos(ta - 0.35) * r * 0.18, ty + Math.sin(ta - 0.35) * r * 0.18);
        ctx.closePath(); ctx.fill();
      }
      // eyes
      ctx.fillStyle = '#ffefc9';
      ctx.beginPath(); ctx.arc(x - r * 0.32, y - r * 0.1, r * 0.12, 0, 6.283); ctx.fill();
      ctx.beginPath(); ctx.arc(x + r * 0.32, y - r * 0.1, r * 0.12, 0, 6.283); ctx.fill();
      // hp bar
      if (e.hp < e.maxHp) {
        var bw = r * 2.2, bh = 2.4;
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        ctx.fillRect(x - bw / 2, y - r - 7, bw, bh);
        ctx.fillStyle = e.boss ? '#ff6a9c' : e.elite ? '#ffd479' : '#ff8a9c';
        ctx.fillRect(x - bw / 2, y - r - 7, bw * clamp(e.hp / e.maxHp, 0, 1), bh);
      }
      // attack link
      if (e.x <= (e.ranged ? 36 : 26) && e.atkCd < 0.35) {
        ctx.strokeStyle = hexA('#ff5a7a', 0.5 + 0.4 * Math.sin(time * 20));
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(X(9), Y(50)); ctx.stroke();
      }
    }
  }

  function drawProjectiles(w, h) {
    for (var i = 0; i < game.projs.length; i++) {
      var p = game.projs[i];
      var x = X(p.x), y = Y(p.y);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = hexA(p.color, 0.65);
      ctx.lineWidth = p.crit ? 3 : 2;
      ctx.beginPath(); ctx.moveTo(x, y);
      ctx.lineTo(x - (w * 0.02), y + Math.sin(i) * 2); ctx.stroke();
      ctx.fillStyle = p.crit ? '#fff3c4' : '#ffffff';
      ctx.beginPath(); ctx.arc(x, y, p.crit ? 3.4 : 2.4, 0, 6.283); ctx.fill();
      ctx.fillStyle = hexA(p.color, 0.35);
      ctx.beginPath(); ctx.arc(x, y, p.crit ? 9 : 6, 0, 6.283); ctx.fill();
      ctx.restore();
    }
  }

  function glyph(kind, x, y, s, color) {
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, s * 0.16);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    var i, a;
    if (kind === 'star') {
      ctx.beginPath();
      for (i = 0; i < 10; i++) {
        a = -Math.PI / 2 + i * Math.PI / 5;
        var rr = i % 2 === 0 ? s : s * 0.42;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
        else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      ctx.closePath(); ctx.fill();
    } else if (kind === 'bolt') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.15, -s); ctx.lineTo(s * 0.55, -s * 0.1); ctx.lineTo(s * 0.1, -s * 0.05);
      ctx.lineTo(s * 0.35, s); ctx.lineTo(-s * 0.55, s * 0.05); ctx.lineTo(-s * 0.05, 0);
      ctx.closePath(); ctx.fill();
    } else if (kind === 'snow') {
      for (i = 0; i < 6; i++) {
        a = i * Math.PI / 3;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6);
        ctx.lineTo(Math.cos(a + 0.5) * s * 0.85, Math.sin(a + 0.5) * s * 0.85); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * s * 0.6, Math.sin(a) * s * 0.6);
        ctx.lineTo(Math.cos(a - 0.5) * s * 0.85, Math.sin(a - 0.5) * s * 0.85); ctx.stroke();
      }
    } else if (kind === 'flame') {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.75, -s * 0.2, s * 0.55, s * 0.75, 0, s);
      ctx.bezierCurveTo(-s * 0.55, s * 0.75, -s * 0.75, -s * 0.2, 0, -s);
      ctx.fill();
    } else if (kind === 'drop') {
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.7, 0, s * 0.6, s * 0.85, 0, s * 0.9);
      ctx.bezierCurveTo(-s * 0.6, s * 0.85, -s * 0.7, 0, 0, -s);
      ctx.fill();
    } else if (kind === 'moon') {
      ctx.beginPath(); ctx.arc(0, 0, s * 0.72, -2.1, 2.1); ctx.stroke();
      ctx.beginPath(); ctx.arc(s * 0.18, 0, s * 0.72, 2.0, -2.0, true); ctx.stroke();
    } else if (kind === 'shield') {
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, -s * 0.55); ctx.lineTo(s * 0.62, s * 0.25);
      ctx.quadraticCurveTo(s * 0.4, s * 0.8, 0, s); ctx.quadraticCurveTo(-s * 0.4, s * 0.8, -s * 0.62, s * 0.25);
      ctx.lineTo(-s * 0.75, -s * 0.55); ctx.closePath(); ctx.fill();
    } else {
      ctx.beginPath();
      for (i = 0; i < 8; i++) {
        a = i * Math.PI / 4;
        var rr2 = i % 2 === 0 ? s : s * 0.3;
        if (i === 0) ctx.moveTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
        else ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
      }
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function hexA(hex, a) {
    if (hex.charAt(0) !== '#') return hex;
    var h = hex.slice(1);
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }

  /* particles */
  function hitFx(gx, gy, color, crit, amount) {
    var x = X(gx), y = Y(gy);
    for (var i = 0; i < (crit ? 5 : 2); i++) {
      fx.push({ x: x, y: y, vx: (Math.random() - 0.5) * 90, vy: (Math.random() - 0.6) * 90, life: 0.28 + Math.random() * 0.2, max: 0.4, r: 1 + Math.random() * 1.6, c: color });
    }
    if (crit) fx.push({ ring: true, x: x, y: y, r: 1, vr: 90, life: 0.3, max: 0.3, c: '#fff0b8' });
    if (amount !== undefined && performance.now() - lastFloater > 70) {
      lastFloater = performance.now();
      floats.push({ x: x + (Math.random() - 0.5) * 8, y: y - 4, v: amount, life: 0.6, max: 0.6, c: crit ? '#fff0a8' : '#ffe9d0', size: crit ? 16 : 12 });
    }
  }
  function burst(gx, gy, color, n, power) {
    var x = X(gx), y = Y(gy);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.283, sp = (30 + Math.random() * 110) * power;
      fx.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4 + Math.random() * 0.5, max: 0.9, r: 1.4 + Math.random() * 2.4, c: color });
    }
    fx.push({ ring: true, x: x, y: y, r: 2, vr: 70 * power, life: 0.42, max: 0.42, c: color });
  }
  function ringFx(gx, gy, color, power) {
    fx.push({ ring: true, x: X(gx), y: Y(gy), r: 2, vr: 80 * power, life: 0.5, max: 0.5, c: color });
  }
  function chainFx(e) {
    var x1 = X(e.x), y1 = Y(e.y), x2 = X(e.x2), y2 = Y(e.y2);
    fx.push({ line: true, x: x1, y: y1, x2: x2, y2: y2, life: 0.18, max: 0.18, c: e.color });
  }
  function healFx(gx, gy) {
    for (var i = 0; i < 12; i++) {
      fx.push({ x: X(gx) + (Math.random() - 0.5) * 30, y: Y(gy) + Math.random() * 40, vx: 0, vy: -40 - Math.random() * 50, life: 0.7, max: 0.7, r: 1.6, c: '#9dffc4' });
    }
  }

  function float(text, gx, gy, color, size, tid) {
    var x, y;
    if (gx === null && tid !== undefined) {
      var p = game.guardianPos(tid);
      x = X(p.x); y = Y(p.y) - 18;
    } else { x = X(gx); y = Y(gy); }
    floats.push({ text: String(text), x: x, y: y, life: 0.9, max: 0.9, c: color || '#fff', size: size || 11 });
  }

  function drawParticles(dt, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = fx.length - 1; i >= 0; i--) {
      var p = fx[i];
      p.life -= dt;
      if (p.life <= 0) { fx.splice(i, 1); continue; }
      var a = clamp(p.life / p.max, 0, 1);
      if (p.ring) {
        p.r += p.vr * dt;
        ctx.strokeStyle = hexA(p.c, a * 0.7); ctx.lineWidth = 2 * a;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.stroke();
      } else if (p.line) {
        ctx.strokeStyle = hexA(p.c, a); ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x2, p.y2); ctx.stroke();
      } else {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 90 * dt;
        ctx.fillStyle = hexA(p.c, a);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * a, 0, 6.283); ctx.fill();
      }
    }
    ctx.restore();
    ctx.textAlign = 'center';
    for (var k = floats.length - 1; k >= 0; k--) {
      var f = floats[k];
      f.life -= dt;
      if (f.life <= 0) { floats.splice(k, 1); continue; }
      var al = clamp(f.life / f.max, 0, 1);
      f.y -= 26 * dt;
      ctx.font = '700 ' + f.size + 'px "Black Han Sans","Apple SD Gothic Neo",sans-serif';
      ctx.fillStyle = hexA(f.c.charAt(0) === '#' ? f.c : '#ffffff', al);
      ctx.strokeStyle = 'rgba(0,0,0,' + (al * 0.5) + ')'; ctx.lineWidth = 3;
      if (f.text) { ctx.strokeText(f.text, f.x, f.y); ctx.fillText(f.text, f.x, f.y); }
      else { ctx.strokeText(Math.round(f.v), f.x, f.y); ctx.fillText(Math.round(f.v), f.x, f.y); }
    }
    ctx.textAlign = 'left';
  }

  /* ---------------------------------------------------------- */
  function showBanner(text, sub, big) {
    ui.banner.className = '';
    ui.banner.querySelector('b').textContent = text;
    ui.banner.querySelector('span').textContent = sub || '';
    void ui.banner.offsetWidth;
    ui.banner.className = 'show' + (big ? ' big' : '');
    clearTimeout(showBanner.t);
    showBanner.t = setTimeout(function () { ui.banner.className = ''; }, 1600);
  }
  function flashScreen(color) {
    ui.flash.style.background = color || '#fff';
    ui.flash.classList.remove('go'); void ui.flash.offsetWidth; ui.flash.classList.add('go');
  }
  function toast(html, cls) {
    var d = document.createElement('div');
    d.className = 'toast ' + (cls || '');
    d.innerHTML = html;
    ui.toasts.appendChild(d);
    while (ui.toasts.children.length > 3) ui.toasts.removeChild(ui.toasts.firstChild);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1500);
  }
  function setTip(text, dur) {
    ui.tip.innerHTML = text;
    ui.tip.classList.remove('hide');
    tipT = dur || 3;
  }
  function sdName(i) { return (STG[i] || STG[0]).name; }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
