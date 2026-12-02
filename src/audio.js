/* Procedural WebAudio SFX — no files. */
var Sfx = (function () {
  var ctx = null, master = null, muted = false, lastHit = 0, noiseBuf = null;
  function ensure() {
    if (ctx) return ctx;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    var len = ctx.sampleRate * 1.2;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  function now() { return ctx.currentTime; }
  function gain(v, dest) {
    var g = ctx.createGain();
    g.gain.value = v;
    g.connect(dest || master);
    return g;
  }
  function tone(freq, dur, type, vol, slideTo, delay) {
    if (!ensure() || muted) return;
    var t = now() + (delay || 0);
    var o = ctx.createOscillator();
    var g = gain(0);
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + Math.min(0.02, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq, q, type, delay, slideTo) {
    if (!ensure() || muted) return;
    var t = now() + (delay || 0);
    var s = ctx.createBufferSource();
    s.buffer = noiseBuf;
    var f = ctx.createBiquadFilter();
    f.type = type || 'bandpass';
    f.frequency.setValueAtTime(freq || 1200, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(Math.max(60, slideTo), t + dur);
    f.Q.value = q || 1;
    var g = gain(0);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(g); s.start(t); s.stop(t + dur + 0.02);
  }
  var API = {
    unlock: function () {
      ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    setMuted: function (m) { muted = !!m; },
    isMuted: function () { return muted; },
    tap: function () { tone(520, 0.05, 'triangle', 0.10, 700); },
    summon: function (r) {
      if (r >= 4) { API.variant(); return; }
      if (r === 3) { API.legendary(); return; }
      noise(0.16, 0.08, 900, 1.4, 'bandpass', 0, 2400);
      tone(300 + r * 120, 0.12, 'sine', 0.10, 600 + r * 180);
      if (r === 2) { tone(880, 0.22, 'triangle', 0.08, 1100, 0.05); tone(1320, 0.3, 'sine', 0.05, 1500, 0.1); }
      if (r === 1) { tone(760, 0.16, 'triangle', 0.06, 900, 0.04); }
    },
    legendary: function () {
      noise(0.5, 0.12, 400, 0.7, 'lowpass', 0, 4000);
      var notes = [523, 659, 784, 1046, 1318];
      for (var i = 0; i < notes.length; i++) tone(notes[i], 0.5, 'triangle', 0.10, null, i * 0.06);
      tone(130, 0.6, 'sine', 0.16, 70);
      noise(0.5, 0.06, 6000, 1, 'highpass', 0.1);
    },
    variant: function () {
      noise(0.7, 0.14, 200, 0.8, 'lowpass', 0, 3000);
      tone(110, 0.9, 'sawtooth', 0.12, 55);
      tone(392, 0.8, 'square', 0.05, 196, 0.02);
      tone(588, 0.9, 'triangle', 0.08, 294, 0.1);
      tone(1046, 1.0, 'sine', 0.07, 1568, 0.2);
      noise(0.6, 0.05, 7000, 1, 'highpass', 0.25);
    },
    merge: function (star) {
      var base = 440 + star * 70;
      tone(base, 0.14, 'triangle', 0.09, base * 1.5);
      tone(base * 2, 0.22, 'sine', 0.05, base * 2.4, 0.03);
      noise(0.1, 0.05, 3000, 2, 'bandpass', 0);
    },
    awaken: function () {
      noise(0.5, 0.12, 500, 0.7, 'lowpass', 0, 3000);
      var n = [523, 784, 1046, 1568];
      for (var i = 0; i < n.length; i++) tone(n[i], 0.55, 'triangle', 0.09, null, i * 0.05);
      tone(98, 0.6, 'sine', 0.15, 60);
    },
    hit: function (crit) {
      if (!ensure() || muted) return;
      var t = now();
      if (t - lastHit < 0.035) return;
      lastHit = t;
      tone(crit ? 900 : 520, 0.045, 'square', crit ? 0.045 : 0.022, crit ? 300 : 260);
    },
    boom: function (big) {
      noise(big ? 0.35 : 0.18, big ? 0.12 : 0.06, 300, 0.7, 'lowpass', 0, 60);
      tone(big ? 90 : 140, 0.25, 'sine', big ? 0.14 : 0.07, 40);
    },
    core: function () {
      noise(0.25, 0.12, 160, 0.8, 'lowpass', 0, 50);
      tone(70, 0.3, 'sawtooth', 0.10, 45);
    },
    heal: function () { tone(660, 0.2, 'sine', 0.06, 990); tone(990, 0.25, 'sine', 0.04, 1320, 0.06); },
    boss: function () {
      tone(55, 1.0, 'sawtooth', 0.14, 38);
      noise(0.8, 0.10, 200, 0.6, 'lowpass', 0, 60);
    },
    wave: function () { tone(392, 0.18, 'triangle', 0.06, 523); tone(523, 0.2, 'sine', 0.05, 659, 0.08); },
    frenzy: function () {
      noise(0.6, 0.10, 300, 0.8, 'bandpass', 0, 4000);
      var n = [392, 523, 659, 784, 1046];
      for (var i = 0; i < n.length; i++) tone(n[i], 0.7, 'sawtooth', 0.05, null, i * 0.05);
      tone(98, 0.8, 'sine', 0.14, 60);
    },
    relic: function () { tone(523, 0.25, 'triangle', 0.07); tone(784, 0.4, 'sine', 0.05, 1046, 0.08); },
    win: function () {
      var n = [523, 523, 659, 784, 1046, 1318];
      for (var i = 0; i < n.length; i++) tone(n[i], 0.6, 'triangle', 0.09, null, i * 0.16);
    },
    dead: function () {
      tone(330, 0.6, 'triangle', 0.09, 220);
      tone(220, 0.9, 'sine', 0.08, 110, 0.15);
      noise(0.7, 0.06, 800, 1, 'lowpass', 0.1, 100);
    },
    error: function () { tone(180, 0.1, 'square', 0.05, 140); },
    legend: function () { API.legendary(); }
  };
  return API;
})();
