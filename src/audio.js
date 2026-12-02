/* 운의 정원 v2.0 — procedural SFX (no files, no network) */
var Sfx = (function () {
  'use strict';
  var ctx = null, master = null, muted = false, noiseBuf = null, lastHit = 0, lastSummon = 0;

  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { ctx = new AC(); } catch (e) { return null; }
    master = ctx.createGain();
    master.gain.value = 0.42;
    master.connect(ctx.destination);
    var len = Math.floor(ctx.sampleRate * 0.8);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure() || muted) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(24, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.03);
  }

  function noise(dur, vol, freq, q, type, delay, slideTo) {
    if (!ensure() || muted) return;
    var t = ctx.currentTime + (delay || 0);
    var src = ctx.createBufferSource(); src.buffer = noiseBuf;
    var f = ctx.createBiquadFilter(); f.type = type || 'bandpass';
    f.frequency.setValueAtTime(freq, t); f.Q.value = q || 1.2;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(80, slideTo), t + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t); src.stop(t + dur + 0.02);
  }

  var api = {
    init: function () { ensure(); },
    mute: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    tap: function () { tone(520, 0.06, 'sine', 0.10, 720); },
    summon: function (grade) {
      var now = performance.now();
      if (now - lastSummon < 60) return;
      lastSummon = now;
      var base = 380 + (grade || 1) * 60;
      tone(base, 0.16, 'triangle', 0.16, base * 1.7);
      noise(0.12, 0.07, 1800, 1.4, 'highpass');
    },
    merge: function (grade) {
      var g = grade || 2;
      tone(300 + g * 40, 0.1, 'square', 0.10, 600 + g * 90);
      tone(600 + g * 90, 0.22, 'triangle', 0.14, 1200 + g * 120, 0.03);
      noise(0.3, 0.13, 900, 0.9, 'lowpass', 0, 160);
      if (g >= 4) {
        tone(140, 0.5, 'sine', 0.2, 70, 0.02);
        tone(880, 0.4, 'triangle', 0.12, 1760, 0.06);
      }
    },
    hit: function (crit) {
      var now = performance.now();
      if (now - lastHit < 42) return;
      lastHit = now;
      if (crit) { tone(1100, 0.09, 'square', 0.09, 500); noise(0.1, 0.08, 2600, 2); }
      else noise(0.05, 0.05, 1400, 1.6, 'bandpass');
    },
    kill: function () { noise(0.16, 0.09, 700, 0.8, 'lowpass', 0, 200); tone(180, 0.12, 'sine', 0.06, 90); },
    heal: function () { tone(660, 0.18, 'sine', 0.09, 990); },
    shield: function () { tone(420, 0.16, 'sine', 0.08, 520); },
    bolt: function () { noise(0.12, 0.09, 3200, 3, 'bandpass'); tone(1500, 0.08, 'sawtooth', 0.05, 700); },
    boom: function () { noise(0.34, 0.16, 420, 0.7, 'lowpass', 0, 90); tone(130, 0.3, 'sine', 0.14, 60); },
    gamble: function () {
      tone(280, 0.08, 'square', 0.09, 420);
      tone(420, 0.08, 'square', 0.09, 560, 0.09);
      tone(560, 0.1, 'square', 0.09, 720, 0.18);
    },
    jackpot: function () {
      [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.42, 'triangle', 0.16, f * 1.01, i * 0.075); });
      noise(0.7, 0.14, 1200, 0.8, 'lowpass', 0, 300);
    },
    mythic: function () {
      tone(90, 1.0, 'sine', 0.22, 44);
      [392, 523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.7, 'triangle', 0.13, f, i * 0.08); });
      noise(1.0, 0.15, 800, 0.6, 'lowpass', 0, 180);
    },
    wave: function () { tone(392, 0.12, 'triangle', 0.1, 523); tone(523, 0.16, 'triangle', 0.1, 659, 0.1); },
    boss: function () { tone(70, 1.1, 'sawtooth', 0.16, 46); tone(140, 0.9, 'sine', 0.1, 80, 0.05); noise(0.9, 0.1, 300, 0.5, 'lowpass'); },
    dead: function () { [330, 262, 196, 130].forEach(function (f, i) { tone(f, 0.5, 'sine', 0.16, f * 0.7, i * 0.16); }); },
    win: function () { [523, 659, 784, 1046, 1318, 1568].forEach(function (f, i) { tone(f, 0.5, 'triangle', 0.15, f, i * 0.11); }); },
    roulette: function () { for (var i = 0; i < 6; i++) tone(700 + i * 60, 0.05, 'square', 0.05, 900 + i * 60, i * 0.09); },
    err: function () { tone(180, 0.12, 'square', 0.1, 120); }
  };
  return api;
})();
