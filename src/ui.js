/* ============================================================
   운의 정원 v2.0 — UI / canvas art (no emoji, all hand-drawn)
   ============================================================ */
(function () {
  'use strict';
  var L = LuckRPG;
  var $ = function (s) { return document.querySelector(s); };

  var game = null, running = false, rafT = 0, lastT = 0, started = false;
  var cv, ctx, view = { w: 360, h: 470, dpr: 1 };
  var UR = 26;

  var fx = { parts: [], rings: [], nums: [], bolts: [], beams: [], rain: [] };
  var shake = 0, flash = 0, slowmo = 0;
  var stars = [], petals = [], motes = [];
  var glowCache = {};

  var drag = null;
  var selected = -1;
  var tutTarget = null, tutText = '';
  var lastHud = {}, bannerTimeout = 0, tipTimeout = 0;
  var autoT = 0, uiT = 0;
  var record = loadRecord();
  var muted = false;
  var showFps = false;

  var ui = {};

  // ---------------------------------------------------------
  function loadRecord() {
    try {
      var r = JSON.parse(localStorage.getItem('luckygarden.v2') || '{}');
      return { best: r.best || 0, clears: r.clears || 0, bestTime: r.bestTime || 0 };
    } catch (e) { return { best: 0, clears: 0, bestTime: 0 }; }
  }
  function saveRecord() {
    try { localStorage.setItem('luckygarden.v2', JSON.stringify(record)); } catch (e) { }
  }

  // ---------------------------------------------------------
  function init() {
    cv = $('#cv'); ctx = cv.getContext('2d');
    ui.summon = $('#summonBtn');
    ui.gamble = $('#gambleBtn');
    ui.merge = $('#mergeBtn');
    ui.auto = $('#autoBtn');
    ui.mythic = $('#mythicBtn');
    ui.flash = $('#flash');
    ui.stage = $('#stageName');
    ui.wave = $('#waveLbl');
    ui.hpFill = $('#hpFill');
    ui.hpTxt = $('#hpTxt');
    ui.gold = $('#goldTxt');
    ui.star = $('#starTxt');
    ui.cost = $('#costTxt');
    ui.buff = $('#buffTag');
    ui.remain = $('#remain');
    ui.bossWrap = $('#bossWrap');
    ui.bossName = $('#bossName');
    ui.bossFill = $('#bossFill');
    ui.bossHpTxt = $('#bossHpTxt');
    ui.banner = $('#banner');
    ui.bannerMain = $('#bannerMain');
    ui.bannerSub = $('#bannerSub');
    ui.combo = $('#combo');
    ui.tip = $('#tip');
    ui.title = $('#title');
    ui.over = $('#over');
    ui.fusion = $('#fusion');
    ui.info = $('#info');
    ui.tut = $('#tut');
    ui.toasts = $('#toasts');

    buildDecor();
    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });

    $('#startBtn').addEventListener('click', startRun);
    $('#againBtn').addEventListener('click', function () {
      record.runs = (record.runs || 0) + 1; saveRecord(); startRun();
    });
    $('#endlessBtn').addEventListener('click', function () {
      hideOver();
      game.startEndless();
      running = true;
      loop(performance.now());
    });
    $('#fuseYes').addEventListener('click', function () {
      if (!game) return;
      game.acceptFusion();
      ui.fusion.classList.add('hide');
      Sfx.mythic();
      flash = 1; shake = 1.5; slowmo = 0.5;
    });
    $('#fuseNo').addEventListener('click', function () {
      if (!game) return;
      game.declineFusion();
      ui.fusion.classList.add('hide');
      toast('별빛 +4 — 신화는 다음 기회에', 'cyan');
      Sfx.tap();
    });
    $('#infoBtn').addEventListener('click', showInfo);
    $('#infoClose').addEventListener('click', function () { ui.info.classList.add('hide'); tutTarget = null; });
    $('#soundBtn').addEventListener('click', toggleSound);
    $('#tutSkip').addEventListener('click', function () { if (game) game.tut.done = true; hideTut(); });

    ui.summon.addEventListener('pointerdown', function (e) { e.preventDefault(); doSummon(); });
    ui.gamble.addEventListener('click', doGamble);
    ui.merge.addEventListener('click', doMergeAll);
    ui.auto.addEventListener('click', toggleAuto);
    ui.mythic.addEventListener('click', doMythic);

    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);

    window.addEventListener('error', function (e) {
      var b = $('#errbox');
      b.style.display = 'block';
      b.textContent = (e.message || '') + ' @' + (e.lineno || 0) + ':' + (e.colno || 0);
    });

    updateTitleRecord();
    document.getElementById('app').classList.add('titling');
    drawOnce();
  }

  function updateTitleRecord() {
    var el = $('#recordLine');
    if (!el) return;
    el.textContent = record.best > 0
      ? '최고 웨이브 ' + record.best + (record.clears ? ' · 클리어 ' + record.clears + '회' : '')
      : '아직 심은 씨앗이 없다 · 한 판 5분';
  }

  function resize() {
    var wrap = $('#fieldWrap');
    var w = wrap.clientWidth, h = wrap.clientHeight;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    view.w = w; view.h = h; view.dpr = dpr;
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    UR = Math.max(20, Math.min(w * 0.082, h * 0.092));
    buildDecor();
    drawOnce();
  }

  function buildDecor() {
    stars = []; petals = []; motes = [];
    var i;
    for (i = 0; i < 46; i++) {
      stars.push({ x: Math.random(), y: Math.random() * 0.55, r: 0.4 + Math.random() * 1.2, p: Math.random() * 6.28, s: 0.5 + Math.random() });
    }
    for (i = 0; i < 9; i++) {
      petals.push({ x: Math.random(), y: Math.random(), v: 0.008 + Math.random() * 0.014, a: Math.random() * 6.28, sw: 0.4 + Math.random(), r: 2 + Math.random() * 2.4, o: 0.15 + Math.random() * 0.35 });
    }
    for (i = 0; i < 14; i++) {
      motes.push({ x: Math.random(), y: 0.55 + Math.random() * 0.45, v: 0.01 + Math.random() * 0.02, r: 1 + Math.random() * 1.6, p: Math.random() * 6.28 });
    }
  }

  // ---------------------------------------------------------
  function startRun() {
    Sfx.init();
    game = new L.Game();
    game.start();
    running = true;
    started = true;
    fx.parts.length = 0; fx.rings.length = 0; fx.nums.length = 0; fx.bolts.length = 0; fx.beams.length = 0;
    shake = 0; flash = 0; drag = null; selected = -1;
    ui.title.classList.add('hide');
    var appEl = document.getElementById('app');
    if (appEl) appEl.classList.remove('titling');
    hideOver();
    ui.tut.classList.add('hide');
    syncAll();
    if (game.rule) {
      setTimeout(function () { toast('운명의 정원 · <b>' + game.rule.name + '</b> — ' + game.rule.desc, 'pink'); }, 300);
    } else {
      setTimeout(function () { toast('운명의 정원 · 평범한 하루 — 특별 규칙 없음', 'cyan'); }, 300);
    }
    loop(performance.now());
  }

  function hideOver() { ui.over.classList.add('hide'); }

  function toggleSound() {
    muted = !muted;
    Sfx.mute(muted);
    var b = $('#soundBtn');
    b.classList.toggle('off', muted);
    if (!muted) { Sfx.init(); Sfx.tap(); }
  }

  // ---------------------------------------------------------
  // actions
  function doSummon() {
    if (!game || game.phase !== 'battle') return;
    var res = game.summon();
    if (res.err === 'gold') { Sfx.err(); toast('금화가 모자라! 적을 처치해 모아.', 'gold'); }
    else if (res.err === 'full') { Sfx.err(); toast('보드가 가득 찼어! 같은 정령을 합쳐.', 'cyan'); }
    else {
      Sfx.summon(1);
      press(ui.summon);
      var p = game.cellPos(res.cell);
      burst(X(p.x), Y(p.y), '#ffe0a0', 8, 0.9);
      if (res.merges) { /* merge events already handled */ }
    }
  }

  function doGamble() {
    if (!game || game.phase !== 'battle') return;
    if (game.star < game.gambleCost()) { Sfx.err(); toast('별빛이 모자라! 웨이브를 넘기면 별빛을 받아.', 'cyan'); return; }
    if (game.boardFull()) { Sfx.err(); toast('보드가 가득 찼어!', 'cyan'); return; }
    Sfx.gamble();
    var res = game.gamble();
    if (!res || res.err) return;
    press(ui.gamble);
  }

  function doMergeAll() {
    if (!game || game.phase !== 'battle') return;
    var n = game.autoMergeAll();
    if (!n) { Sfx.err(); toast('합칠 짝이 없어. 같은 정령을 더 모아봐.', 'cyan'); }
    else Sfx.tap();
  }

  function doMythic() {
    if (!game || game.phase !== 'battle') return;
    var res = game.summonMythic();
    if (res.err) { Sfx.err(); return; }
    press(ui.mythic);
  }

  function toggleAuto() {
    if (!game) return;
    if (!game.autoUnlocked) {
      Sfx.err();
      toast('자동 소환은 웨이브 3을 넘기면 열려. 지금은 직접 눌러!', 'cyan');
      return;
    }
    game.auto = !game.auto;
    Sfx.tap();
    toast(game.auto ? '자동 소환 ON — 손을 떼도 계속 뽑는다' : '자동 소환 OFF', 'cyan');
    syncAuto();
  }

  function press(el) {
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  }

  // ---------------------------------------------------------
  // pointer / drag
  function cellAt(px, py) {
    var best = -1, bd = 1e9;
    for (var i = 0; i < L.CELLS; i++) {
      var p = game ? game.cellPos(i) : { x: L.LAYOUT.colX[i % 4], y: L.LAYOUT.rowY[Math.floor(i / 4)] };
      var dx = Math.abs(px - p.x * view.w) / (view.w * 0.115);
      var dy = Math.abs(py - p.y * view.h) / (view.h * 0.08);
      if (dx < 1.15 && dy < 1.6) {
        var d = dx * dx + dy * dy;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best;
  }

  function evPos(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  function onDown(e) {
    if (!game || game.phase !== 'battle') return;
    var p = evPos(e);
    var c = cellAt(p.x, p.y);
    if (c < 0) return;
    if (game.meteor && game.meteor.cell === c) {
      var m = game.takeMeteor();
      if (m) { Sfx.jackpot(); toast('별빛 유성 포획! 별빛 +3', 'gold'); }
      e.preventDefault();
      return;
    }
    selected = c;
    if (game.board[c]) {
      drag = { from: c, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (err) { }
    }
    e.preventDefault();
  }

  function onMove(e) {
    if (!drag) return;
    var p = evPos(e);
    drag.x = p.x; drag.y = p.y;
    if (Math.abs(p.x - drag.sx) > 7 || Math.abs(p.y - drag.sy) > 7) drag.moved = true;
    e.preventDefault();
  }

  function onUp(e) {
    if (!drag) return;
    var p = evPos(e);
    var to = cellAt(p.x, p.y);
    var from = drag.from;
    var moved = drag.moved;
    drag = null;
    if (!game || game.phase !== 'battle') return;
    if (moved && to >= 0 && to !== from) {
      var res = game.mergeCells(from, to);
      if (res && res.swapped) { Sfx.tap(); }
      else if (res && res.moved) { Sfx.tap(); }
      else if (res && res.ok) { /* merge handled by event */ }
      else {
        var a = game.board[from], b = game.board[to];
        if (a && b && a.type !== b.type) toast('다른 정령끼리는 합쳐지지 않아. 같은 정령만!', 'cyan');
        else if (a && b && a.grade !== b.grade) toast('성급이 다르면 합칠 수 없어.', 'cyan');
      }
    } else if (!moved) {
      var u = game.board[from];
      if (u) showUnitTip(u, from);
    }
  }

  function showInfo() {
    var body = $('#infoBody');
    var html = '<div class="infoSec">정령 6종 · 같은 정령을 합치면 성급이 오른다</div>';
    for (var i = 0; i < L.UNITS.length; i++) {
      var u = L.UNITS[i];
      html += '<div class="infoRow"><span class="dot" style="color:' + u.color + ';background:' + u.color + '"></span>'
        + '<div><b>' + u.name + '<i>' + u.role + '</i></b><small>' + u.desc + '</small></div></div>';
    }
    html += '<div class="infoSec">신화 합체 · 3성 셋을 모으면 버튼이 열린다</div>';
    for (var m = 0; m < L.MYTHICS.length; m++) {
      var r = L.MYTHICS[m];
      html += '<div class="infoRow"><span class="dot" style="color:' + r.color + ';background:' + r.color + '"></span>'
        + '<div><b>' + r.name + '<i>' + r.desc + '</i></b><div class="recipe">';
      for (var n = 0; n < r.need.length; n++) {
        var un = L.UNITS[game ? game.typeIndex(r.need[n]) : 0];
        html += '<span>' + (un ? un.name : r.need[n]) + ' 3성</span>';
      }
      html += '</div></div></div>';
    }
    html += '<div class="infoSec">규칙</div>';
    html += '<div class="infoRow"><span class="dot" style="color:#ffd166;background:#ffd166"></span><div><b>합성</b><small>같은 정령 3마리가 모이면 자동 합성. 끌어다 붙이면 2마리로도 합쳐진다. 다른 정령끼리는 자리만 바뀐다.</small></div></div>';
    html += '<div class="infoRow"><span class="dot" style="color:#6fe6ff;background:#6fe6ff"></span><div><b>행운 도박</b><small>별빛 3개로 돌린다. 7% 확률로 5성 직행 잭팟, 30% 3성, 38% 2성, 25% 꽝이면 별빛 1개를 돌려받는다.</small></div></div>';
    html += '<div class="infoRow"><span class="dot" style="color:#ff5fa8;background:#ff5fa8"></span><div><b>자동 소환</b><small>웨이브 3을 넘기면 해금된다. 그전에는 직접 눌러야 한다.</small></div></div>';
    if (game && game.rule) {
      html += '<div class="infoRow"><span class="dot" style="color:' + game.rule.color + ';background:' + game.rule.color + '"></span><div><b>이번 판의 운명 · ' + game.rule.name + '</b><small>' + game.rule.desc + '</small></div></div>';
    }
    body.innerHTML = html;
    ui.info.classList.remove('hide');
    ui.tut.classList.add('hide');
    Sfx.tap();
  }

  function showUnitTip(u, cell) {
    var st = game.unitStats(u);
    var name = u.mythic ? L.MYTHICS[u.mythic === 'chaos' ? 0 : 1].name : L.UNITS[u.type].name;
    var g = u.mythic ? '신화' : (u.grade + '성 ' + L.GRADE_NAME[u.grade]);
    toast(name + ' · ' + g + ' · 공격 ' + Math.round(st.atk), 'cyan');
  }

  // ---------------------------------------------------------
  // loop
  function loop(ts) {
    cancelAnimationFrame(rafT);
    function frame(t) {
      rafT = requestAnimationFrame(frame);
      if (!lastT) lastT = t;
      var dt = Math.min(0.05, (t - lastT) / 1000);
      lastT = t;
      step(dt, t / 1000);
      render(dt, t / 1000);
    }
    rafT = requestAnimationFrame(frame);
  }

  function step(dt, t) {
    if (!game) return;
    if (running) {
      if (slowmo > 0) { slowmo -= dt; dt *= 0.35; }
      game.update(dt);
      drainEvents();
      if (game.comboT > 0 && game.combo >= 2) {
        ui.combo.classList.remove('hide');
        ui.combo.firstChild.nodeValue = '콤보 ';
        ui.combo.querySelector('b').textContent = game.combo;
      } else ui.combo.classList.add('hide');
      if (game.phase === 'dead' && !ui.over.dataset.done) showOver(false);
      if (game.phase === 'victory' && !ui.over.dataset.done) showOver(true);
      updateTutorial();
    }
    uiT += dt;
    if (uiT > 0.12) { uiT = 0; syncAll(); }
    // decay
    shake = Math.max(0, shake - dt * 2.6);
    flash = Math.max(0, flash - dt * 2.4);
    for (var i = fx.parts.length - 1; i >= 0; i--) {
      var p = fx.parts[i];
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += p.g * dt; p.vx *= 0.98;
      if (p.life <= 0) fx.parts.splice(i, 1);
    }
    for (i = fx.rings.length - 1; i >= 0; i--) {
      var r = fx.rings[i]; r.life -= dt;
      if (r.life <= 0) fx.rings.splice(i, 1);
    }
    for (i = fx.nums.length - 1; i >= 0; i--) {
      var n = fx.nums[i]; n.life -= dt; n.y += n.vy * dt; n.vy += 0.9 * dt;
      if (n.life <= 0) fx.nums.splice(i, 1);
    }
    for (i = fx.bolts.length - 1; i >= 0; i--) {
      fx.bolts[i].life -= dt; if (fx.bolts[i].life <= 0) fx.bolts.splice(i, 1);
    }
    for (i = fx.beams.length - 1; i >= 0; i--) {
      fx.beams[i].life -= dt; if (fx.beams[i].life <= 0) fx.beams.splice(i, 1);
    }
  }

  // ---------------------------------------------------------
  // events → fx
  var numBudget = 0;
  function drainEvents() {
    var evs = game.events;
    for (var i = 0; i < evs.length; i++) handleEvent(evs[i]);
    evs.length = 0;
  }

  function handleEvent(e) {
    switch (e.type) {
      case 'summon': break;
      case 'merge': {
        var p = game.cellPos(e.cell);
        var x = X(p.x), y = Y(p.y);
        ring(x, y, 10, UR * 3.2, e.color || '#fff', 0.55, 4);
        burst(x, y, e.color || '#fff', e.big ? 26 : 14, e.big ? 2.2 : 1.2);
        num(x, y - UR * 0.6, e.grade + '성!', e.grade >= 4 ? '#ffd76a' : '#dff6ff', e.big ? 24 : 17, true);
        shake = Math.max(shake, e.big ? 1.2 : 0.55);
        Sfx.merge(e.grade);
        if (e.grade >= 4) { flash = 0.35; slowmo = 0.22; }
        break;
      }
      case 'mythic': {
        var q = game.cellPos(e.cell);
        var mx = X(q.x), my = Y(q.y);
        ring(mx, my, 6, view.w * 0.95, e.color, 1.1, 7);
        ring(mx, my, 6, view.w * 0.7, '#fff', 0.8, 4);
        for (var k = 0; k < 46; k++) {
          var a = Math.random() * 6.28, sp = 0.3 + Math.random() * 0.9;
          fx.parts.push({ x: mx, y: my, vx: Math.cos(a) * sp * 220, vy: Math.sin(a) * sp * 220, g: 40, life: 0.9 + Math.random() * 0.7, max: 1.6, r: 1.5 + Math.random() * 2.6, c: k % 3 ? e.color : '#fff' });
        }
        flash = 0.85; shake = 1.6; slowmo = 0.6;
        banner('신화 강림', e.name, 2.6);
        Sfx.mythic();
        break;
      }
      case 'gamble': {
        if (e.outcome === 'miss') {
          toast('꽝… 대신 별빛 +1', 'cyan');
        } else if (e.cell >= 0) {
          var gp = game.cellPos(e.cell);
          var gx = X(gp.x), gy = Y(gp.y);
          ring(gx, gy, 8, UR * 4, e.color, 0.7, 5);
          burst(gx, gy, e.color, e.jackpot ? 40 : 18, e.jackpot ? 3 : 1.5);
          num(gx, gy - UR, '+' + e.grade + '성', e.jackpot ? '#ffd76a' : '#fff', e.jackpot ? 26 : 18, true);
          if (e.jackpot) {
            flash = 1; shake = 1.5; slowmo = 0.5;
            banner('JACKPOT', '5성 신화 정령 강림!', 2.2);
            Sfx.jackpot();
            for (var c = 0; c < 30; c++) {
              fx.parts.push({ x: Math.random() * view.w, y: -20, vx: (Math.random() - 0.5) * 60, vy: 120 + Math.random() * 200, g: 60, life: 1.2, max: 1.2, r: 2 + Math.random() * 3, c: c % 2 ? '#ffd76a' : '#fff' });
            }
          }
        }
        break;
      }
      case 'hit': {
        if (e.boss || e.v > 0) {
          if (numBudget < 26) num(e.x, e.y, e.v, e.crit ? '#ffe27a' : '#ffffff', e.crit ? 19 : 12, !!e.crit);
          for (var s = 0; s < (e.crit ? 5 : 2); s++) {
            fx.parts.push({ x: X(e.x), y: Y(e.y), vx: (Math.random() - 0.5) * 160, vy: (Math.random() - 0.5) * 160, g: 120, life: 0.24 + Math.random() * 0.2, max: 0.45, r: 1 + Math.random() * 1.6, c: e.crit ? '#ffe27a' : e.color });
          }
          if (e.crit) { Sfx.hit(true); shake = Math.max(shake, 0.28); }
          else Sfx.hit(false);
        }
        break;
      }
      case 'bolt': {
        fx.bolts.push({ pts: e.pts.map(function (q) { return { x: X(q.x), y: Y(q.y) }; }), life: 0.26, max: 0.26, color: e.color });
        Sfx.bolt();
        break;
      }
      case 'beam': {
        fx.beams.push({ x: X(e.x), y: Y(e.y), ty: Y(e.ty || 0), life: 0.22, max: 0.22, color: e.color, w: 5 });
        Sfx.tap();
        break;
      }
      case 'laser': {
        fx.beams.push({ x: X(e.x), y: Y(e.y), ty: Y(0), life: 0.55, max: 0.55, color: e.color, w: 16 });
        flash = 0.4; shake = 0.9; Sfx.boom();
        break;
      }
      case 'splash': {
        ring(X(e.x), Y(e.y), 4, view.w * (e.big ? 0.22 : 0.13), e.color, 0.4, 3);
        burst(X(e.x), Y(e.y), e.color, e.big ? 18 : 8, e.big ? 2 : 1);
        Sfx.boom();
        break;
      }
      case 'worldPulse': {
        ring(X(e.x), Y(e.y), 10, view.w * 0.5, '#5dffa8', 0.7, 4);
        Sfx.heal();
        break;
      }
      case 'slam': {
        ring(X(e.x), Y(e.y), 10, view.w * 0.6, e.color, 0.55, 6);
        flash = 0.4; shake = 1.3; Sfx.boom();
        break;
      }
      case 'heal': case 'unitHeal': {
        ring(X(e.x), Y(e.y), 3, UR * 1.6, '#8ff0b0', 0.5, 2);
        if (numBudget < 30) num(e.x, e.y - 0.02, '+' + Math.round(e.v), '#8ff0b0', 11);
        Sfx.heal();
        break;
      }
      case 'shield': {
        ring(X(0.5), Y(L.LAYOUT.treeY), 10, view.w * 0.34, '#8fd6ff', 0.6, 3);
        Sfx.shield();
        break;
      }
      case 'unitHit': {
        if (numBudget < 30) num(e.x, e.y, '-' + e.v, '#ff86a8', 11);
        break;
      }
      case 'unitDown': {
        burst(X(e.x), Y(e.y), '#ff5f8a', 16, 1.6);
        ring(X(e.x), Y(e.y), 4, UR * 2, '#ff5f8a', 0.4, 2);
        shake = Math.max(shake, 0.6);
        Sfx.dead();
        break;
      }
      case 'treeHit': {
        flash = Math.max(flash, 0.28);
        shake = Math.max(shake, 0.7);
        Sfx.boom();
        break;
      }
      case 'grace': {
        banner('생명의 나무', '마지막 힘이 깨어난다', 2.0);
        ring(X(0.5), Y(L.LAYOUT.treeY), 10, view.w * 0.5, '#8ff0b0', 0.9, 5);
        flash = 0.5; Sfx.heal();
        break;
      }
      case 'kill': {
        burst(X(e.x), Y(e.y), e.color, e.big ? 20 : 8, e.big ? 2.2 : 1);
        if (e.big) { shake = Math.max(shake, 0.8); Sfx.boom(); }
        else Sfx.kill();
        if (numBudget < 22 && (e.big || Math.random() < 0.25)) num(e.x, e.y - 0.02, '+' + e.gold, '#ffd76a', 11);
        if (e.boss) {
          slowmo = 0.45; flash = 0.7;
          banner('BOSS DOWN', e.gold ? '+' + e.gold : '', 2.0);
          for (var b2 = 0; b2 < 40; b2++) {
            fx.parts.push({ x: X(e.x), y: Y(e.y), vx: (Math.random() - 0.5) * 300, vy: (Math.random() - 0.5) * 300, g: 100, life: 0.8 + Math.random(), max: 1.8, r: 1 + Math.random() * 3, c: b2 % 3 ? '#ffd76a' : '#fff' });
          }
        }
        break;
      }
      case 'wave': {
        banner('WAVE ' + e.wave, stageLabel(e.wave), 1.3);
        Sfx.wave();
        break;
      }
      case 'bossWave': {
        banner('BOSS', e.name, 2.0);
        Sfx.boss();
        break;
      }
      case 'roulette': {
        spinBuff(e);
        break;
      }
      case 'waveClear': {
        toast('웨이브 ' + e.wave + ' 돌파! 금화 +' + e.gold + ' · 별빛 +1', 'gold');
        break;
      }
      case 'nextWave': break;
      case 'autoUnlock': {
        toast('자동 소환 해금! 이제 편하게 볼 수 있어', 'cyan');
        banner('AUTO ON', '자동 소환 해금', 1.8);
        syncAuto();
        break;
      }
      case 'meteor': {
        var mp = game.cellPos(e.cell);
        ring(X(mp.x), Y(mp.y), 6, UR * 2, '#ffd76a', 0.6, 3);
        toast('별빛 유성이 떨어졌다! 반짝이는 칸을 탭!', 'gold');
        Sfx.roulette();
        break;
      }
      case 'meteorGet': {
        var mg2 = game.cellPos(e.cell);
        burst(X(mg2.x), Y(mg2.y), '#ffd76a', 26, 2);
        ring(X(mg2.x), Y(mg2.y), 8, UR * 3.4, '#fff3c0', 0.6, 4);
        break;
      }
      case 'meteorMiss': break;
      case 'bonusStar': {
        var bp = game.cellPos(e.cell);
        num(bp.x, bp.y - 0.05, '별빛 +1', '#ffe9a8', 12, true);
        break;
      }
      case 'fusionOffer': {
        ui.fusion.classList.remove('hide');
        Sfx.boss();
        break;
      }
      case 'fusion': {
        var fp = game.cellPos(e.cell);
        flash = 1; shake = 1.6; slowmo = 0.6;
        banner('운명의 대융합', '신화 정령 강림', 2.6);
        ring(X(fp.x), Y(fp.y), 8, view.w * 1.0, '#ffd76a', 1.0, 8);
        burst(X(fp.x), Y(fp.y), '#fff3c0', 40, 2.6);
        Sfx.mythic();
        break;
      }
      case 'fusionSkip': break;
      case 'fateBeam': {
        flash = Math.max(flash, 0.75);
        shake = Math.max(shake, 0.8);
        fx.beams.push({ x: X(e.x), y: Y(e.y), ty: Y(0), life: 0.35, max: 0.35, color: '#ffd76a', w: 26 });
        fx.beams.push({ x: X(e.x) - 60, y: Y(e.y), ty: Y(0), life: 0.3, max: 0.3, color: '#fff3c0', w: 10 });
        fx.beams.push({ x: X(e.x) + 60, y: Y(e.y), ty: Y(0), life: 0.3, max: 0.3, color: '#fff3c0', w: 10 });
        Sfx.boom();
        break;
      }
      case 'fateEnd': {
        toast('운명의 씨앗이 잠들었다', 'cyan');
        break;
      }
      case 'bossFreeze': {
        banner('빙결', '정령이 얼어붙었다!', 2.0);
        flash = 0.5; Sfx.boom();
        break;
      }
      case 'bossDrain': {
        banner('재앙의 계약', '나무의 생명을 빨아먹는다', 2.2);
        flash = 0.4; Sfx.boss();
        break;
      }
      case 'bossMinions': {
        toast('보스가 분신을 소환했다!', 'pink');
        break;
      }
      case 'mergeAll': break;
      case 'swap': break;
      case 'move': break;
      case 'grace': break;
      case 'dead': {
        running = true;
        setTimeout(function () { if (game && game.phase === 'dead') showOver(false); }, 650);
        Sfx.dead();
        break;
      }
      case 'victory': {
        setTimeout(function () { if (game && game.phase === 'victory') showOver(true); }, 700);
        Sfx.win();
        break;
      }
      default: break;
    }
    numBudget++;
  }

  function stageLabel(wave) {
    var st = Math.min(2, Math.floor((wave - 1) / 4));
    return L.STAGES[st].name;
  }

  function ring(x, y, r0, r1, color, life, w) {
    fx.rings.push({ x: x, y: y, r0: r0, r1: r1, life: life, max: life, color: color, w: w || 2 });
  }
  function burst(x, y, color, n, scale) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * 6.28, sp = (30 + Math.random() * 150) * (scale || 1);
      fx.parts.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 180, life: 0.35 + Math.random() * 0.5, max: 0.85, r: 1 + Math.random() * 2.4 * (scale || 1), c: color });
    }
  }
  function num(gx, gy, text, color, size, big) {
    fx.nums.push({ x: X(gx), y: Y(gy) - 8, t: String(text), c: color, size: size || 12, life: big ? 0.95 : 0.65, max: big ? 0.95 : 0.65, vy: big ? -46 : -30 });
  }

  // buff chip with a little spin
  function spinBuff(e) {
    var el = ui.buff;
    el.classList.remove('hide');
    el.innerHTML = '<b>행운 룰렛</b>';
    Sfx.roulette();
    var n = 0;
    var iv = setInterval(function () {
      n++;
      if (n < 7) {
        el.innerHTML = '<b>행운 룰렛</b>';
        el.style.borderColor = 'rgba(255,255,255,.5)';
        return;
      }
      clearInterval(iv);
      var rc = (game && game.rule) ? '<b style="background:' + game.rule.color + '">' + game.rule.name + '</b>' : '';
      el.innerHTML = rc + '<b style="background:' + e.color + '">' + e.name + '</b><small>' + e.sub + '</small>';
      el.style.borderColor = e.color;
    }, 90);
  }

  function banner(main, sub, dur) {
    ui.bannerMain.textContent = main;
    ui.bannerSub.textContent = sub || '';
    ui.banner.classList.remove('hide');
    clearTimeout(bannerTimeout);
    bannerTimeout = setTimeout(function () { ui.banner.classList.add('hide'); }, (dur || 1.6) * 1000);
  }

  function toast(html, cls) {
    var d = document.createElement('div');
    d.className = 'toast ' + (cls || '');
    d.innerHTML = html;
    ui.toasts.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2100);
    while (ui.toasts.children.length > 3) ui.toasts.removeChild(ui.toasts.firstChild);
  }

  // ---------------------------------------------------------
  // tutorial
  function updateTutorial() {
    if (!game || game.tut.done) { if (!ui.tut.classList.contains('hide')) hideTut(); return; }
    var step = game.tut.step;
    var txt = '', tgt = null;
    if (step === 1) { txt = '<b>소환</b>을 눌러 정령을 깨워봐.<br>빈 칸에 나타나서 알아서 싸운다!'; tgt = ui.summon; }
    else if (step === 2) { txt = '같은 정령 <b>3마리</b>가 모이면 자동 합성!<br>끌어서 붙여도 더 센 정령이 된다.'; tgt = { el: cv, fx: 0.5, fy: 0.47 }; }
    else if (step === 3) { txt = '별빛 3개가 있어. <b>행운 도박</b> 한 번!<br>5성이 나오면 그 판은 끝난다.'; tgt = ui.gamble; }
    else if (step === 4) { txt = '3성 <b>화염+서리+번개</b>를 모으면<br>신화 합체 버튼이 열린다!'; tgt = { el: cv, fx: 0.5, fy: 0.62 }; }
    showTut(txt, tgt);
    if (step === 4) {
      if (!game.tut._t4) game.tut._t4 = performance.now();
      if (performance.now() - game.tut._t4 > 7000) { game.tut.done = true; hideTut(); }
    }
  }

  function showTut(text, target) {
    if (!ui.tut || !target) return;
    ui.tut.classList.remove('hide');
    $('#tutText').innerHTML = text;
    tutTarget = target;
    positionTut();
  }

  function positionTut() {
    if (!tutTarget) return;
    var r;
    if (tutTarget.el) r = tutTarget.el.getBoundingClientRect();
    else if (tutTarget.getBoundingClientRect) r = tutTarget.getBoundingClientRect();
    else r = { left: 0, top: 0, width: window.innerWidth, height: window.innerHeight };
    var cx, cy;
    if (tutTarget.fx !== undefined) {
      var fw = $('#fieldWrap').getBoundingClientRect();
      cx = fw.left + fw.width * tutTarget.fx;
      cy = fw.top + fw.height * tutTarget.fy;
    } else {
      cx = r.left + r.width / 2;
      cy = r.top + r.height / 2;
    }
    var p = ui.tut.querySelector('.pointer');
    p.style.left = cx + 'px'; p.style.top = cy + 'px';
    var b = ui.tut.querySelector('.bubble');
    var bw = 250, bh = 90;
    var fw = $('#fieldWrap').getBoundingClientRect();
    var left = Math.min(window.innerWidth - bw / 2 - 10, Math.max(bw / 2 + 10, cx));
    var top = cy - 52;
    if (cy > window.innerHeight * 0.62) {
      top = fw.top + 52;
      b.style.transform = 'translate(-50%,0)';
    } else if (top - bh < 70) {
      top = Math.min(window.innerHeight - 150, cy + 70);
      b.style.transform = 'translate(-50%,0)';
    } else b.style.transform = 'translate(-50%,-100%)';
    b.style.left = left + 'px';
    b.style.top = top + 'px';
  }
  function hideTut() { ui.tut.classList.add('hide'); tutTarget = null; }

  // ---------------------------------------------------------
  // HUD sync
  function syncAll() {
    if (!game) return;
    var hpPct = Math.max(0, game.tree / game.treeMax);
    if (lastHud.hp !== Math.round(hpPct * 100)) {
      ui.hpFill.style.width = (hpPct * 100).toFixed(1) + '%';
      ui.hpFill.classList.toggle('low', hpPct < 0.3);
      lastHud.hp = Math.round(hpPct * 100);
    }
    ui.hpTxt.textContent = Math.ceil(game.tree) + ' / ' + game.treeMax;
    ui.gold.textContent = Math.floor(game.gold);
    ui.star.textContent = game.star;
    ui.cost.textContent = game.summonCost();
    ui.summon.classList.toggle('poor', game.gold < game.summonCost());
    var stage = Math.min(2, Math.floor((game.wave - 1) / 4));
    var wn = ((game.wave - 1) % 4) + 1;
    ui.stage.textContent = L.STAGES[stage] ? L.STAGES[stage].name : '무한의 밤';
    ui.wave.textContent = game.endless ? '∞ ' + game.wave : (stage + 1) + '-' + wn;

    // boss bar
    if (game.boss && game.boss.hp > 0) {
      ui.bossWrap.classList.remove('hide');
      ui.bossName.textContent = game.boss.name;
      ui.bossFill.style.width = Math.max(0, game.boss.hp / game.boss.maxHp * 100) + '%';
      ui.bossHpTxt.textContent = Math.ceil(game.boss.hp) + ' / ' + Math.ceil(game.boss.maxHp);
    } else ui.bossWrap.classList.add('hide');

    var left = game.spawnLeft + game.enemies.length;
    ui.remain.querySelector('b').textContent = left;
    ui.remain.classList.toggle('hide', !!game.boss || game.phase !== 'battle');

    // buttons
    var ready = game.mythicReady();
    if (ready) {
      ui.mythic.classList.remove('hide');
      ui.mythic.querySelector('small').textContent = ready.recipe.name + ' · ' + ready.recipe.need.map(function (id) { return L.UNITS[game.typeIndex(id)].name.split(' ')[0]; }).join('+');
    } else ui.mythic.classList.add('hide');

    var pairs = mergePairs();
    var ms = ui.merge.querySelector('small');
    ms.textContent = pairs ? pairs + '쌍 가능' : '0';
    ms.classList.toggle('has', pairs > 0);
    ui.merge.classList.toggle('ready', pairs > 0);
    ui.gamble.disabled = game.star < game.gambleCost();

    syncAuto();
    if (game.buff) {
      ui.buff.classList.remove('hide');
      var ruleChip = '';
      if (game.rule) ruleChip = '<b style="background:' + game.rule.color + '">' + game.rule.name + '</b>';
      if (!ui.buff.dataset.id || ui.buff.dataset.id !== game.buff.id + (game.rule ? game.rule.id : '')) {
        ui.buff.dataset.id = game.buff.id + (game.rule ? game.rule.id : '');
        ui.buff.innerHTML = ruleChip + '<b style="background:' + game.buff.color + '">' + game.buff.name + '</b><small>' + game.buff.sub + '</small>';
        ui.buff.style.borderColor = game.buff.color;
      }
    } else ui.buff.classList.add('hide');
  }

  function syncAuto() {
    if (!game) return;
    if (!game.autoUnlocked) {
      ui.auto.className = 'locked';
      ui.auto.innerHTML = '<b>자동</b><small>웨이브 3 해금</small>';
      return;
    }
    ui.auto.className = game.auto ? 'on' : '';
    ui.auto.innerHTML = '<b>자동</b><small>' + (game.auto ? 'ON' : 'OFF') + '</small>';
  }

  function mergePairs() {
    var groups = {}, i, n = 0;
    for (i = 0; i < L.CELLS; i++) {
      var u = game.board[i];
      if (!u || u.mythic || u.grade >= 5) continue;
      var k = u.type + ':' + u.grade;
      groups[k] = (groups[k] || 0) + 1;
    }
    for (var kk in groups) n += Math.floor(groups[kk] / 2);
    return n;
  }

  // ---------------------------------------------------------
  // draw
  var X = function (v) { return v * view.w; };
  var Y = function (v) { return v * view.h; };

  function drawOnce() { render(0, 0); }

  function render(dt, t) {
    var w = view.w, h = view.h;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    if (shake > 0) {
      var m = shake * 7;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }
    drawSky(t, w, h);
    drawLanes(t, w, h);
    drawBoard(t);
    if (game) {
      drawTree(t);
      drawUnits(t);
      drawFreeze(t);
      drawEnemies(t);
      drawProjectiles(t);
    } else {
      drawTree(t, true);
    }
    drawFx(t);
    drawDrag(t);
    ctx.restore();
    ui.flash.style.opacity = Math.min(0.9, flash * 0.85);
  }

  function drawSky(t, w, h) {
    if (!drawSky.grad || drawSky.w !== w || drawSky.h !== h) {
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#060215');
      g.addColorStop(0.38, '#0c0624');
      g.addColorStop(0.72, '#150b34');
      g.addColorStop(1, '#0d0722');
      drawSky.grad = g; drawSky.w = w; drawSky.h = h;
    }
    ctx.fillStyle = drawSky.grad;
    ctx.fillRect(0, 0, w, h);

    // aurora ribbons
    for (var i = 0; i < 3; i++) {
      var yb = h * (0.12 + i * 0.09);
      ctx.beginPath();
      for (var x = 0; x <= w; x += 12) {
        var y = yb + Math.sin(x * 0.011 + t * (0.28 + i * 0.1) + i * 2) * h * 0.028 + Math.sin(x * 0.027 + t * 0.5) * 6;
        if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = ['rgba(120,90,255,.20)', 'rgba(90,220,255,.13)', 'rgba(255,95,168,.10)'][i];
      ctx.lineWidth = 26 - i * 6;
      ctx.filter = 'blur(9px)';
      ctx.stroke();
      ctx.filter = 'none';
    }

    // stars
    for (var s = 0; s < stars.length; s++) {
      var st = stars[s];
      var a = 0.35 + Math.sin(t * st.s + st.p) * 0.3;
      ctx.globalAlpha = Math.max(0.08, a);
      ctx.fillStyle = '#dfe8ff';
      ctx.beginPath(); ctx.arc(st.x * w, st.y * h, st.r, 0, 6.28); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // moon
    var mx = w * 0.82, my = h * 0.13, mr = w * 0.055;
    var mg = ctx.createRadialGradient(mx, my, mr * 0.2, mx, my, mr * 3.4);
    mg.addColorStop(0, 'rgba(255,246,214,.55)');
    mg.addColorStop(0.35, 'rgba(255,225,160,.16)');
    mg.addColorStop(1, 'rgba(255,225,160,0)');
    ctx.fillStyle = mg;
    ctx.beginPath(); ctx.arc(mx, my, mr * 3.4, 0, 6.28); ctx.fill();
    ctx.fillStyle = '#fff6dc';
    ctx.beginPath(); ctx.arc(mx, my, mr, 0, 6.28); ctx.fill();
    ctx.fillStyle = 'rgba(240,225,190,.5)';
    ctx.beginPath(); ctx.arc(mx - mr * 0.3, my - mr * 0.2, mr * 0.24, 0, 6.28); ctx.fill();
    ctx.beginPath(); ctx.arc(mx + mr * 0.35, my + mr * 0.3, mr * 0.16, 0, 6.28); ctx.fill();

    // far hills
    ctx.fillStyle = '#0a0620';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    for (var x2 = 0; x2 <= w; x2 += 18) {
      ctx.lineTo(x2, h * 0.72 + Math.sin(x2 * 0.012) * h * 0.02 + Math.sin(x2 * 0.035 + 1.4) * h * 0.012);
    }
    ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

    // ground glow under the tree
    var gg = ctx.createRadialGradient(w * 0.5, h * 0.94, 4, w * 0.5, h * 0.94, w * 0.55);
    gg.addColorStop(0, 'rgba(120,255,190,.20)');
    gg.addColorStop(0.5, 'rgba(90,140,255,.10)');
    gg.addColorStop(1, 'rgba(90,140,255,0)');
    ctx.fillStyle = gg;
    ctx.fillRect(0, h * 0.6, w, h * 0.4);

    // floating petals
    for (var p = 0; p < petals.length; p++) {
      var pe = petals[p];
      pe.y += pe.v * 0.016;
      if (pe.y > 1.05) { pe.y = -0.05; pe.x = Math.random(); }
      ctx.save();
      ctx.globalAlpha = pe.o;
      ctx.translate(pe.x * w + Math.sin(t * 0.7 + pe.a) * 14, pe.y * h);
      ctx.rotate(t * pe.sw + pe.a);
      ctx.fillStyle = p % 2 ? '#ff9fcf' : '#a9c4ff';
      ctx.beginPath();
      ctx.ellipse(0, 0, pe.r * 1.6, pe.r * 0.75, 0, 0, 6.28);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function drawLanes(t, w, h) {
    ctx.save();
    for (var c = 0; c < 4; c++) {
      var x = X(L.LAYOUT.colX[c]);
      var g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(160,120,255,.10)');
      g.addColorStop(0.55, 'rgba(160,120,255,.035)');
      g.addColorStop(1, 'rgba(160,120,255,.0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - w * 0.085, 0, w * 0.17, h * 0.86);
    }
    // spawn gate
    var gy = Y(0.012);
    ctx.strokeStyle = 'rgba(255,110,160,.20)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(w * 0.04, gy); ctx.lineTo(w * 0.96, gy); ctx.stroke();
    ctx.setLineDash([]);
    for (var c2 = 0; c2 < 4; c2++) {
      var rx = X(L.LAYOUT.colX[c2]), ry = Y(0.012);
      var rg = ctx.createRadialGradient(rx, ry, 1, rx, ry, w * 0.075);
      rg.addColorStop(0, 'rgba(180,110,255,.35)');
      rg.addColorStop(0.6, 'rgba(120,60,220,.12)');
      rg.addColorStop(1, 'rgba(120,60,220,0)');
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.ellipse(rx, ry, w * 0.075, h * 0.026, 0, 0, 6.28); ctx.fill();
    }
    ctx.restore();
  }

  function drawBoard(t) {
    var i, p, cw = view.w * 0.205, ch = view.h * 0.128;
    // plate behind cells
    ctx.save();
    var px0 = X(L.LAYOUT.colX[0]) - cw / 2, py0 = Y(L.LAYOUT.rowY[0]) - ch / 2;
    var pw = X(L.LAYOUT.colX[3]) - X(L.LAYOUT.colX[0]) + cw, ph = Y(L.LAYOUT.rowY[2]) - Y(L.LAYOUT.rowY[0]) + ch;
    var g = ctx.createLinearGradient(0, py0, 0, py0 + ph);
    g.addColorStop(0, 'rgba(84,60,170,.30)');
    g.addColorStop(1, 'rgba(34,22,80,.45)');
    ctx.fillStyle = g;
    roundRect(px0 - 7, py0 - 7, pw + 14, ph + 14, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(150,128,255,.22)';
    ctx.lineWidth = 1.4;
    roundRect(px0 - 7, py0 - 7, pw + 14, ph + 14, 18);
    ctx.stroke();

    var pairs = {};
    if (game) {
      for (i = 0; i < L.CELLS; i++) {
        var u = game.board[i];
        if (!u || u.mythic || u.grade >= 5) continue;
        var k = u.type + ':' + u.grade;
        pairs[k] = (pairs[k] || 0) + 1;
      }
    }
    for (i = 0; i < L.CELLS; i++) {
      p = game ? game.cellPos(i) : { x: L.LAYOUT.colX[i % 4], y: L.LAYOUT.rowY[Math.floor(i / 4)] };
      var x = X(p.x) - cw / 2, y = Y(p.y) - ch / 2;
      var u2 = game ? game.board[i] : null;
      var isPair = u2 && !u2.mythic && u2.grade < 5 && pairs[u2.type + ':' + u2.grade] >= 2;
      var isTarget = drag && drag.moved && cellAt(drag.x, drag.y) === i;
      roundRect(x, y, cw, ch, 11);
      var dim = drag && drag.moved && i !== (drag ? cellAt(drag.x, drag.y) : -1) ? 0.55 : 1;
      ctx.globalAlpha = dim;
      ctx.fillStyle = u2 ? 'rgba(44,30,92,.62)' : 'rgba(126,112,226,.13)';
      ctx.fill();
      ctx.lineWidth = isTarget ? 2.4 : 1.2;
      ctx.strokeStyle = isTarget ? 'rgba(140,255,200,.9)'
        : isPair ? 'rgba(255,207,106,' + (0.55 + Math.sin(t * 5 + i) * 0.3) + ')'
          : u2 ? 'rgba(200,188,255,.5)' : 'rgba(160,140,255,.3)';
      roundRect(x, y, cw, ch, 11);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    // 별빛 유성
    if (game && game.meteor) {
      var mp = game.cellPos(game.meteor.cell);
      var mx = X(mp.x), my = Y(mp.y);
      var tfl = Math.max(0, game.meteor.t / (game.meteor.max || 7));
      ctx.save();
      var mg = glowSprite('#ffd76a');
      ctx.globalAlpha = 0.85;
      var pulse = 0.9 + Math.sin(t * 8) * 0.12;
      ctx.drawImage(mg, mx - UR * 2 * pulse, my - UR * 2 * pulse, UR * 4 * pulse, UR * 4 * pulse);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff8dc';
      ctx.beginPath(); ctx.arc(mx, my, UR * 0.42, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#ffcf6a';
      ctx.beginPath(); ctx.arc(mx, my, UR * 0.26, 0, 6.28); ctx.fill();
      // countdown ring
      ctx.strokeStyle = 'rgba(255,247,214,.95)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(mx, my, UR * 0.95, -Math.PI / 2, -Math.PI / 2 + 6.28 * tfl);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,207,106,.35)';
      ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(mx, my, UR * 1.05, 0, 6.28); ctx.stroke();
      ctx.fillStyle = 'rgba(255,247,214,.95)';
      ctx.font = '800 9px "Jua",system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('탭!', mx, my + UR * 1.32);
      ctx.restore();
    }
    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawTree(t, demo) {
    var x = X(L.LAYOUT.treeX), y = Y(L.LAYOUT.treeY);
    var s = view.w * 0.225;
    var hpPct = game ? Math.max(0, game.tree / game.treeMax) : 1;
    ctx.save();
    ctx.translate(x, y);

    // sacred ground
    var sgr = ctx.createRadialGradient(0, 0, 2, 0, 0, s * 1.9);
    sgr.addColorStop(0, 'rgba(140,255,210,.20)');
    sgr.addColorStop(0.55, 'rgba(90,180,255,.08)');
    sgr.addColorStop(1, 'rgba(90,180,255,0)');
    ctx.fillStyle = sgr;
    ctx.beginPath(); ctx.arc(0, 0, s * 1.9, 0, 6.28); ctx.fill();
    ctx.strokeStyle = 'rgba(160,255,220,.20)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 8]);
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.5, s * 0.4, 0, 0, 6.28); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 0, s * 1.05, s * 0.28, 0, 0, 6.28); ctx.stroke();
    ctx.setLineDash([]);

    // roots
    ctx.strokeStyle = 'rgba(90,220,170,.35)';
    ctx.lineWidth = 3;
    for (var r = -2; r <= 2; r++) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(r * s * 0.5, s * 0.12, r * s * 0.85, s * 0.3);
      ctx.stroke();
    }
    // trunk
    var tg = ctx.createLinearGradient(0, -s, 0, s * 0.2);
    tg.addColorStop(0, '#3a2a6b');
    tg.addColorStop(1, '#1b1038');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-s * 0.14, s * 0.1);
    ctx.quadraticCurveTo(-s * 0.09, -s * 0.35, -s * 0.05, -s * 0.62);
    ctx.lineTo(s * 0.05, -s * 0.62);
    ctx.quadraticCurveTo(s * 0.09, -s * 0.35, s * 0.14, s * 0.1);
    ctx.closePath();
    ctx.fill();
    // branches
    ctx.strokeStyle = '#2b1d52';
    ctx.lineWidth = 3.4;
    ctx.lineCap = 'round';
    var br = [[-0.05, -0.55, -0.42, -0.86], [0.05, -0.55, 0.42, -0.86], [-0.02, -0.6, -0.18, -1.0], [0.02, -0.6, 0.2, -1.02]];
    for (var b = 0; b < br.length; b++) {
      ctx.beginPath();
      ctx.moveTo(br[b][0] * s, br[b][1] * s);
      ctx.quadraticCurveTo(br[b][0] * s * 0.6, (br[b][1] - 0.12) * s, br[b][2] * s, br[b][3] * s);
      ctx.stroke();
    }
    // canopy
    var pulse = 0.75 + Math.sin(t * 1.6) * 0.12;
    var leaves = [[0, -0.78, 0.42], [-0.34, -0.9, 0.3], [0.34, -0.9, 0.3], [-0.62, -0.74, 0.24], [0.62, -0.74, 0.24], [0, -1.05, 0.26], [-0.2, -0.62, 0.2], [0.2, -0.62, 0.2]];
    for (var i = 0; i < leaves.length; i++) {
      var lf = leaves[i];
      var rad = lf[2] * s * (0.92 + Math.sin(t * 2 + i) * 0.06);
      var al = (0.16 + 0.1 * pulse) * (0.45 + hpPct * 0.75);
      var lg = ctx.createRadialGradient(lf[0] * s, lf[1] * s, 1, lf[0] * s, lf[1] * s, rad);
      lg.addColorStop(0, 'rgba(150,255,220,' + (al + 0.28) + ')');
      lg.addColorStop(0.55, 'rgba(110,220,255,' + al + ')');
      lg.addColorStop(1, 'rgba(80,120,255,0)');
      ctx.fillStyle = lg;
      ctx.beginPath(); ctx.arc(lf[0] * s, lf[1] * s, rad, 0, 6.28); ctx.fill();
    }
    // heart
    var hg = ctx.createRadialGradient(0, -s * 0.55, 0, 0, -s * 0.55, s * 0.28);
    hg.addColorStop(0, 'rgba(255,250,220,' + (0.85 * pulse) + ')');
    hg.addColorStop(0.45, 'rgba(255,210,120,.5)');
    hg.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = hg;
    ctx.beginPath(); ctx.arc(0, -s * 0.55, s * 0.28, 0, 6.28); ctx.fill();

    // shield dome
    if (game && game.shield > 0) {
      var sh = Math.min(1, game.shield / (game.treeMax * 0.4));
      ctx.strokeStyle = 'rgba(143,214,255,' + (0.25 + sh * 0.45) + ')';
      ctx.lineWidth = 2 + sh * 2;
      ctx.beginPath();
      ctx.arc(0, -s * 0.35, s * 1.05, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.restore();
    if (demo) { }
  }

  // ---- units -------------------------------------------------
  function drawUnits(t) {
    for (var i = 0; i < L.CELLS; i++) {
      var u = game.board[i];
      if (!u) continue;
      if (drag && drag.moved && drag.from === i) continue;
      var p = game.cellPos(i);
      drawUnit(u, X(p.x), Y(p.y) + Math.sin(t * 2 + i * 1.7) * 2, t, i);
    }
  }

  function drawUnit(u, x, y, t, idx) {
    var st = game.unitStats(u);
    var g = u.grade;
    var r = UR * (1 + (g - 1) * 0.055) * (u.mythic ? 1.22 : 1);
    var anim = u.atkAnim || 0;
    var hurt = u.flash > 0 && u.hp / u.maxHp < 0.99;

    ctx.save();
    ctx.translate(x, y);
    // shadow
    ctx.fillStyle = 'rgba(0,0,0,.35)';
    ctx.beginPath(); ctx.ellipse(0, r * 0.92, r * 0.72, r * 0.24, 0, 0, 6.28); ctx.fill();

    // aura
    var aura = glowSprite(st.color);
    var ar = r * (2.1 + (g - 1) * 0.15) * (1 + anim * 0.12);
    ctx.globalAlpha = 0.5 + g * 0.06;
    ctx.drawImage(aura, -ar, -ar, ar * 2, ar * 2);
    ctx.globalAlpha = 1;

    // grade ring
    ctx.strokeStyle = g === 5 ? 'rgba(255,150,220,.95)' : g === 4 ? 'rgba(255,207,106,.95)' : g === 3 ? 'rgba(185,140,255,.85)' : g === 2 ? 'rgba(95,211,255,.7)' : 'rgba(160,180,215,.5)';
    ctx.lineWidth = 1 + g * 0.7;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.88, r * (0.8 + anim * 0.05), r * 0.26, 0, 0, 6.28);
    ctx.stroke();

    // wings for high grade
    if (g >= 4) {
      ctx.fillStyle = 'rgba(255,240,200,' + (g === 5 ? 0.5 : 0.35) + ')';
      for (var wg = -1; wg <= 1; wg += 2) {
        ctx.beginPath();
        ctx.moveTo(wg * r * 0.7, -r * 0.1);
        ctx.quadraticCurveTo(wg * r * 1.6, -r * 0.9, wg * r * 1.75, -r * 0.15);
        ctx.quadraticCurveTo(wg * r * 1.15, -r * 0.1, wg * r * 0.7, r * 0.2);
        ctx.closePath(); ctx.fill();
      }
    }
    if (u.mythic) {
      // mythic halo ring
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, -r * 1.15, r * 0.9, r * 0.22, 0, 0, 6.28);
      ctx.stroke();
      var sp = glowSprite(u.mythic === 'chaos' ? '#ff4fa8' : '#5dffa8');
      ctx.globalAlpha = 0.55 + Math.sin(t * 3) * 0.15;
      ctx.drawImage(sp, -r * 1.9, -r * 1.9, r * 3.8, r * 3.8);
      ctx.globalAlpha = 1;
    }

    var squash = 1 + anim * 0.08;
    ctx.scale(1 / squash, squash);
    if (u.mythic) drawMythic(u, r, t, anim);
    else drawBody(u.type, r, t, anim, st);
    ctx.restore();

    // hp bar (only when damaged)
    if (u.hp < u.maxHp - 0.5) {
      var bw = r * 1.5, hpr = Math.max(0, u.hp / u.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      roundRect(x - bw / 2, y - r * 1.5, bw, 4, 2); ctx.fill();
      ctx.fillStyle = hpr > 0.5 ? '#7dffb0' : hpr > 0.25 ? '#ffd166' : '#ff5f7a';
      roundRect(x - bw / 2, y - r * 1.5, bw * hpr, 4, 2); ctx.fill();
    }
    // grade pips
    if (!u.mythic) {
      for (var k = 0; k < g; k++) {
        ctx.fillStyle = L.GRADE_COLOR[g] || '#fff';
        ctx.beginPath();
        ctx.arc(x - (g - 1) * 4 + k * 8, y + r * 1.12, 2.1, 0, 6.28);
        ctx.fill();
      }
    }
    // selection
    if (selected === idx) {
      ctx.strokeStyle = 'rgba(255,255,255,.8)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(x, y + r * 0.88, r * 0.95, r * 0.32, 0, 0, 6.28); ctx.stroke();
    }
  }

  function drawBody(type, r, t, anim, st) {
    var c = L.UNITS[type].color, cg = L.UNITS[type].glow;
    var dark = shade(c, -0.45);
    var lift = -anim * r * 0.12;
    ctx.translate(0, lift);
    if (type === 0) {
      // 화염 정령
      // outer glow flame
      var fg0 = ctx.createRadialGradient(0, r * 0.1, r * 0.1, 0, r * 0.1, r * 1.25);
      fg0.addColorStop(0, 'rgba(255,210,120,.65)');
      fg0.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = fg0;
      ctx.beginPath(); ctx.arc(0, r * 0.1, r * 1.25, 0, 6.28); ctx.fill();
      var fg = ctx.createLinearGradient(0, -r * 1.3, 0, r);
      fg.addColorStop(0, '#fff8d8'); fg.addColorStop(0.28, '#ffd76a');
      fg.addColorStop(0.62, '#ff8a3c'); fg.addColorStop(1, '#b8300a');
      ctx.fillStyle = fg;
      var tip = -r * 1.32 - anim * r * 0.14;
      ctx.beginPath();
      ctx.moveTo(0, tip);
      ctx.bezierCurveTo(r * 0.42, -r * 0.78, r * 0.92, -r * 0.35, r * 0.74, r * 0.34);
      ctx.bezierCurveTo(r * 0.58, r * 0.98, -r * 0.58, r * 0.98, -r * 0.74, r * 0.34);
      ctx.bezierCurveTo(-r * 0.92, -r * 0.35, -r * 0.42, -r * 0.78, 0, tip);
      ctx.closePath(); ctx.fill();
      // inner flame
      ctx.fillStyle = 'rgba(255,252,225,.92)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.55);
      ctx.bezierCurveTo(r * 0.34, -r * 0.2, r * 0.36, r * 0.45, 0, r * 0.72);
      ctx.bezierCurveTo(-r * 0.36, r * 0.45, -r * 0.34, -r * 0.2, 0, -r * 0.55);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,235,.9)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.28, r * 0.26, r * 0.38, 0, 0, 6.28);
      ctx.fill();
      // eyes
      eyes(0, r * 0.12, r * 0.19, r * 0.09, '#2a0a02');
      // sparks
      ctx.fillStyle = 'rgba(255,210,120,.9)';
      for (var k = 0; k < 3; k++) {
        var a = t * 2 + k * 2.1;
        ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.8, -r * 0.5 + Math.sin(a * 1.3) * r * 0.4, 1.3, 0, 6.28); ctx.fill();
      }
    } else if (type === 1) {
      // 서리 정령
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.95);
      ctx.quadraticCurveTo(r * 0.75, -r * 0.3, r * 0.66, r * 0.95);
      ctx.lineTo(-r * 0.66, r * 0.95);
      ctx.quadraticCurveTo(-r * 0.75, -r * 0.3, 0, -r * 0.95);
      ctx.fill();
      var ig = ctx.createLinearGradient(0, -r, 0, r);
      ig.addColorStop(0, cg); ig.addColorStop(1, 'rgba(60,160,220,.85)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.7);
      ctx.quadraticCurveTo(r * 0.5, -r * 0.15, r * 0.42, r * 0.85);
      ctx.lineTo(-r * 0.42, r * 0.85);
      ctx.quadraticCurveTo(-r * 0.5, -r * 0.15, 0, -r * 0.7);
      ctx.fill();
      // hood face
      ctx.fillStyle = '#0a1c33';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.34, r * 0.3, r * 0.34, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#c9f7ff';
      ctx.beginPath(); ctx.arc(-r * 0.11, -r * 0.36, r * 0.055, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.11, -r * 0.36, r * 0.055, 0, 6.28); ctx.fill();
      // staff
      ctx.strokeStyle = 'rgba(200,245,255,.9)'; ctx.lineWidth = Math.max(1.4, r * 0.075);
      ctx.beginPath(); ctx.moveTo(-r * 0.78, r * 0.85); ctx.lineTo(-r * 0.52, -r * 0.72); ctx.stroke();
      // staff crystal
      ctx.fillStyle = '#e8fdff';
      ctx.beginPath();
      ctx.moveTo(-r * 0.52, -r * 1.12); ctx.lineTo(-r * 0.34, -r * 0.74);
      ctx.lineTo(-r * 0.52, -r * 0.5); ctx.lineTo(-r * 0.7, -r * 0.74);
      ctx.closePath(); ctx.fill();
      // floating ice shards
      ctx.fillStyle = 'rgba(190,245,255,.8)';
      for (var ic = 0; ic < 2; ic++) {
        var ia = t * 1.4 + ic * 3.1;
        ctx.save();
        ctx.translate(r * 0.85, -r * 0.35 + Math.sin(ia) * r * 0.22);
        ctx.rotate(ia * 0.5);
        ctx.beginPath(); ctx.moveTo(0, -r * 0.14); ctx.lineTo(r * 0.09, 0); ctx.lineTo(0, r * 0.14); ctx.lineTo(-r * 0.09, 0); ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // head crystal
      ctx.fillStyle = '#e8fdff';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.05); ctx.lineTo(r * 0.12, -r * 0.86); ctx.lineTo(0, -r * 0.7); ctx.lineTo(-r * 0.12, -r * 0.86);
      ctx.closePath(); ctx.fill();
    } else if (type === 2) {
      // 번개 정령 (날개 새)
      ctx.fillStyle = 'rgba(147,182,255,.28)';
      for (var wg = -1; wg <= 1; wg += 2) {
        ctx.beginPath();
        ctx.moveTo(wg * r * 0.15, -r * 0.2);
        ctx.lineTo(wg * r * 1.15, -r * 0.95);
        ctx.lineTo(wg * r * 0.78, -r * 0.15);
        ctx.lineTo(wg * r * 1.2, r * 0.1);
        ctx.lineTo(wg * r * 0.25, r * 0.22);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(210,230,255,.75)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      var bg2 = ctx.createLinearGradient(0, -r * 0.6, 0, r * 0.8);
      bg2.addColorStop(0, '#e6eeff'); bg2.addColorStop(0.5, c); bg2.addColorStop(1, '#4a5cc0');
      ctx.fillStyle = bg2;
      ctx.beginPath(); ctx.ellipse(0, r * 0.1, r * 0.42, r * 0.62, 0, 0, 6.28); ctx.fill();
      // head
      ctx.beginPath(); ctx.arc(0, -r * 0.58, r * 0.34, 0, 6.28); ctx.fill();
      // beak
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.moveTo(r * 0.26, -r * 0.6); ctx.lineTo(r * 0.62, -r * 0.5); ctx.lineTo(r * 0.26, -r * 0.42); ctx.closePath(); ctx.fill();
      eyes(0, -r * 0.63, r * 0.14, r * 0.06, '#141a33');
      // tail
      ctx.strokeStyle = cg; ctx.lineWidth = Math.max(1.4, r * 0.07);
      ctx.beginPath(); ctx.moveTo(-r * 0.1, r * 0.6); ctx.lineTo(-r * 0.32, r * 1.05); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.1, r * 0.6); ctx.lineTo(r * 0.32, r * 1.05); ctx.stroke();
    } else if (type === 3) {
      // 달빛 사수 (사슴)
      var dg = ctx.createLinearGradient(0, -r * 0.4, 0, r);
      dg.addColorStop(0, cg); dg.addColorStop(1, '#6b3fa8');
      ctx.fillStyle = dg;
      ctx.beginPath(); ctx.ellipse(0, r * 0.25, r * 0.55, r * 0.4, 0, 0, 6.28); ctx.fill();
      // neck+head
      ctx.beginPath(); ctx.ellipse(r * 0.24, -r * 0.35, r * 0.2, r * 0.4, -0.25, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.38, -r * 0.7, r * 0.26, r * 0.18, -0.35, 0, 6.28); ctx.fill();
      // legs
      ctx.strokeStyle = '#4b2a7a'; ctx.lineWidth = Math.max(1.6, r * 0.09);
      for (var lg = 0; lg < 4; lg++) {
        var lx = -r * 0.42 + lg * r * 0.3;
        ctx.beginPath(); ctx.moveTo(lx, r * 0.55); ctx.lineTo(lx - (lg < 2 ? 3 : -2), r * 0.98); ctx.stroke();
      }
      // antlers
      ctx.strokeStyle = '#e6d3ff'; ctx.lineWidth = Math.max(1.2, r * 0.055);
      ctx.beginPath(); ctx.moveTo(r * 0.42, -r * 0.85); ctx.quadraticCurveTo(r * 0.5, -r * 1.25, r * 0.72, -r * 1.3); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.85); ctx.quadraticCurveTo(r * 0.22, -r * 1.25, r * 0.05, -r * 1.32); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.55, -r * 1.12); ctx.lineTo(r * 0.8, -r * 1.12); ctx.stroke();
      // eye
      ctx.fillStyle = '#f2e6ff';
      ctx.beginPath(); ctx.arc(r * 0.46, -r * 0.73, r * 0.05, 0, 6.28); ctx.fill();
      // crescent
      ctx.strokeStyle = 'rgba(230,200,255,.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(-r * 0.55, -r * 0.9, r * 0.22, 0.5, 4.6); ctx.stroke();
    } else if (type === 4) {
      // 수호 거북
      ctx.fillStyle = '#2a5f52';
      ctx.beginPath(); ctx.ellipse(0, r * 0.62, r * 0.72, r * 0.22, 0, 0, 6.28); ctx.fill();
      var sg = ctx.createLinearGradient(0, -r * 0.5, 0, r * 0.7);
      sg.addColorStop(0, cg); sg.addColorStop(1, '#1f7a63');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.18, r * 0.72, r * 0.62, 0, Math.PI, 0);
      ctx.closePath(); ctx.fill();
      // plates
      ctx.strokeStyle = 'rgba(10,60,50,.75)'; ctx.lineWidth = 1.2;
      for (var pk = -1; pk <= 1; pk++) {
        ctx.beginPath();
        ctx.ellipse(pk * r * 0.28, r * 0.02 - Math.abs(pk) * r * 0.06, r * 0.16, r * 0.22, 0, 0, 6.28);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, r * 0.3, r * 0.5, r * 0.28, 0, 0, 6.28); ctx.stroke();
      // head
      ctx.fillStyle = '#95ffd8';
      ctx.beginPath(); ctx.ellipse(r * 0.62, r * 0.34, r * 0.24, r * 0.19, 0.2, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#0d2b26';
      ctx.beginPath(); ctx.arc(r * 0.7, r * 0.3, r * 0.05, 0, 6.28); ctx.fill();
      // legs
      ctx.fillStyle = '#2f8f76';
      for (var l2 = 0; l2 < 4; l2++) {
        var lx2 = -r * 0.5 + l2 * r * 0.34;
        roundRect(lx2 - r * 0.09, r * 0.6, r * 0.18, r * 0.28, r * 0.07); ctx.fill();
      }
    } else {
      // 물방울 두꺼비
      var wg2 = ctx.createLinearGradient(0, -r * 0.4, 0, r);
      wg2.addColorStop(0, cg); wg2.addColorStop(0.5, c); wg2.addColorStop(1, '#1f6fb0');
      ctx.fillStyle = wg2;
      ctx.beginPath(); ctx.ellipse(0, r * 0.3, r * 0.82, r * 0.6, 0, 0, 6.28); ctx.fill();
      // eyes bumps
      ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.3, r * 0.27, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.32, -r * 0.3, r * 0.27, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.34, r * 0.16, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.32, -r * 0.34, r * 0.16, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#0a2540';
      ctx.beginPath(); ctx.arc(-r * 0.32, -r * 0.34, r * 0.08, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.32, -r * 0.34, r * 0.08, 0, 6.28); ctx.fill();
      // mouth
      ctx.strokeStyle = '#0a3a5c'; ctx.lineWidth = Math.max(1.2, r * 0.06);
      ctx.beginPath(); ctx.arc(0, r * 0.42, r * 0.28, 0.15, Math.PI - 0.15); ctx.stroke();
      // water crown
      ctx.fillStyle = 'rgba(200,245,255,.9)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.05); ctx.lineTo(r * 0.12, -r * 0.8); ctx.lineTo(-r * 0.12, -r * 0.8); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -r * 0.8, r * 0.1, 0, 6.28); ctx.fill();
    }
  }

  function drawMythic(u, r, t, anim) {
    var id = u.mythic;
    if (id === 'chaos') {
      // 혼돈의 마신: 뿔 달린 거대 실루엣 + 눈 3개
      ctx.fillStyle = 'rgba(60,10,40,.9)';
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.1);
      ctx.quadraticCurveTo(r * 0.95, -r * 0.6, r * 0.7, r * 0.9);
      ctx.quadraticCurveTo(0, r * 1.15, -r * 0.7, r * 0.9);
      ctx.quadraticCurveTo(-r * 0.95, -r * 0.6, 0, -r * 1.1);
      ctx.fill();
      var g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, '#ff9ad4'); g.addColorStop(0.5, '#ff2f8e'); g.addColorStop(1, '#5b0d3a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.9);
      ctx.quadraticCurveTo(r * 0.7, -r * 0.4, r * 0.5, r * 0.8);
      ctx.quadraticCurveTo(0, r * 1.0, -r * 0.5, r * 0.8);
      ctx.quadraticCurveTo(-r * 0.7, -r * 0.4, 0, -r * 0.9);
      ctx.fill();
      // horns
      ctx.strokeStyle = '#ffd0e8'; ctx.lineWidth = Math.max(2, r * 0.1);
      ctx.beginPath(); ctx.moveTo(-r * 0.45, -r * 0.85); ctx.quadraticCurveTo(-r * 1.0, -r * 1.25, -r * 0.72, -r * 1.55); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.45, -r * 0.85); ctx.quadraticCurveTo(r * 1.0, -r * 1.25, r * 0.72, -r * 1.55); ctx.stroke();
      // eyes
      for (var e = -1; e <= 1; e++) {
        ctx.fillStyle = 'rgba(255,245,200,' + (0.7 + Math.sin(t * 5 + e) * 0.3) + ')';
        ctx.beginPath(); ctx.ellipse(e * r * 0.3, -r * 0.25, r * 0.11, r * 0.07, 0, 0, 6.28); ctx.fill();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(0, r * 0.1); ctx.lineTo(r * 0.18, r * 0.42); ctx.lineTo(-r * 0.18, r * 0.42); ctx.closePath(); ctx.fill();
    } else if (id === 'fate') {
      // 운명의 씨앗: 황금 씨앗 + 날개 + 궤도 링
      ctx.save();
      ctx.globalAlpha = 0.55;
      var halo = glowSprite('#ffe9a8');
      ctx.drawImage(halo, -r * 2.4, -r * 2.4, r * 4.8, r * 4.8);
      ctx.globalAlpha = 1;
      for (var ry = 0; ry < 8; ry++) {
        var ra = ry / 8 * 6.28 + t * 0.6;
        ctx.strokeStyle = 'rgba(255,240,190,' + (0.25 + 0.2 * Math.sin(t * 3 + ry)) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ra) * r * 1.1, Math.sin(ra) * r * 1.1);
        ctx.lineTo(Math.cos(ra) * r * 1.55, Math.sin(ra) * r * 1.55);
        ctx.stroke();
      }
      ctx.rotate(Math.sin(t * 1.2) * 0.08);
      ctx.strokeStyle = 'rgba(255,247,214,.85)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.34, 0.4, 0, 6.28); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r * 0.34, -0.4, 0, 6.28); ctx.stroke();
      var fg3 = ctx.createRadialGradient(-r * 0.2, -r * 0.25, r * 0.05, 0, 0, r);
      fg3.addColorStop(0, '#fffdf0'); fg3.addColorStop(0.45, '#ffd76a'); fg3.addColorStop(1, '#c47a10');
      ctx.fillStyle = fg3;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.82, 0, 0, 6.28); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 0.82, 0, 0, 6.28); ctx.stroke();
      // 날개
      ctx.fillStyle = 'rgba(255,246,214,.8)';
      for (var wf = -1; wf <= 1; wf += 2) {
        ctx.beginPath();
        ctx.moveTo(wf * r * 0.5, -r * 0.1);
        ctx.quadraticCurveTo(wf * r * 1.5, -r * 0.95, wf * r * 1.6, -r * 0.05);
        ctx.quadraticCurveTo(wf * r * 1.0, r * 0.1, wf * r * 0.5, r * 0.3);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = '#5a2c00';
      ctx.beginPath(); ctx.ellipse(-r * 0.16, -r * 0.12, r * 0.07, r * 0.1, 0, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.16, -r * 0.12, r * 0.07, r * 0.1, 0, 0, 6.28); ctx.fill();
      ctx.restore();
    } else {
      // 세계수의 어머니: 빛나는 여신 실루엣 + 나뭇가지
      var g2 = ctx.createLinearGradient(0, -r * 1.2, 0, r);
      g2.addColorStop(0, '#e6fff2'); g2.addColorStop(0.5, '#5dffa8'); g2.addColorStop(1, '#0f5f45');
      ctx.fillStyle = g2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.15);
      ctx.quadraticCurveTo(r * 0.62, -r * 0.5, r * 0.55, r * 0.95);
      ctx.lineTo(-r * 0.55, r * 0.95);
      ctx.quadraticCurveTo(-r * 0.62, -r * 0.5, 0, -r * 1.15);
      ctx.fill();
      // halo
      ctx.strokeStyle = 'rgba(200,255,225,.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, -r * 1.2, r * 0.34, 0, 6.28); ctx.stroke();
      // face
      ctx.fillStyle = '#0d3327';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.72, r * 0.22, r * 0.26, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#d8ffe9';
      ctx.beginPath(); ctx.arc(-r * 0.08, -r * 0.75, r * 0.05, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.08, -r * 0.75, r * 0.05, 0, 6.28); ctx.fill();
      // branches
      ctx.strokeStyle = 'rgba(210,255,230,.9)'; ctx.lineWidth = Math.max(1.6, r * 0.07);
      ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.4); ctx.quadraticCurveTo(-r * 0.85, -r * 0.7, -r * 0.95, -r * 1.2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.2, -r * 0.4); ctx.quadraticCurveTo(r * 0.85, -r * 0.7, r * 0.95, -r * 1.2); ctx.stroke();
      // leaves
      ctx.fillStyle = 'rgba(180,255,215,.9)';
      [[-0.95, -1.2], [0.95, -1.2], [-0.75, -0.85], [0.75, -0.85]].forEach(function (q) {
        ctx.beginPath(); ctx.ellipse(q[0] * r, q[1] * r, r * 0.13, r * 0.07, 0, 0, 6.28); ctx.fill();
      });
    }
  }

  function eyes(cx, cy, dx, r, color) {
    ctx.fillStyle = color || '#12060a';
    ctx.beginPath(); ctx.arc(cx - dx, cy, r, 0, 6.28); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + dx, cy, r, 0, 6.28); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.9)';
    ctx.beginPath(); ctx.arc(cx - dx + r * 0.3, cy - r * 0.35, r * 0.38, 0, 6.28); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + dx + r * 0.3, cy - r * 0.35, r * 0.38, 0, 6.28); ctx.fill();
  }

  // ---- enemies ----------------------------------------------
  function drawFreeze(t) {
    if (!game || game.freeze <= 0) return;
    var a = Math.min(1, game.freeze / 0.6);
    var p0 = game.cellPos(0), p2 = game.cellPos(11);
    var x0 = X(p0.x) - view.w * 0.11, y0 = Y(p0.y) - view.h * 0.07;
    var w = X(p2.x) - X(p0.x) + view.w * 0.22, h = Y(p2.y) - Y(p0.y) + view.h * 0.14;
    ctx.save();
    ctx.globalAlpha = 0.55 * a;
    var g = ctx.createLinearGradient(x0, y0, x0 + w, y0 + h);
    g.addColorStop(0, 'rgba(160,240,255,.45)');
    g.addColorStop(1, 'rgba(90,150,255,.28)');
    ctx.fillStyle = g;
    roundRect(x0 - 6, y0 - 6, w + 12, h + 12, 16); ctx.fill();
    ctx.globalAlpha = 0.9 * a;
    ctx.strokeStyle = 'rgba(220,250,255,.8)'; ctx.lineWidth = 1.4;
    for (var i = 0; i < 26; i++) {
      var fx2 = x0 + Math.random() * w, fy2 = y0 + Math.random() * h;
      ctx.beginPath();
      ctx.moveTo(fx2, fy2);
      ctx.lineTo(fx2 + (Math.random() - 0.5) * 12, fy2 + (Math.random() - 0.5) * 12);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawEnemies(t) {
    var es = game.enemies;
    for (var i = 0; i < es.length; i++) {
      var e = es[i];
      var x = X(e.x), y = Y(e.y);
      var r = e.r * view.w * (1 + Math.sin(t * 3 + (e.wob || 0)) * 0.03);
      ctx.save();
      ctx.translate(x, y);
      var eg = glowSprite(e.color);
      ctx.globalAlpha = e.boss ? 0.75 : 0.45;
      ctx.drawImage(eg, -r * 2.1, -r * 2.1, r * 4.2, r * 4.2);
      ctx.globalAlpha = 1;
      if (e.boss && e.gimmick === 'drain' && e.g2) {
        ctx.save();
        ctx.globalAlpha = 0.5 + Math.sin(t * 6) * 0.2;
        ctx.strokeStyle = '#ff2f5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(0, (Y(L.LAYOUT.treeY) - y) * 0.5, X(0.5) - x, Y(L.LAYOUT.treeY) - y);
        ctx.stroke();
        ctx.restore();
      }
      if (e.boss) drawBoss(e, r, t);
      else drawMonster(e, r, t);
      // flash
      if (e.hitT > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = 'rgba(255,255,255,' + (e.hitT * 2.2) + ')';
        ctx.beginPath(); ctx.arc(0, 0, r * 1.05, 0, 6.28); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      ctx.restore();
      // hp bar
      if (e.hp < e.maxHp - 0.01 && !e.boss) {
        var bw = r * 2.1, hpr = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = 'rgba(0,0,0,.55)';
        roundRect(x - bw / 2, y - r - 7, bw, 3.4, 1.7); ctx.fill();
        ctx.fillStyle = e.elite ? '#ffd166' : '#ff6b8b';
        roundRect(x - bw / 2, y - r - 7, bw * hpr, 3.4, 1.7); ctx.fill();
      }
      if (e.slow > 0) {
        ctx.strokeStyle = 'rgba(143,240,255,.55)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(x, y, r + 3, 0, 6.28); ctx.stroke();
      }
    }
  }

  function drawMonster(e, r, t) {
    var c = e.color;
    var dark = shade(c, -0.62), lite = shade(c, 0.22);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    if (e.kind === 'mote') {
      // 찌그러진 결정 파편 + 외눈
      var g = ctx.createLinearGradient(0, -r, 0, r);
      g.addColorStop(0, lite); g.addColorStop(0.45, c); g.addColorStop(1, dark);
      ctx.fillStyle = g;
      ctx.beginPath();
      for (var i = 0; i < 12; i++) {
        var a = i / 12 * 6.28 - Math.PI / 2 + Math.sin(t * 1.5 + e.wob) * 0.2;
        var rr = (i % 2) ? r * 0.52 : r * 1.12;
        var px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,110,190,.5)'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.fillStyle = '#fff2f8';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.33, r * 0.4, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#1c0212';
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.1, r * 0.3, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(255,70,130,.85)';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.045, 0, 6.28); ctx.fill();

    } else if (e.kind === 'hound') {
      // 가시 사냥개: 낮게 웅크린 몸 + 등가시 + 앞니
      ctx.strokeStyle = dark; ctx.lineWidth = Math.max(2, r * 0.2);
      [[-0.62, 0.1], [0.62, 0.1], [-0.48, -0.5], [0.48, -0.5]].forEach(function (l) {
        ctx.beginPath(); ctx.moveTo(l[0] * r, l[1] * r); ctx.lineTo(l[0] * r * 1.15, r * 0.78); ctx.stroke();
      });
      var bg2 = ctx.createLinearGradient(0, -r * 0.6, 0, r * 0.7);
      bg2.addColorStop(0, lite); bg2.addColorStop(0.5, c); bg2.addColorStop(1, dark);
      ctx.fillStyle = bg2;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.98, r * 0.58, 0, 0, 6.28); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,180,.45)'; ctx.lineWidth = 1.2; ctx.stroke();
      // 등가시
      ctx.fillStyle = '#ff9ec4';
      for (var s = -1; s <= 1; s++) {
        ctx.beginPath();
        ctx.moveTo(s * r * 0.42 - r * 0.14, -r * 0.42);
        ctx.lineTo(s * r * 0.42 + r * 0.02, -r * 1.02);
        ctx.lineTo(s * r * 0.42 + r * 0.16, -r * 0.38);
        ctx.closePath(); ctx.fill();
      }
      // 머리
      ctx.fillStyle = bg2;
      ctx.beginPath(); ctx.arc(0, r * 0.5, r * 0.44, 0, 6.28); ctx.fill();
      ctx.strokeStyle = 'rgba(255,120,180,.45)'; ctx.stroke();
      // 앞니
      ctx.fillStyle = '#fff6e8';
      ctx.beginPath(); ctx.moveTo(-r * 0.16, r * 0.66); ctx.lineTo(-r * 0.06, r * 0.95); ctx.lineTo(r * 0.02, r * 0.66); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.06, r * 0.66); ctx.lineTo(r * 0.16, r * 0.95); ctx.lineTo(r * 0.24, r * 0.66); ctx.closePath(); ctx.fill();
      // 눈
      ctx.fillStyle = '#ffe27a';
      ctx.beginPath(); ctx.ellipse(-r * 0.17, r * 0.4, r * 0.12, r * 0.09, -0.2, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.17, r * 0.4, r * 0.12, r * 0.09, 0.2, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#2a0a08';
      ctx.beginPath(); ctx.arc(-r * 0.17, r * 0.41, r * 0.05, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.17, r * 0.41, r * 0.05, 0, 6.28); ctx.fill();

    } else if (e.kind === 'brute') {
      // 썩은 거인: 둔탁한 몸통 + 어깨판 + 상어 이빨
      var bgr = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r);
      bgr.addColorStop(0, lite); bgr.addColorStop(0.55, c); bgr.addColorStop(1, dark);
      ctx.fillStyle = bgr;
      ctx.beginPath(); ctx.ellipse(0, 0, r * 0.92, r * 0.9, 0, 0, 6.28); ctx.fill();
      ctx.strokeStyle = 'rgba(255,110,190,.4)'; ctx.lineWidth = 1.4; ctx.stroke();
      // 어깨판
      ctx.fillStyle = shade(c, -0.35);
      ctx.beginPath(); ctx.ellipse(-r * 0.72, -r * 0.28, r * 0.3, r * 0.24, -0.5, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.72, -r * 0.28, r * 0.3, r * 0.24, 0.5, 0, 6.28); ctx.fill();
      // 균열
      ctx.strokeStyle = 'rgba(255,150,220,.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.62); ctx.lineTo(-r * 0.02, -r * 0.12); ctx.lineTo(-r * 0.24, r * 0.36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.34, -r * 0.42); ctx.lineTo(r * 0.12, r * 0.06); ctx.stroke();
      // 눈
      ctx.fillStyle = '#ff3a6e';
      ctx.beginPath(); ctx.ellipse(-r * 0.22, -r * 0.2, r * 0.14, r * 0.1, -0.25, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.22, -r * 0.2, r * 0.14, r * 0.1, 0.25, 0, 6.28); ctx.fill();
      // 이빨
      ctx.fillStyle = '#ffeede';
      for (var tk = -1; tk <= 1; tk++) {
        ctx.beginPath();
        ctx.moveTo(tk * r * 0.22 - r * 0.07, r * 0.3);
        ctx.lineTo(tk * r * 0.22, r * 0.56);
        ctx.lineTo(tk * r * 0.22 + r * 0.07, r * 0.3);
        ctx.closePath(); ctx.fill();
      }

    } else if (e.kind === 'runner') {
      // 재앙 추적자: 유닛을 지나쳐 곧장 나무로 달린다
      ctx.strokeStyle = 'rgba(255,90,140,.35)';
      ctx.lineWidth = 1.6;
      for (var sl = -1; sl <= 1; sl++) {
        ctx.beginPath();
        ctx.moveTo(sl * r * 0.3, -r * 1.1 - Math.abs(sl) * r * 0.2);
        ctx.lineTo(sl * r * 0.3, -r * 1.7 - Math.abs(sl) * r * 0.3);
        ctx.stroke();
      }
      var rg2 = ctx.createLinearGradient(0, -r, 0, r);
      rg2.addColorStop(0, '#ffb3c8'); rg2.addColorStop(0.5, '#ff4d78'); rg2.addColorStop(1, '#7a0a24');
      ctx.fillStyle = rg2;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.25);
      ctx.lineTo(r * 0.7, -r * 0.1);
      ctx.lineTo(r * 0.34, r * 0.95);
      ctx.lineTo(-r * 0.34, r * 0.95);
      ctx.lineTo(-r * 0.7, -r * 0.1);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,220,230,.8)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = '#fff3f6';
      ctx.beginPath(); ctx.ellipse(-r * 0.16, -r * 0.15, r * 0.13, r * 0.1, 0, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.16, -r * 0.15, r * 0.13, r * 0.1, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#3a0010';
      ctx.beginPath(); ctx.arc(-r * 0.16, -r * 0.15, r * 0.06, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.16, -r * 0.15, r * 0.06, 0, 6.28); ctx.fill();
    } else if (e.kind === 'split') {
      // 분열하는 재앙: 두 덩이가 붙어 있는 젤리
      var sg2 = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
      sg2.addColorStop(0, lite); sg2.addColorStop(0.6, c); sg2.addColorStop(1, dark);
      ctx.fillStyle = sg2;
      ctx.beginPath(); ctx.arc(-r * 0.32, 0, r * 0.62, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.32, 0, r * 0.62, 0, 6.28); ctx.fill();
      ctx.strokeStyle = 'rgba(255,140,210,.55)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(-r * 0.32, 0, r * 0.62, 0, 6.28); ctx.stroke();
      ctx.beginPath(); ctx.arc(r * 0.32, 0, r * 0.62, 0, 6.28); ctx.stroke();
      ctx.fillStyle = '#fff2fa';
      ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.05, r * 0.14, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.05, r * 0.14, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#22002a';
      ctx.beginPath(); ctx.arc(-r * 0.34, -r * 0.05, r * 0.06, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.3, -r * 0.05, r * 0.06, 0, 6.28); ctx.fill();
      // 분열 예고 균열
      ctx.strokeStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.moveTo(0, -r * 0.5); ctx.lineTo(0, r * 0.5); ctx.stroke();
    } else if (e.kind === 'wisp') {
      // 저주불꽃: 해골 + 불꽃
      var wg = ctx.createLinearGradient(0, -r * 1.4, 0, r * 0.6);
      wg.addColorStop(0, 'rgba(255,220,140,.15)');
      wg.addColorStop(0.5, 'rgba(255,150,80,.55)');
      wg.addColorStop(1, 'rgba(255,90,40,.15)');
      ctx.fillStyle = wg;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.45 - Math.sin(t * 6 + e.wob) * r * 0.12);
      ctx.quadraticCurveTo(r * 0.85, -r * 0.5, r * 0.42, r * 0.35);
      ctx.quadraticCurveTo(0, r * 0.75, -r * 0.42, r * 0.35);
      ctx.quadraticCurveTo(-r * 0.85, -r * 0.5, 0, -r * 1.45);
      ctx.fill();
      ctx.fillStyle = '#fff3dd';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.05, r * 0.48, r * 0.44, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#29130a';
      ctx.beginPath(); ctx.ellipse(-r * 0.18, -r * 0.12, r * 0.13, r * 0.15, 0, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.18, -r * 0.12, r * 0.13, r * 0.15, 0, 0, 6.28); ctx.fill();
      ctx.fillStyle = 'rgba(255,120,60,.95)';
      ctx.beginPath(); ctx.arc(-r * 0.18, -r * 0.12, r * 0.05, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.arc(r * 0.18, -r * 0.12, r * 0.05, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#29130a';
      for (var tt = -1; tt <= 1; tt++) ctx.fillRect(tt * r * 0.16 - r * 0.03, r * 0.18, r * 0.06, r * 0.16);

    } else {
      // 정예: 재앙 결정
      ctx.fillStyle = 'rgba(60,36,10,.6)';
      ctx.beginPath(); ctx.ellipse(0, r * 0.5, r * 0.9, r * 0.3, 0, 0, 6.28); ctx.fill();
      var eg = ctx.createLinearGradient(0, -r * 1.2, 0, r * 0.8);
      eg.addColorStop(0, '#fffbe0'); eg.addColorStop(0.45, '#ffc247'); eg.addColorStop(1, '#a35c08');
      ctx.fillStyle = eg;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.22); ctx.lineTo(r * 0.5, -r * 0.3); ctx.lineTo(r * 0.34, r * 0.78);
      ctx.lineTo(-r * 0.34, r * 0.78); ctx.lineTo(-r * 0.5, -r * 0.3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -r * 1.22); ctx.lineTo(0, r * 0.78);
      ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke();
      // 눈
      ctx.fillStyle = '#4a1c00';
      ctx.beginPath(); ctx.ellipse(-r * 0.16, -r * 0.15, r * 0.09, r * 0.13, 0, 0, 6.28); ctx.fill();
      ctx.beginPath(); ctx.ellipse(r * 0.16, -r * 0.15, r * 0.09, r * 0.13, 0, 0, 6.28); ctx.fill();
      // 회전 파편
      for (var sh = 0; sh < 3; sh++) {
        var a2 = t * 1.8 + sh * 2.1;
        ctx.fillStyle = 'rgba(255,226,150,.95)';
        ctx.beginPath();
        ctx.arc(Math.cos(a2) * r * 1.15, Math.sin(a2) * r * 0.55 - r * 0.1, r * 0.08, 0, 6.28);
        ctx.fill();
      }
    }
  }

  function drawBoss(e, r, t) {
    var c = e.color;
    // aura
    var gp = glowSprite(c);
    ctx.globalAlpha = 0.55;
    ctx.drawImage(gp, -r * 2, -r * 2, r * 4, r * 4);
    ctx.globalAlpha = 1;
    // body
    ctx.fillStyle = shade(c, -0.7);
    ctx.beginPath();
    for (var i = 0; i < 16; i++) {
      var a = i / 16 * 6.28 + t * 0.25;
      var rr2 = i % 2 ? r * 0.82 : r * 1.0 * (1 + Math.sin(t * 2 + i) * 0.04);
      ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2);
    }
    ctx.closePath(); ctx.fill();
    var bg = ctx.createRadialGradient(-r * 0.2, -r * 0.3, r * 0.1, 0, 0, r);
    bg.addColorStop(0, shade(c, 0.15));
    bg.addColorStop(0.6, c);
    bg.addColorStop(1, shade(c, -0.6));
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.8, 0, 6.28); ctx.fill();
    // eyes
    var n = e.eyes || 5;
    for (var k = 0; k < n; k++) {
      var ang = (k / n) * 6.28 + t * 0.3;
      var ex = Math.cos(ang) * r * 0.38, ey = Math.sin(ang) * r * 0.3;
      var pulse = 0.6 + Math.sin(t * 4 + k) * 0.3;
      ctx.fillStyle = 'rgba(255,240,190,' + pulse + ')';
      ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.09, r * 0.06, ang, 0, 6.28); ctx.fill();
      ctx.fillStyle = '#30040f';
      ctx.beginPath(); ctx.ellipse(ex, ey, r * 0.035, r * 0.05, ang, 0, 6.28); ctx.fill();
    }
    // crown of thorns
    ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.08, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    for (var th = 0; th < 7; th++) {
      var ta = Math.PI * 1.12 + th * (Math.PI * 0.76 / 6);
      var tx = Math.cos(ta) * r * 1.08, ty = Math.sin(ta) * r * 1.08;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx + Math.cos(ta) * r * 0.22, ty + Math.sin(ta) * r * 0.22);
      ctx.stroke();
    }
    // tentacles
    ctx.strokeStyle = shade(c, -0.4); ctx.lineWidth = Math.max(2, r * 0.1); ctx.lineCap = 'round';
    for (var tb = 0; tb < 4; tb++) {
      var ang2 = Math.PI * 0.25 + tb * Math.PI * 0.33;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang2) * r * 0.7, Math.sin(ang2) * r * 0.7);
      ctx.quadraticCurveTo(
        Math.cos(ang2 + 0.3) * r * 1.15, Math.sin(ang2 + 0.3) * r * 1.15 + Math.sin(t * 3 + tb) * 5,
        Math.cos(ang2 + 0.5) * r * 1.35, Math.sin(ang2 + 0.5) * r * 1.35);
      ctx.stroke();
    }
  }

  function drawProjectiles(t) {
    var ps = game.projs;
    for (var i = 0; i < ps.length; i++) {
      var p = ps[i];
      var x = X(p.x), y = Y(p.y);
      var c = p.color;
      ctx.save();
      ctx.translate(x, y);
      // trail
      var ang = Math.atan2(Y(p.ty) - y, X(p.tx) - x);
      ctx.rotate(ang);
      ctx.fillStyle = c;
      ctx.globalAlpha = 0.35;
      ctx.beginPath(); ctx.ellipse(-9, 0, 12, 3.4, 0, 0, 6.28); ctx.fill();
      ctx.globalAlpha = 1;
      var gp = glowSprite(c);
      ctx.drawImage(gp, -13, -13, 26, 26);
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(0, 0, p.mythic ? 6 : 3.6, 0, 6.28); ctx.fill();
      ctx.restore();
    }
  }

  // ---- fx ----------------------------------------------------
  function drawFx(t) {
    var i;
    // beams
    for (i = 0; i < fx.beams.length; i++) {
      var b = fx.beams[i];
      var a = b.life / b.max;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = a;
      var lg = ctx.createLinearGradient(b.x, b.ty, b.x, b.y);
      lg.addColorStop(0, 'rgba(255,255,255,0)');
      lg.addColorStop(0.3, b.color);
      lg.addColorStop(1, '#fff');
      ctx.strokeStyle = lg;
      ctx.lineWidth = b.w * (0.6 + a * 0.8);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, b.ty); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,' + (a * 0.9) + ')';
      ctx.lineWidth = Math.max(1, b.w * 0.35);
      ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(b.x, b.ty); ctx.stroke();
      ctx.restore();
    }
    // bolts
    for (i = 0; i < fx.bolts.length; i++) {
      var bo = fx.bolts[i];
      var al = bo.life / bo.max;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = bo.color;
      ctx.globalAlpha = al;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      for (var k = 0; k < bo.pts.length; k++) {
        var pp = bo.pts[k];
        if (k === 0) ctx.moveTo(pp.x, pp.y);
        else {
          var prev = bo.pts[k - 1];
          var steps = 4;
          for (var s = 1; s <= steps; s++) {
            var f = s / steps;
            var jx = (Math.random() - 0.5) * 10 * (1 - f), jy = (Math.random() - 0.5) * 10 * (1 - f);
            ctx.lineTo(prev.x + (pp.x - prev.x) * f + jx, prev.y + (pp.y - prev.y) * f + jy);
          }
        }
      }
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();
    }
    // rings
    for (i = 0; i < fx.rings.length; i++) {
      var r = fx.rings[i];
      var f2 = 1 - r.life / r.max;
      var rad = r.r0 + (r.r1 - r.r0) * (1 - Math.pow(1 - f2, 2.2));
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - f2) * 0.9;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.w * (1 - f2 * 0.6);
      ctx.beginPath(); ctx.arc(r.x, r.y, rad, 0, 6.28); ctx.stroke();
      ctx.restore();
    }
    // particles
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < fx.parts.length; i++) {
      var p = fx.parts[i];
      var a2 = Math.max(0, p.life / p.max);
      ctx.globalAlpha = a2;
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (0.5 + a2 * 0.8), 0, 6.28); ctx.fill();
    }
    ctx.restore();
    // numbers
    for (i = 0; i < fx.nums.length; i++) {
      var n = fx.nums[i];
      var a3 = Math.max(0, n.life / n.max);
      ctx.save();
      ctx.globalAlpha = Math.min(1, a3 * 1.6);
      ctx.font = '800 ' + n.size + 'px "Black Han Sans","Jua",system-ui,sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = 'rgba(8,2,20,.85)';
      ctx.strokeText(n.t, n.x, n.y);
      ctx.fillStyle = n.c;
      ctx.fillText(n.t, n.x, n.y);
      ctx.restore();
    }
  }

  function drawDrag(t) {
    if (!drag || !drag.moved || !game) return;
    var u = game.board[drag.from];
    if (!u) return;
    var to = cellAt(drag.x, drag.y);
    ctx.save();
    ctx.globalAlpha = 0.9;
    drawUnit(u, drag.x, drag.y - 6, t, -1);
    ctx.restore();
    if (to >= 0) {
      var p = game.cellPos(to);
      var cw = view.w * 0.205, ch = view.h * 0.128;
      ctx.strokeStyle = 'rgba(140,255,200,.95)';
      ctx.lineWidth = 2.6;
      roundRect(X(p.x) - cw / 2, Y(p.y) - ch / 2, cw, ch, 11);
      ctx.stroke();
      var other = game.board[to];
      if (other) {
        var ok = other.type === u.type && other.grade === u.grade && u.grade < 5;
        ctx.fillStyle = ok ? 'rgba(140,255,200,.16)' : 'rgba(255,120,150,.14)';
        roundRect(X(p.x) - cw / 2, Y(p.y) - ch / 2, cw, ch, 11);
        ctx.fill();
      }
    }
  }

  // ---------------------------------------------------------
  var glowSprites = {};
  function glowSprite(color) {
    if (glowSprites[color]) return glowSprites[color];
    var s = 64, c = document.createElement('canvas');
    c.width = c.height = s;
    var g2 = c.getContext('2d');
    var g = g2.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, hexA(color, 0.85));
    g.addColorStop(0.45, hexA(color, 0.28));
    g.addColorStop(1, hexA(color, 0));
    g2.fillStyle = g;
    g2.fillRect(0, 0, s, s);
    glowSprites[color] = c;
    return c;
  }

  function hexA(hex, a) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a + ')';
  }
  function shade(hex, amt) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    function f(v) {
      var x = amt > 0 ? v + (255 - v) * amt : v * (1 + amt);
      return Math.max(0, Math.min(255, Math.round(x)));
    }
    return '#' + [f(r), f(g), f(b)].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join('');
  }

  // ---------------------------------------------------------
  function showOver(win) {
    ui.over.dataset.done = '1';
    running = false;
    var stats = [
      ['도달 웨이브', game.wave + (game.endless ? '' : ' / 12')],
      ['최고 성급', game.maxGrade + '성'],
      ['처치', game.kills],
      ['합성', game.merges + '회'],
      ['잭팟', game.jackpots],
      ['대융합 처리', game.fusionKills]
    ];
    $('#overKicker').textContent = win ? 'VICTORY' : 'RUN OVER';
    $('#overTitle').textContent = win ? '정원을 지켜냈다' : '정원이 잠들었다';
    var retry = win
      ? ['운명을 쥐었다 · 무한 모드에서 더 버텨봐', '완벽한 정원이다. 이제 끝없는 밤으로']
      : ['한 번만 더 성장하면 5성 정령에 도전할 수 있었다', '보스가 보였다 · 조합식을 노려봐', '운이 나빴을 뿐이다. 한 판 더'];
    $('#overSub').textContent = (win ? retry[0] : retry[Math.floor(Math.random() * retry.length)]) + ' · 웨이브 ' + game.wave;
    $('#overStats').innerHTML = stats.map(function (s) {
      return '<div><span>' + s[0] + '</span><b>' + s[1] + '</b></div>';
    }).join('');
    $('#endlessBtn').classList.toggle('hide', !win);
    ui.over.classList.remove('hide');
    if (!game.endless) {
      if (game.wave > record.best) record.best = game.wave;
      if (win) record.clears++;
      saveRecord();
      updateTitleRecord();
    }
    setTimeout(function () { ui.over.dataset.done = ''; }, 1200);
  }

  // expose for QA
  window.__garden = {
    get game() { return game; },
    start: startRun,
    summon: doSummon,
    gamble: doGamble,
    merge: doMergeAll,
    mythic: doMythic,
    fx: fx,
    state: function () {
      if (!game) return null;
      return { wave: game.wave, tree: game.tree, gold: game.gold, star: game.star, phase: game.phase, board: game.board, tut: game.tut };
    },
    addGold: function (n) { if (game) game.gold += n; },
    addStar: function (n) { if (game) game.star += n; },
    banner: banner,
    toast: toast
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
