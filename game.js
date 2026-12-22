// ARCFALL — run-and-gun d'exploration, original, rendu 100 % procédural.
'use strict';
(() => {
const W = 400, H = 225, T = 16;
const GRAV = 1400;

// ---------------------------------------------------------------- canvases
const cvs = document.getElementById('game');
const out = cvs.getContext('2d');
const buf = document.createElement('canvas'); buf.width = W; buf.height = H;
const g = buf.getContext('2d');
const glow = document.createElement('canvas'); glow.width = W / 2; glow.height = Math.ceil(H / 2);
const gg = glow.getContext('2d');
let S = 1, OX = 0, OY = 0, DPR = 1, vignette = null;

function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  cvs.width = Math.floor(innerWidth * DPR);
  cvs.height = Math.floor(innerHeight * DPR);
  S = Math.min(cvs.width / W, cvs.height / H);
  if (S >= 2 && !(window.ArcfallNative || matchMedia('(pointer: coarse)').matches)) S = Math.floor(S); // échelle entière au bureau, plein écran sur mobile
  OX = Math.floor((cvs.width - W * S) / 2);
  OY = Math.floor((cvs.height - H * S) / 2);
  vignette = document.createElement('canvas');
  vignette.width = cvs.width; vignette.height = cvs.height;
  const v = vignette.getContext('2d');
  const r = Math.max(cvs.width, cvs.height);
  const grd = v.createRadialGradient(cvs.width / 2, cvs.height / 2, r * 0.3, cvs.width / 2, cvs.height / 2, r * 0.75);
  grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(1, 'rgba(0,0,0,0.55)');
  v.fillStyle = grd; v.fillRect(0, 0, cvs.width, cvs.height);
}
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- utils
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const R = (a, b) => a + Math.random() * (b - a);
const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
const overlap = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
const ptIn = (px, py, b, m = 0) => px > b.x - m && px < b.x + b.w + m && py > b.y - m && py < b.y + b.h + m;
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// ---------------------------------------------------------------- audio
const AU = (() => {
  let ac = null, master, musicGain, sfxGain, noiseBuf, muted = false;
  let arcOsc = null, arcGain = null;
  function unlock() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    ac = new C();
    master = ac.createGain(); master.gain.value = 0.8; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 12; lim.attack.value = 0.003; master.connect(lim); lim.connect(ac.destination); // limiteur
    musicGain = ac.createGain(); musicGain.gain.value = 1.15 * vm * vm; musicGain.connect(master);
    sfxGain = ac.createGain(); sfxGain.gain.value = 0.85 * vs * vs; sfxGain.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    arcOsc = ac.createOscillator(); arcOsc.type = 'sawtooth'; arcOsc.frequency.value = 70;
    const lfo = ac.createOscillator(); lfo.frequency.value = 23; const lg = ac.createGain(); lg.gain.value = 40;
    lfo.connect(lg); lg.connect(arcOsc.frequency); lfo.start();
    const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8;
    arcGain = ac.createGain(); arcGain.gain.value = 0;
    arcOsc.connect(f); f.connect(arcGain); arcGain.connect(sfxGain); arcOsc.start();
    Music.start();
  }
  function tone(type, f0, f1, dur, vol, when = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + when;
    const o = ac.createOscillator(), gn = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    o.connect(gn); gn.connect(sfxGain); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, f0, f1, when = 0) {
    if (!ac || muted) return;
    const t = ac.currentTime + when;
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const f = ac.createBiquadFilter(); f.type = 'lowpass';
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t + dur);
    const gn = ac.createGain(); gn.gain.setValueAtTime(vol, t); gn.gain.exponentialRampToValueAtTime(0.0008, t + dur);
    s.connect(f); f.connect(gn); gn.connect(sfxGain); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  const sfx = {
    spread() { tone('square', 900, 420, 0.06, 0.05); },
    laser() { tone('sawtooth', 1500, 500, 0.08, 0.05); },
    bounce() { tone('triangle', 500, 900, 0.08, 0.09); },
    jump() { tone('square', 260, 520, 0.09, 0.05); },
    hit() { noise(0.05, 0.12, 3000, 800); },
    tink() { tone('square', 1800, 1700, 0.03, 0.03); },
    boom(big) { noise(big ? 0.9 : 0.4, big ? 0.6 : 0.35, 2400, 60); tone('sine', big ? 120 : 160, 30, big ? 0.6 : 0.3, 0.5); },
    pickup() { [0, 4, 7, 12].forEach((n, i) => tone('square', 660 * 2 ** (n / 12), 660 * 2 ** (n / 12), 0.07, 0.05, i * 0.05)); },
    power() { [0, 7, 12, 16, 19, 24].forEach((n, i) => tone('sawtooth', 330 * 2 ** (n / 12), 330 * 2 ** (n / 12), 0.1, 0.05, i * 0.06)); },
    shard() { tone('sine', 1760, 2640, 0.08, 0.07); },
    hurt() { tone('sawtooth', 240, 70, 0.3, 0.12); noise(0.15, 0.15, 1500, 200); },
    nova() { noise(1.2, 0.5, 8000, 100); tone('sine', 80, 30, 1.0, 0.6); },
    roll() { tone('triangle', 200, 600, 0.12, 0.08); },
    shot() { tone('square', 500, 300, 0.07, 0.03); },
    check() { [0, 5, 9, 12].forEach((n, i) => tone('triangle', 523 * 2 ** (n / 12), 523 * 2 ** (n / 12), 0.12, 0.08, i * 0.07)); },
    warn() { tone('square', 220, 220, 0.12, 0.06); tone('square', 220, 220, 0.12, 0.06, 0.2); },
    slam() { noise(0.6, 0.5, 900, 50); tone('sine', 90, 25, 0.5, 0.6); },
  };
  function arc(on) { if (arcGain) arcGain.gain.setTargetAtTime(on && !muted ? 0.13 : 0, ac.currentTime, 0.03); }
  function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : 0.8; return muted; }
  let vm = 0.7, vs = 0.8;
  function setVol(a, b) { vm = a; vs = b; if (musicGain) { musicGain.gain.value = 1.15 * vm * vm; sfxGain.gain.value = 0.85 * vs * vs; } }
  return { unlock, sfx, arc, toggleMute, setVol, get ac() { return ac; }, get musicGain() { return musicGain; }, get muted() { return muted; } };
})();

// ---------------------------------------------------------------- music (compositions originales)
// Chaque morceau est fait de sections de 8 mesures (accords + mélodie écrite note:durée en doubles croches)
// jouées dans l'ordre indiqué, avec nappe, arpège, basse, batterie à relances et écho.
const Music = (() => {
  const mf = n => 440 * 2 ** ((n - 69) / 12);
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const parseNote = s => { let n = NOTE[s[0]], i = 1; if (s[1] === '#') { n++; i++; } else if (s[1] === 'b') { n--; i++; } return n + 12 * (+s.slice(i) + 1); };
  const line = s => { const out = []; for (const tk of s.trim().split(/\s+/)) { if (tk === '|') continue; const [n, l] = tk.split(':'); const len = +(l || 1); out.push(n === '.' ? null : { n: parseNote(n), len }); for (let i = 1; i < len; i++) out.push(null); } return out; };
  const chord = s => { const m = /^([A-G][#b]?)(m?)$/.exec(s); const r = parseNote(m[1] + '2'); return [r, r + (m[2] ? 3 : 4), r + 7]; };
  const sec = (chords, lead, o = {}) => Object.assign({ chords: chords.split(' ').map(chord), lead: line(lead), drums: 'K.h.S.h.K.hKS.hh', bass: 'r.R.r.fRr.R.fRfr', arp: 1, pad: 1, lv: 1 }, o);
  const STAGE = {
    I: sec('Am Am F G Am Am F E', 'A4:16 | .:16 | C5:16 | B4:16 | A4:8 E5:8 | .:16 | F5:8 C5:8 | B4:8 G#4:8', { drums: 'K...h...K...h.h.', bass: 'r...r...r...f.f.', lv: 0.7 }),
    A: sec('Am F C G Am F G E', `A4:3 C5:3 E5:4 D5:2 C5:2 B4:2 | C5:6 A4:2 F4:4 A4:2 C5:2 | E5:3 D5:3 C5:4 G4:2 C5:2 E5:2 | D5:6 B4:2 G4:4 .:4 |
      A4:3 C5:3 E5:4 A5:2 G5:2 E5:2 | F5:6 E5:2 C5:4 A4:2 C5:2 | D5:3 E5:3 D5:2 B4:4 D5:2 G5:2 | E5:8 G#5:4 B5:4`),
    B: sec('F G Am Am F G C E', `A5:6 G5:2 F5:4 C5:4 | B5:6 A5:2 G5:4 D5:4 | C6:4 B5:2 A5:2 E5:4 A5:4 | A5:8 .:2 E5:2 G5:2 A5:2 |
      C6:6 A5:2 F5:4 A5:4 | D6:6 B5:2 G5:4 B5:4 | E6:4 D6:2 C6:2 G5:4 C6:4 | B5:8 G#5:4 E5:4`, { drums: 'K.hhS.hKK.hKS.hh' }),
    C: sec('Dm Am Bb F Dm Am E E', `D5:8 F5:8 | E5:12 C5:4 | D5:8 F5:4 Bb5:4 | A5:12 .:4 | F5:8 A5:8 | E5:8 C5:4 A4:4 | B4:8 E5:8 | G#5:16`, { drums: 'K.......S.....h.', bass: 'r.....r.r...f...', pad: 1.7, lv: 0.85 }),
    D: sec('Am G F E Am G F E', `A5:1 E5:1 C5:1 E5:1 A5:2 B5:2 C6:2 B5:2 A5:2 G5:2 | G5:1 D5:1 B4:1 D5:1 G5:2 A5:2 B5:2 A5:2 G5:2 D5:2 |
      F5:1 C5:1 A4:1 C5:1 F5:2 G5:2 A5:2 G5:2 F5:2 C5:2 | E5:2 G#5:2 B5:2 E6:2 D6:2 B5:2 G#5:2 E5:2 | C6:3 A5:3 E5:2 C6:3 A5:3 E5:2 | B5:3 G5:3 D5:2 B5:3 G5:3 D5:2 |
      A5:3 F5:3 C5:2 A5:2 C6:2 F6:4 | E6:6 D6:2 B5:4 G#5:4`, { drums: 'K.hKS.hhK.hKS.hS' }),
  };
  const BOSS = {
    A: sec('Dm Dm Bb A Dm Dm Gm A', `D5:2 .:1 D5:1 F5:2 D5:2 A5:4 G#5:4 | A5:6 F5:2 D5:4 .:4 | Bb5:3 A5:3 F5:2 D5:4 F5:4 | E5:4 G5:4 C#5:8 |
      D5:2 .:1 D5:1 F5:2 A5:2 D6:4 C#6:4 | D6:6 A5:2 F5:4 D5:4 | G5:3 Bb5:3 D6:2 Bb5:4 G5:4 | A5:8 C#6:4 E6:4`, { drums: 'KhSKKhShKhSKKSSh', bass: 'rrRrrRrfrrRrfRfr' }),
    B: sec('Bb C Dm Dm Gm Bb A A', `D6:4 C6:2 Bb5:2 F5:4 Bb5:4 | E6:4 D6:2 C6:2 G5:4 C6:4 | F6:8 E6:4 D6:4 | A5:12 .:4 | G5:2 Bb5:2 D6:2 G6:2 F6:4 D6:4 |
      D6:4 Bb5:4 F5:8 | E6:3 C#6:3 A5:2 E6:3 C#6:3 A5:2 | C#6:16`, { drums: 'K.hKS.hKK.hKS.hS', bass: 'r.R.r.fRr.R.fRfr' }),
    C: sec('Dm Dm Eb Eb Dm Dm A A', `D4:1 D4:1 F4:1 D4:1 G#4:2 G4:2 F4:2 D4:2 C4:2 D4:2 | D4:1 D4:1 F4:1 D4:1 A4:2 G#4:2 F4:2 D4:2 F4:2 G4:2 |
      Eb4:1 Eb4:1 G4:1 Eb4:1 Bb4:2 A4:2 G4:2 Eb4:2 D4:2 Eb4:2 | G4:4 Bb4:4 Eb5:4 D5:4 | D4:1 D4:1 F4:1 D4:1 G#4:2 G4:2 F4:2 D4:2 C4:2 D4:2 | A4:4 G#4:4 F4:4 D4:4 |
      C#5:4 E5:4 G5:4 A5:4 | A5:4 Bb5:4 C#6:8`, { drums: 'K.KhS.KhK.KhS.SS', bass: 'rrrrRrrrrrrrfrRr', arp: 0.5 }),
  };
  const song = (secs, order, bpm, o = {}) => Object.assign({ secs, order, bpm, tr: 0, wave: 'sawtooth', arpW: 'triangle', cut: 2600 }, o);
  const SONGS = {
    title: song({ A: sec('Am Am F G Am C F E', 'E5:8 C5:4 D5:4 | E5:12 A4:4 | F5:8 E5:4 C5:4 | D5:16 | C5:8 B4:4 A4:4 | E5:8 G5:8 | A5:12 G5:4 | E5:16', { drums: '', bass: 'r.......f.......', pad: 1.8, lv: 0.8 }), C: Object.assign({}, STAGE.C, { drums: 'K.......h.......' }) }, 'AC', 88, { wave: 'triangle', cut: 3000 }),
    stage: song(STAGE, 'IABACDBAC', 128),
    stage2: song(STAGE, 'CABCAD', 112, { tr: -5, wave: 'triangle', arpW: 'sine', cut: 4000 }),
    stage3: song(STAGE, 'DABADC', 140, { tr: 2, wave: 'sawtooth', arpW: 'square', cut: 2000 }),
    stage4: song(STAGE, 'IDBACBA', 134, { tr: -2, wave: 'square', arpW: 'sawtooth', cut: 2200 }),
    boss: song(BOSS, 'CABACB', 150),
    boss2: song(BOSS, 'ABCAB', 144, { tr: -3, wave: 'square' }),
    boss3: song(BOSS, 'CACBA', 156, { tr: 1 }),
    boss4: song(BOSS, 'BACBAC', 162, { tr: 3, wave: 'square', cut: 3400 }),
    win: song({ A: sec('C F G C', 'C5:2 E5:2 G5:2 C6:4 B5:2 G5:4 | F5:2 A5:2 C6:2 A5:4 .:2 F5:4 | G5:2 B5:2 D6:2 B5:4 .:2 D5:4 | C6:12 .:4', { drums: 'K...S...K.K.S...', bass: 'r...f...R...f...' }) }, 'A', 110),
  };
  let cur = null, name0 = null, step = 0, nextT = 0, timer = null, echo = null, hatBuf = null;
  function play(name) { if (name0 === name && cur) return; name0 = name; cur = SONGS[name] || null; step = 0; if (AU.ac) nextT = AU.ac.currentTime + 0.08; }
  function setup() {
    const ac = AU.ac; if (echo) return;
    echo = ac.createGain(); const d = ac.createDelay(1), fb = ac.createGain(), f = ac.createBiquadFilter();
    d.delayTime.value = 0.35; fb.gain.value = 0.36; f.type = 'lowpass'; f.frequency.value = 2400; echo.delay = d;
    echo.connect(d); d.connect(f); f.connect(fb); fb.connect(d); f.connect(AU.musicGain);
    hatBuf = ac.createBuffer(1, 8192, ac.sampleRate); const b = hatBuf.getChannelData(0); for (let i = 0; i < b.length; i++) b[i] = Math.random() * 2 - 1;
  }
  function voice(type, freq, t, dur, vol, o = {}) {
    const ac = AU.ac, gn = ac.createGain(), n = o.uni || 1; let dest = gn;
    if (o.cut) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = o.q || 1; f.frequency.setValueAtTime(o.cut, t); f.frequency.exponentialRampToValueAtTime(Math.max(120, o.cut * (o.fall || 0.4)), t + dur); f.connect(gn); dest = f; }
    const at = o.at || 0.008;
    gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(vol, t + at); gn.gain.setValueAtTime(vol, t + Math.max(at, dur * 0.6)); gn.gain.linearRampToValueAtTime(0.0001, t + dur);
    for (let i = 0; i < n; i++) {
      const os = ac.createOscillator(); os.type = type; os.frequency.value = freq; os.detune.value = n > 1 ? (i - (n - 1) / 2) * 14 : 0;
      if (o.vib && dur > 0.3) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(12, t + dur * 0.7); l.connect(lg); lg.connect(os.detune); l.start(t); l.stop(t + dur + 0.02); }
      os.connect(dest); os.start(t); os.stop(t + dur + 0.03);
    }
    let end = gn; if (o.pan && ac.createStereoPanner) { end = ac.createStereoPanner(); end.pan.value = o.pan; gn.connect(end); }
    end.connect(AU.musicGain); if (o.echo) { const s = ac.createGain(); s.gain.value = o.echo; end.connect(s); s.connect(echo); }
  }
  function drum(ch, t, v = 1) {
    const ac = AU.ac;
    if (ch === 'K' || ch === 'T') { const hi = ch === 'T' ? 220 : 150, lo = ch === 'T' ? 90 : 40; const o = ac.createOscillator(), gn = ac.createGain(); o.frequency.setValueAtTime(hi, t); o.frequency.exponentialRampToValueAtTime(lo, t + 0.12); gn.gain.setValueAtTime(0.8 * v, t); gn.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(gn); gn.connect(AU.musicGain); o.start(t); o.stop(t + 0.22); return; }
    const s = ac.createBufferSource(); s.buffer = hatBuf;
    const f = ac.createBiquadFilter(), cr = ch === 'C'; f.type = ch === 'S' ? 'bandpass' : 'highpass'; f.frequency.value = ch === 'S' ? 1800 : cr ? 4500 : 7500;
    const gn = ac.createGain(), dur = ch === 'S' ? 0.15 : cr ? 0.17 : 0.04;
    gn.gain.setValueAtTime((ch === 'S' ? 0.5 : cr ? 0.35 : 0.16) * v, t); gn.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(gn); gn.connect(AU.musicGain); s.start(t); s.stop(t + dur + 0.02);
  }
  function tick() {
    const ac = AU.ac; if (!ac || !cur || ac.state !== 'running') return;
    if (nextT < ac.currentTime - 0.5) nextT = ac.currentTime + 0.05;
    const sd = 60 / cur.bpm / 4; echo.delay.delayTime.value = Math.min(0.9, sd * 3);
    while (nextT < ac.currentTime + 0.14) {
      const names = cur.order; let k = 0, st = step;
      while (st >= cur.secs[names[k]].chords.length * 16) { st -= cur.secs[names[k]].chords.length * 16; k++; if (k >= names.length) { k = 0; st = step = 0; } }
      const s = cur.secs[names[k]], bar = st >> 4, s16 = st & 15, ch = s.chords[bar], tr = cur.tr, last = bar === s.chords.length - 1;
      const bs = s.bass[s16]; if (bs && bs !== '.') voice('sawtooth', mf(tr + ch[0] + (bs === 'R' ? 12 : bs === 'f' ? 7 : 0)), nextT, sd * 1.1, 0.24, { cut: 1300, q: 5, fall: 0.25 });
      const L = s.lead[st]; if (L) voice(cur.wave, mf(L.n + tr), nextT, sd * L.len * 0.96, 0.062 * s.lv, { uni: 2, cut: cur.cut, fall: 0.6, vib: 1, echo: 0.45, at: 0.012 });
      if (s16 === 0) ch.forEach((n, i) => voice('sawtooth', mf(tr + n + 24 - (i === 2 ? 12 : 0)), nextT, sd * 16.5, 0.017 * s.pad, { uni: 2, cut: 900, fall: 1.5, at: 0.18, pan: (i - 1) * 0.6 }));
      if (s.arp) { const ar = [0, 1, 2, 1, 0, 2, 1, 2][s16 & 7]; voice(cur.arpW, mf(tr + ch[ar] + 36), nextT, sd * 0.8, (cur.arpW === 'triangle' || cur.arpW === 'sine' ? 0.04 : 0.013) * s.arp, { pan: s16 & 1 ? 0.5 : -0.5, echo: 0.25 }); }
      if (s.drums) {
        if (last && s16 >= 8) drum('SSTSTSTT'[s16 - 8], nextT, 0.6 + (s16 - 8) * 0.05); // relance avant la section suivante
        else { const d = s.drums[s16]; if (d && d !== '.') drum(d, nextT); }
        if (st === 0) drum('C', nextT);
      }
      nextT += sd; step++;
    }
  }
  function start() { setup(); if (!timer) timer = setInterval(tick, 25); nextT = AU.ac.currentTime + 0.1; }
  return { play, start, SONGS };
})();

// ---------------------------------------------------------------- input
const keys = {}, keyHit = {}; // keyHit : un appui très bref compte quand même pour une image
addEventListener('keydown', e => {
  keys[e.code] = true; if (!e.repeat) keyHit[e.code] = true; AU.unlock();
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.code === 'KeyM') AU.toggleMute();
  if (e.code === 'KeyF') toggleFullscreen();
  if (state !== 'play' && ['Escape', 'Backspace', 'Enter'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (state === 'play') state = 'pause'; });
function toggleFullscreen() { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }

const mouse = { x: 0, y: 0, active: false, l: false, r: false, t: 0 };
cvs.addEventListener('mousemove', e => { mouse.x = (e.clientX * DPR - OX) / S; mouse.y = (e.clientY * DPR - OY) / S; mouse.active = true; mouse.t = 4; mouse.moved = true; });
cvs.addEventListener('mousedown', e => {
  AU.unlock(); if (e.button === 0) mouse.l = true; if (e.button === 2) mouse.r = true; mouse.active = true; mouse.t = 4;
  mouse.x = (e.clientX * DPR - OX) / S; mouse.y = (e.clientY * DPR - OY) / S;
  if (e.button === 0) mouse.click = { x: mouse.x, y: mouse.y };
});
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
cvs.addEventListener('contextmenu', e => e.preventDefault());

// tactile
const NATIVE = window.ArcfallNative || null; // pont fourni par l'application Android
const native = { btn: {}, aimX: 0, aimY: 0 };
window.__nativeKey = (b, down) => { native.btn[b] = down; AU.unlock(); };
window.__nativeAim = (x, y) => { native.aimX = x; native.aimY = y; };
window.__nativePause = () => { if (state === 'play') { state = 'pause'; AU.arc(false); } };
// bouton Retour d'Android : pause, reprise, retour au menu, et quitte depuis l'écran titre
window.__nativeBack = () => {
  if (state === 'play') { state = 'pause'; AU.arc(false); }
  else if (state === 'pause') resume();
  else if (state === 'btns') state = 'opt';
  else if (isSub()) closeHelp();
  else if (state === 'title') quitGame();
  else goTitle();
};
function vibrate(ms) { try { if (NATIVE) NATIVE.vibrate(ms); else if (touch.on && navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* pas de vibreur */ } }
const touch = { on: !!NATIVE || matchMedia('(pointer: coarse)').matches, stick: null, btn: {}, tap: false, latch: {}, click: null };
const TBTN = [
  { id: 'jump', label: 'SAUT', rx: 0.90, ry: 0.80, r: 0.075 },
  { id: 'fire', label: 'TIR', rx: 0.76, ry: 0.86, r: 0.065 },
  { id: 'arc', label: 'ARC', rx: 0.74, ry: 0.64, r: 0.055 },
  { id: 'roll', label: 'GYRO', rx: 0.90, ry: 0.56, r: 0.05 },
  { id: 'nova', label: 'NOVA', rx: 0.62, ry: 0.86, r: 0.045 },
  { id: 'swap', label: 'ARME', rx: 0.62, ry: 0.66, r: 0.04 },
  { id: 'pause', label: 'II', rx: 0.95, ry: 0.08, r: 0.035 },
];
function btnAt(px, py) {
  let hit = null, bd = 1.35; // le bouton le plus proche l'emporte
  for (const b of TBTN) { const q = btnPos(b), d = Math.hypot(px - q.x, py - q.y) / btnR(b); if (d < bd) { bd = d; hit = b.id; } }
  return hit;
}
function handleTouches(e) {
  e.preventDefault(); AU.unlock(); touch.on = true;
  if (e.type === 'touchstart') {
    touch.tap = true;
    const t = e.changedTouches[0];
    if (t) touch.click = { x: (t.clientX * DPR - OX) / S, y: (t.clientY * DPR - OY) / S };
  }
  if (state === 'btns') { editTouch(e); if (dragB) touch.click = null; return; }
  const btn = {}; let stillStick = false;
  for (const t of e.touches) {
    const px = t.clientX * DPR, py = t.clientY * DPR;
    if (state !== 'play') continue; // dans les menus, on touche directement les options
    if (touch.stick && t.identifier === touch.stick.id) { touch.stick.x = px; touch.stick.y = py; stillStick = true; continue; }
    const b = btnAt(px, py);
    if (b) { btn[b] = true; if (e.type === 'touchstart' && !touch.btn[b]) touch.latch[b] = true; }
    else if (px < cvs.width * 0.5 && !touch.stick) { touch.stick = { id: t.identifier, ox: px, oy: py, x: px, y: py }; stillStick = true; }
  }
  if (!stillStick) touch.stick = null;
  touch.btn = btn;
}
cvs.addEventListener('touchstart', handleTouches, { passive: false });
cvs.addEventListener('touchmove', handleTouches, { passive: false });
cvs.addEventListener('touchend', handleTouches, { passive: false });
cvs.addEventListener('touchcancel', handleTouches, { passive: false });

const inp = { x: 0, up: false, down: false, jump: false, fire: false, arc: false, roll: false, nova: false, pause: false, swap: false, aimX: 1, aimY: 0, free: false };
const prev = {};
const pressed = {};
function readInput() {
  const k = c => !!keys[c] || !!keyHit[c];
  let x = (k('ArrowRight') || k('KeyD') ? 1 : 0) - (k('ArrowLeft') || k('KeyA') ? 1 : 0);
  let up = k('ArrowUp') || k('KeyW'), down = k('ArrowDown') || k('KeyS');
  let jump = k('Space') || k('KeyZ'), fire = k('KeyX') || k('KeyJ') || mouse.l, arc = k('KeyC') || k('KeyK') || mouse.r;
  let roll = k('ShiftLeft') || k('ShiftRight') || k('KeyL'), nova = k('KeyV') || k('KeyN');
  let pause = k('Enter') || k('Escape') || k('KeyP'), swap = k('KeyQ') || k('Tab');
  let enter = k('Enter'), esc = k('Escape') || k('Backspace');
  let sx = 0, sy = 0;
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const bt = i => p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.4);
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (Math.abs(ax) > 0.35) x = Math.sign(ax);
    if (ay < -0.5) up = true; if (ay > 0.5) down = true;
    if (bt(14)) x = -1; if (bt(15)) x = 1; if (bt(12)) up = true; if (bt(13)) down = true;
    if (bt(0)) jump = true; if (bt(2) || bt(7)) fire = true; if (bt(1)) roll = true; if (bt(3)) nova = true;
    if (bt(4) || bt(6)) arc = true; if (bt(5)) swap = true; if (bt(9)) pause = enter = true;
    const rx = p.axes[2] || 0, ry = p.axes[3] || 0;
    if (rx * rx + ry * ry > 0.25) { sx = rx; sy = ry; fire = fire || !arc; }
    if (p.buttons.some(b => b.pressed)) AU.unlock();
  }
  if (touch.on) {
    const st = touch.stick;
    if (st) {
      const m = Math.min(cvs.width, cvs.height) * 0.06;
      const dx = (st.x - st.ox) / m, dy = (st.y - st.oy) / m;
      if (dx > 0.5) x = 1; if (dx < -0.5) x = -1; if (dy < -0.6) up = true; if (dy > 0.6) down = true;
    }
    const b = Object.assign({}, touch.latch, touch.btn); touch.latch = {};
    if (b.jump) jump = true; if (b.fire) fire = true; if (b.arc) arc = true; if (b.roll) roll = true; if (b.nova) nova = true; if (b.pause) pause = true; if (b.swap) swap = true;
    touch.tap = false;
  }
  const nb = native.btn;
  if (nb.left) x = -1; if (nb.right) x = 1; if (nb.up) up = true; if (nb.down) down = true;
  if (nb.jump) jump = true; if (nb.fire) fire = true; if (nb.arc) arc = true; if (nb.roll) roll = true;
  if (nb.nova) nova = true; if (nb.swap) swap = true; if (nb.start) pause = enter = true;
  if (native.aimX * native.aimX + native.aimY * native.aimY > 0.25) { sx = native.aimX; sy = native.aimY; fire = fire || !arc; }
  for (const c in keyHit) delete keyHit[c];
  Object.assign(inp, { x, up, down, jump, fire, arc, roll, nova, pause, swap, enter, esc, left: x < 0, right: x > 0 });
  for (const n of ['jump', 'roll', 'nova', 'pause', 'swap', 'fire', 'up', 'down', 'left', 'right', 'enter', 'esc']) { pressed[n] = inp[n] && !prev[n]; prev[n] = inp[n]; }
  // visée
  inp.free = false;
  if (sx || sy) { const l = Math.hypot(sx, sy); inp.aimX = sx / l; inp.aimY = sy / l; inp.free = true; }
  else if (mouse.active && mouse.t > 0 && !touch.on && P) {
    const cx = P.x + P.w / 2 - cam.x, cy = P.y + 8 - cam.y;
    const dx = mouse.x - cx, dy = mouse.y - cy, l = Math.hypot(dx, dy) || 1;
    inp.aimX = dx / l; inp.aimY = dy / l; inp.free = true;
  } else if (P) {
    let ax = x, ay = 0;
    if (up) ay = -1;
    else if (down && !P.onGround) ay = 1;
    if (ax === 0 && ay === 0) ax = P.face;
    if (ay === 1 && ax === 0 && x === 0) ax = 0;
    const l = Math.hypot(ax, ay); inp.aimX = ax / l; inp.aimY = ay / l;
  }
}

// ---------------------------------------------------------------- niveaux
let LW = 260; const LH = 44;
const EMPTY = 0, ROCK = 1, ONEWAY = 2, SPIKE = 3, BREAK = 4, METAL = 5, ICE = 6, LAVA = 7;
let map, bgmap, breakHP;
const isSolid = t => t === ROCK || t === BREAK || t === METAL || t === ICE;
const isHazard = t => t === SPIKE || t === LAVA;
function tget(x, y) { if (x < 0 || x >= LW) return ROCK; if (y < 0) return EMPTY; if (y >= LH) return ROCK; return map[y * LW + x]; }
function tset(x, y, v) { if (x >= 0 && y >= 0 && x < LW && y < LH) map[y * LW + x] = v; }
function rect(x, y, w, h, v) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) tset(i, j, v); }
function bgrect(x, y, w, h) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && j >= 0 && i < LW && j < LH) bgmap[j * LW + i] = 1; }

const SPAWNS = [], SECRETS = [], CHECKS = [], ROUTE = [], LAVAS = [];
let ARENA = 230; // bord gauche intérieur de l'arène du boss (en tuiles)
const E = (type, tx, ty, extra) => SPAWNS.push(Object.assign({ type, tx, ty }, extra));
const shardRow = (tx, ty, n, dx = 1, dy = 0) => { for (let i = 0; i < n; i++) E('shard', tx + i * dx, ty + i * dy); };

// arène du boss : intérieur de x0 à x0+24, sol en rangée 38, plafond en rangées 20 à 24
function arena(x0) {
  ARENA = x0;
  rect(x0 - 4, 20, 34, 5, ROCK);
  rect(x0, 38, 30, 6, METAL);
  rect(x0 + 25, 0, 5, 44, ROCK);
  bgrect(x0 - 4, 25, 29, 13);
  rect(x0 + 3, 33, 4, 1, ONEWAY); rect(x0 + 18, 33, 4, 1, ONEWAY);
}
function buildLevel() {
  LW = 480; map = new Uint8Array(LW * LH); bgmap = new Uint8Array(LW * LH); breakHP = new Map();
  for (const a of [SPAWNS, SECRETS, CHECKS, ROUTE, LAVAS]) a.length = 0;
  LV.build();
  // on recadre la carte à la largeur réelle du secteur
  const w = ARENA + 30, m2 = new Uint8Array(w * LH), b2 = new Uint8Array(w * LH);
  for (let y = 0; y < LH; y++) { m2.set(map.subarray(y * LW, y * LW + w), y * w); b2.set(bgmap.subarray(y * LW, y * LW + w), y * w); }
  LW = w; map = m2; bgmap = b2;
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) if (map[y * LW + x] === LAVA) LAVAS.push([x, y]);
}

// Secteur 1 : construit à la main
function buildEmbers() {
  const shards = shardRow;
  // 1. Zone d'atterrissage
  rect(0, 38, 46, 6, ROCK);
  rect(14, 35, 6, 3, ROCK); rect(16, 33, 3, 2, ROCK);
  rect(24, 32, 5, 1, ONEWAY); rect(32, 28, 5, 1, ONEWAY);
  rect(46, 40, 5, 4, ROCK); rect(46, 39, 5, 1, SPIKE);
  rect(51, 38, 9, 6, ROCK);
  // secret haut-gauche
  rect(9, 29, 4, 1, ONEWAY); rect(2, 25, 5, 1, ONEWAY);
  SECRETS.push({ x: 1, y: 19, w: 8, h: 7, found: false });
  shards(3, 24, 3); E('pod', 5, 21, { content: 'nova' });
  shards(6, 36, 5); shards(25, 30, 3); shards(33, 26, 3);
  E('pod', 34, 24, { content: 'weapon' });
  E('crawler', 23, 37); E('crawler', 39, 37); E('drone', 45, 29); E('crawler', 55, 37);
  CHECKS.push({ tx: 57, ty: 37 });

  // 2. Ascension
  rect(60, 38, 40, 6, ROCK);
  rect(96, 14, 32, 3, ROCK); rect(96, 17, 8, 21, ROCK);
  rect(67, 35, 5, 1, ONEWAY); rect(74, 32, 5, 1, ONEWAY); rect(67, 29, 5, 1, ONEWAY);
  rect(74, 26, 5, 1, ONEWAY); rect(81, 23, 5, 1, ONEWAY); rect(88, 20, 5, 1, ONEWAY); rect(93, 17, 3, 1, ONEWAY);
  // alcôve secrète (mur friable à droite)
  rect(59, 17, 7, 1, ROCK); rect(59, 22, 7, 1, ROCK); rect(59, 18, 1, 4, ROCK); rect(65, 18, 1, 4, BREAK);
  rect(66, 22, 6, 1, ONEWAY); bgrect(60, 18, 5, 4);
  SECRETS.push({ x: 60, y: 18, w: 5, h: 4, found: false });
  E('pod', 62, 20, { content: 'life' }); shards(60, 21, 2, 3);
  shards(68, 34, 3); shards(75, 31, 3); shards(68, 28, 3); shards(75, 25, 3); shards(82, 22, 3); shards(89, 19, 3);
  E('crawler', 72, 37); E('crawler', 86, 37); E('drone', 82, 28); E('drone', 70, 17); E('turret', 91, 19);
  E('pod', 80, 35, { content: 'health' });
  CHECKS.push({ tx: 99, ty: 13 });

  // 3. Crête et caverne
  rect(132, 14, 36, 3, ROCK);
  rect(100, 38, 70, 6, ROCK);
  bgrect(104, 17, 64, 21);
  rect(108, 35, 4, 1, ONEWAY); rect(114, 32, 4, 1, ONEWAY); rect(119, 29, 4, 1, ONEWAY); // balcon gauche
  rect(131, 35, 4, 1, ONEWAY); rect(126, 32, 4, 1, ONEWAY); rect(131, 29, 4, 1, ONEWAY); rect(134, 26, 6, 1, ONEWAY); // sortie
  rect(140, 26, 20, 11, ROCK); // bloc avec tunnel gyro en bas
  SECRETS.push({ x: 140, y: 37, w: 20, h: 1, found: false });
  shards(141, 37, 9, 2); E('pod', 157, 37, { content: 'weapon' });
  shards(109, 34, 3); shards(115, 31, 3); shards(120, 28, 3);
  shards(127, 11, 6, 1); // au-dessus du trou de la crête
  E('crawler', 112, 37); E('hopper', 130, 37); E('drone', 120, 24); E('crawler', 150, 25); E('turret', 155, 25);
  E('hopper', 164, 37); E('pod', 121, 25, { content: 'nova' });
  E('turret', 122, 13); E('turret', 150, 13); E('drone', 115, 9); E('drone', 140, 9); E('drone', 158, 8);
  E('crawler', 140, 13); E('pod', 110, 10, { content: 'weapon' });
  rect(170, 20, 4, 1, ONEWAY); rect(175, 26, 4, 1, ONEWAY);

  // 4. Champ d'aiguilles
  rect(168, 38, 62, 6, ROCK);
  rect(178, 32, 3, 6, ROCK); rect(173, 34, 3, 1, ONEWAY); rect(196, 30, 3, 8, ROCK);
  rect(188, 32, 5, 1, ONEWAY); rect(201, 27, 5, 1, ONEWAY); rect(190, 26, 4, 1, ONEWAY);
  rect(204, 37, 4, 1, SPIKE); rect(183, 35, 3, 1, ONEWAY);
  shards(189, 31, 4); shards(191, 25, 3); shards(202, 26, 4); shards(204, 34, 4);
  E('hopper', 185, 37); E('crawler', 192, 37); E('hopper', 210, 37); E('drone', 188, 22); E('drone', 205, 22); E('turret', 197, 29);
  E('pod', 182, 30, { content: 'health' }); E('pod', 214, 32, { content: 'weapon' });
  CHECKS.push({ tx: 179, ty: 31 });
  CHECKS.push({ tx: 222, ty: 37 });
  E('pod', 225, 34, { content: 'health' });

  // 5. Arène du gardien
  arena(230);
  // chemin de référence pour les tests automatisés (tuile x, rangée du sol)
  ROUTE.push([17, 33], [44, 38], [52, 38], [68, 35], [75, 32], [68, 29], [75, 26], [82, 23], [89, 20], [94, 17], [98, 14], [127, 14], [128, 32], [132, 29], [137, 26], [150, 26], [165, 38], [174, 34], [179, 32], [184, 35], [189, 32], [197, 30], [203, 27], [212, 38], [234, 38]);
}

// Secteurs 2 à 4 : assemblés à partir d'un kit de sections jouables
// (marches de 3 tuiles, fosses de 5 au plus, plateformes en zigzag : tout se franchit d'un saut)
function kit() {
  let cx = 0, gy = 38, surf = ROCK;
  const wp = (x, y) => ROUTE.push([x, y]);
  const put = list => { for (const [type, dx, dy = 0, extra] of list) E(type, cx + dx, gy - 1 + dy, extra); };
  const K = {
    surf(t) { surf = t; return K; },
    up(k = 3) { gy -= k; return K; },
    down(k = 3) { gy += k; return K; },
    flat(n, list = [], o = {}) {
      rect(cx, gy, n, LH - gy, ROCK); if (surf !== ROCK) rect(cx, gy, n, 1, surf);
      if (o.roof) { const ry = gy - o.roof; rect(cx + 1, ry - 2, n - 2, 2, ROCK); for (const ix of o.icicles || []) E('icicle', cx + ix, ry); }
      if (o.sh) shardRow(cx + (o.shx ?? 2), gy - 2, o.sh);
      if (o.check !== undefined) CHECKS.push({ tx: cx + o.check, ty: gy - 1 });
      put(list); wp(cx + n - 2, gy); cx += n; return K;
    },
    pit(n, hz = SPIKE) { rect(cx, gy + 2, n, LH - gy - 2, ROCK); rect(cx, gy + 1, n, 1, hz); shardRow(cx + 1, gy - 4, n - 2); cx += n; return K; },
    bridge(k, hz = SPIKE) {
      const n = 6 * k + 3;
      rect(cx, gy + 2, n, LH - gy - 2, ROCK); rect(cx, gy + 1, n, 1, hz);
      for (let i = 0; i < k; i++) { const x = cx + 3 + i * 6; rect(x, gy, 3, 1, ONEWAY); wp(x + 1, gy); E('shard', x + 1, gy - 2); }
      cx += n; return K;
    },
    climb(levels, list = []) {
      rect(cx, gy, 10, LH - gy, ROCK); put(list);
      for (let i = 1; i <= levels; i++) { const y = gy - 3 * i, x = cx + ((levels - i) % 2 ? 1 : 6); rect(x, y, 4, 1, ONEWAY); wp(x + 2, y); E('shard', x + 1, y - 1); }
      cx += 10; gy -= 3 * levels; return K;
    },
    vault(n, content) { // salle secrète : murs friables, ou on passe par le toit
      rect(cx, gy, n, LH - gy, ROCK); rect(cx, gy - 3, n, 1, ROCK);
      rect(cx, gy - 2, 1, 2, BREAK); rect(cx + n - 1, gy - 2, 1, 2, BREAK); bgrect(cx + 1, gy - 2, n - 2, 2);
      SECRETS.push({ x: cx + 1, y: gy - 2, w: n - 2, h: 2, found: false });
      E('pod', cx + (n >> 1), gy - 1, { content }); E('shard', cx + 1, gy - 1); E('shard', cx + n - 2, gy - 1);
      wp(cx + (n >> 1), gy - 3); cx += n; return K;
    },
    wall() { // porte friable à détruire au tir (impossible à sauter)
      rect(cx, gy, 4, LH - gy, ROCK); rect(cx, gy - 9, 4, 5, ROCK); rect(cx + 1, gy - 4, 2, 4, BREAK);
      cx += 4; return K;
    },
    end() {
      if (gy !== 38) throw new Error('le sol doit revenir en rangée 38 avant l\'arène');
      rect(cx, 38, 4, 6, ROCK); arena(cx + 4); wp(cx + 8, 38);
    },
  };
  return K;
}
function buildFrost() {
  kit()
    .flat(16, [['crawler', 10]], { sh: 4, shx: 5 })
    .surf(ICE).flat(10, [['crawler', 5]]).surf(ROCK)
    .pit(4)
    .flat(8, [['hopper', 4], ['pod', 6, -3, { content: 'weapon' }]], { sh: 3 })
    .up().flat(9, [['turret', 6]])
    .up().flat(12, [['drone', 6, -5]], { sh: 4, check: 2 })
    .flat(16, [['crawler', 8]], { roof: 7, icicles: [3, 7, 11, 14] })
    .down().surf(ICE).flat(12, [['crawler', 6], ['crawler', 9]]).surf(ROCK)
    .pit(5)
    .flat(6)
    .climb(4, [['drone', 5, -10]])
    .flat(14, [['turret', 5], ['drone', 9, -4]], { sh: 5, check: 1 })
    .vault(8, 'life')
    .flat(6)
    .down(6).flat(10, [['hopper', 5]])
    .bridge(3)
    .flat(10, [['crawler', 4], ['drone', 7, -5], ['pod', 8, -3, { content: 'nova' }]], { check: 2 })
    .down().surf(ICE).flat(14, [['hopper', 6], ['crawler', 10]], { roof: 7, icicles: [4, 9, 12] }).surf(ROCK)
    .pit(4)
    .flat(8, [['turret', 4], ['pod', 6, -3, { content: 'weapon' }]])
    .down().flat(8, [['drone', 4, -5]])
    .down().flat(10, [['pod', 5, -2, { content: 'health' }]], { check: 2 })
    .end();
}
function buildForge() {
  kit()
    .flat(14, [['crawler', 9]], { sh: 4, shx: 4 })
    .pit(4, LAVA)
    .flat(8, [['bomber', 4, -7]])
    .pit(5, LAVA)
    .up().flat(10, [['turret', 7], ['pod', 3, -3, { content: 'weapon' }]], { sh: 3 })
    .up().flat(8, [['hopper', 4]], { check: 1 })
    .bridge(3, LAVA)
    .flat(10, [['bomber', 5, -8], ['crawler', 7]])
    .wall()
    .flat(6)
    .climb(3, [['drone', 5, -8]])
    .flat(12, [['turret', 4], ['turret', 9]], { sh: 4, check: 1 })
    .vault(8, 'weapon')
    .flat(8, [['hopper', 4]])
    .down().flat(8, [['drone', 4, -5]])
    .pit(4, LAVA)
    .flat(10, [['bomber', 5, -7], ['crawler', 6]])
    .down(6).flat(12, [['pod', 6, -2, { content: 'health' }], ['hopper', 9]], { check: 3 })
    .bridge(4, LAVA)
    .flat(8, [['turret', 5], ['pod', 2, -3, { content: 'nova' }]])
    .down().flat(8, [['hopper', 4]])
    .pit(5, LAVA)
    .down().flat(12, [['bomber', 6, -8]], { check: 3 })
    .end();
}
function buildNexus() {
  kit()
    .flat(14, [['crawler', 9], ['pod', 12, -3, { content: 'weapon' }]], { sh: 4 })
    .pit(4)
    .flat(8, [['hopper', 4]])
    .wall()
    .flat(8, [['turret', 5]], { check: 2 })
    .up().surf(ICE).flat(10, [['crawler', 5]]).surf(ROCK)
    .pit(5, LAVA)
    .flat(8, [['bomber', 4, -7]])
    .climb(4, [['drone', 5, -10]])
    .flat(10, [['turret', 6], ['drone', 4, -4]], { check: 1, sh: 3 })
    .bridge(3)
    .flat(8, [['hopper', 4]])
    .vault(8, 'life')
    .flat(6)
    .down().flat(14, [['crawler', 5]], { roof: 7, icicles: [3, 7, 11] })
    .pit(4, LAVA)
    .surf(ICE).flat(10, [['hopper', 5]], { check: 1 }).surf(ROCK)
    .wall()
    .flat(8, [['bomber', 4, -7], ['pod', 6, -3, { content: 'nova' }]])
    .down(6).flat(10, [['pod', 5, -2, { content: 'health' }]], { check: 2 })
    .bridge(4, LAVA)
    .flat(8, [['turret', 5], ['drone', 3, -5]])
    .down().flat(8, [['bomber', 4, -7]])
    .pit(5)
    .down().flat(12, [['bomber', 6, -8], ['pod', 9, -2, { content: 'health' }]], { check: 3 })
    .end();
}

// ---------------------------------------------------------------- thèmes et secteurs
const METAL_PAL = ['#3a4258', '#4a5470', '#5f6b8c', '#262b3a'];
const THEMES = {
  ember: {
    hd: true, // décor détaillé et lumière dynamique
    pal: { rock: ['#2a1d3d', '#33244a', '#3d2b57', '#22172f'], rockLight: '#5a3f7c', moss: '#3fe0c5', mossDark: '#1f8f86', metal: METAL_PAL, bg: ['#150e22', '#1a1129', '#120b1c'] },
    sky: [[0, '#0b0820'], [0.45, '#2b1446'], [0.72, '#8e2f5a'], [0.82, '#e0704a'], [1, '#2a0f2a']],
    planet: ['#ffd2a0', '#d0607a', '#3a1a4a', 'rgba(255,200,180,0.55)'],
    far: ['#3a1a4e', '#2a1240'], mid: ['#1d0e2e', '#ff6a8a', '#160a24'], shape: 'spires', fx: ['#ff8a3d', '#ffd36b'], fall: false,
  },
  frost: {
    pal: { rock: ['#1b2a44', '#22345a', '#2a4070', '#141f33'], rockLight: '#6a9ad0', moss: '#e8f6ff', mossDark: '#9fc8e8', metal: METAL_PAL, bg: ['#0c1424', '#111c30', '#0a111e'] },
    sky: [[0, '#040a18'], [0.5, '#0f2a4a'], [0.75, '#2a6a8a'], [0.88, '#8fd8e8'], [1, '#10203a']],
    planet: ['#ffffff', '#9fd8f0', '#2a4a7a', 'rgba(200,240,255,0.5)'],
    far: ['#1a3458', '#12284a'], mid: ['#0e1e38', '#7fd8ff', '#0a1628'], shape: 'crystals', fx: ['#ffffff', '#bfe8ff'], fall: true,
  },
  forge: {
    pal: { rock: ['#2a1210', '#3a1a14', '#4a2218', '#1c0b0a'], rockLight: '#8a3a22', moss: '#ff8a3d', mossDark: '#a83a1a', metal: METAL_PAL, bg: ['#1a0a08', '#220e0a', '#140706'] },
    sky: [[0, '#0a0404'], [0.5, '#3a0e0a'], [0.75, '#8a2a12'], [0.88, '#ff7a2a'], [1, '#2a0a06']],
    planet: ['#ffe0a0', '#ff6a2a', '#5a1a0a', 'rgba(255,160,90,0.5)'],
    far: ['#4a160e', '#3a100a'], mid: ['#240a08', '#ffb43d', '#1a0605'], shape: 'chimneys', fx: ['#ff6a2a', '#ffd36b'], fall: false,
  },
  nexus: {
    pal: { rock: ['#16142e', '#1e1a3e', '#28224e', '#100e22'], rockLight: '#6a5ac8', moss: '#ff4fd8', mossDark: '#8a2f9e', metal: METAL_PAL, bg: ['#0e0c1e', '#141028', '#0a0816'] },
    sky: [[0, '#05030c'], [0.5, '#1a0a3a'], [0.75, '#4a1a7a'], [0.88, '#c04fd8'], [1, '#140828']],
    planet: ['#ffd8ff', '#c04fd8', '#2a0a4a', 'rgba(255,170,255,0.5)'],
    far: ['#2a1450', '#1e0e3e'], mid: ['#140a2e', '#4ff0ff', '#0e0620'], shape: 'towers', fx: ['#ff4fd8', '#4ff0ff'], fall: false,
  },
};
const LEVELS = [
  { name: 'LES TERRES DE BRAISE', tag: 'Atteignez le gardien à l\'est', build: buildEmbers, theme: THEMES.ember, song: 'stage', bossSong: 'boss',
    boss: { name: 'GARDIEN HEXACŒUR', short: 'HEXACŒUR', sub: 'Détruisez le noyau !', hot: 'LE NOYAU SURCHAUFFE !', hp: 440, giant: true, sides: 6, rot: Math.PI / 6,
      hull: ['#4a5470', '#6a2f4e'], eye: ['#ff8a3d', '#ff3d6a'],
      p1: ['volley', 'ring', 'drones', 'volley', 'slam'], p2: ['volley', 'slam', 'ring', 'drones', 'volley', 'slam'] } },
  { name: 'LES CAVERNES DE GIVRE', tag: 'Le sol gelé glisse, les stalactites tombent', build: buildFrost, theme: THEMES.frost, song: 'stage2', bossSong: 'boss2',
    boss: { name: 'SENTINELLE CRYO', short: 'CRYO', sub: 'Brisez son cœur de glace !', hot: 'LA SENTINELLE SE FISSURE !', hp: 520, sides: 4, rot: 0,
      hull: ['#3a5a80', '#5a3a80'], eye: ['#7fd8ff', '#ff4fd8'],
      p1: ['volley', 'icefall', 'ring', 'slam', 'icefall'], p2: ['icefall', 'volley', 'slam', 'ring', 'icefall', 'drones'] } },
  { name: 'LA FORGE ABYSSALE', tag: 'Évitez la lave, détruisez les portes au tir', build: buildForge, theme: THEMES.forge, song: 'stage3', bossSong: 'boss3',
    boss: { name: 'COLOSSE DE LA FORGE', short: 'COLOSSE', sub: 'Éteignez la forge !', hot: 'LA FORGE S\'EMBRASE !', hp: 600, sides: 8, rot: Math.PI / 8,
      hull: ['#6a3a20', '#8a2a1a'], eye: ['#ffb43d', '#ff3d3d'],
      p1: ['sweep', 'slam', 'volley', 'drones', 'sweep'], p2: ['sweep', 'slam', 'ring', 'sweep', 'icefall', 'slam'] } },
  { name: 'LA CITADELLE DU NEXUS', tag: 'Dernier secteur : tout ce que vous avez appris', build: buildNexus, theme: THEMES.nexus, song: 'stage4', bossSong: 'boss4',
    boss: { name: 'CŒUR DU NEXUS', short: 'NEXUS', sub: 'Détruisez le Cœur !', hot: 'LE CŒUR SE DÉCHAÎNE !', hp: 800, sides: 5, rot: -Math.PI / 2,
      hull: ['#3a2a6a', '#6a1a5a'], eye: ['#ff4fd8', '#ffffff'],
      p1: ['volley', 'ring', 'sweep', 'drones', 'icefall', 'slam'], p2: ['sweep', 'icefall', 'ring', 'slam', 'volley', 'drones', 'sweep'] } },
];
let LV = LEVELS[0], TH = THEMES.ember;

// rendu du décor en tuiles (une seule fois)
const levelCvs = document.createElement('canvas');
let lc;
let PAL = THEMES.ember.pal;
function drawTile(tx, ty) {
  if (TH.hd) return tileHD(tx, ty);
  const px = tx * T, py = ty * T, t = tget(tx, ty);
  lc.clearRect(px, py, T, T);
  if (!isSolid(t) && bgmap[ty * LW + tx]) {
    lc.fillStyle = PAL.bg[0]; lc.fillRect(px, py, T, T);
    for (let i = 0; i < 6; i++) { const h = hash(tx * 7 + i, ty * 3); lc.fillStyle = PAL.bg[1 + (i % 2)]; lc.fillRect(px + Math.floor(h * 13), py + Math.floor(hash(ty + i, tx) * 13), 3 + Math.floor(h * 4), 2); }
    if (hash(tx, ty) > 0.96) { lc.fillStyle = '#3d1f50'; lc.fillRect(px + 6, py + 6, 2, 2); }
  }
  if (t === ROCK || t === BREAK) {
    const pal = PAL.rock;
    lc.fillStyle = t === BREAK ? '#4a2a3a' : pal[0]; lc.fillRect(px, py, T, T);
    for (let i = 0; i < 9; i++) {
      const h1 = hash(tx * 13 + i, ty * 17), h2 = hash(ty * 11 + i, tx * 5 + i);
      lc.fillStyle = pal[1 + (i % 3)]; lc.fillRect(px + Math.floor(h1 * 13), py + Math.floor(h2 * 13), 2 + Math.floor(h2 * 3), 2);
    }
    const up = isSolid(tget(tx, ty - 1)), dn = isSolid(tget(tx, ty + 1)), lf = isSolid(tget(tx - 1, ty)), rt = isSolid(tget(tx + 1, ty));
    if (!lf) { lc.fillStyle = PAL.rockLight; lc.fillRect(px, py, 1, T); }
    if (!rt) { lc.fillStyle = '#170f22'; lc.fillRect(px + T - 2, py, 2, T); }
    if (!dn) { lc.fillStyle = '#140c1e'; lc.fillRect(px, py + T - 2, T, 2); }
    if (!up) {
      lc.fillStyle = PAL.rockLight; lc.fillRect(px, py, T, 2);
      if (t === ROCK) {
        lc.fillStyle = PAL.mossDark; lc.fillRect(px, py, T, 3);
        lc.fillStyle = PAL.moss;
        for (let i = 0; i < T; i++) { const hh = hash(tx * 16 + i, ty); lc.fillRect(px + i, py - (hh > 0.7 ? 2 : hh > 0.4 ? 1 : 0), 1, 2); }
        if (hash(tx, ty * 3) > 0.8) { lc.fillStyle = '#ffd36b'; lc.fillRect(px + Math.floor(hash(ty, tx) * 12) + 2, py - 3, 1, 1); }
      }
    }
    if (t === BREAK) {
      lc.strokeStyle = '#ff8a3d'; lc.lineWidth = 1; lc.beginPath();
      lc.moveTo(px + 3, py + 2); lc.lineTo(px + 8, py + 8); lc.lineTo(px + 6, py + 14); lc.moveTo(px + 8, py + 8); lc.lineTo(px + 13, py + 6);
      lc.stroke();
    }
  } else if (t === METAL) {
    const m = PAL.metal;
    lc.fillStyle = m[0]; lc.fillRect(px, py, T, T);
    lc.fillStyle = m[1]; lc.fillRect(px + 1, py + 1, T - 2, T - 2);
    lc.fillStyle = m[2]; lc.fillRect(px + 1, py + 1, T - 2, 2);
    lc.fillStyle = m[3]; lc.fillRect(px + 1, py + T - 3, T - 2, 2);
    lc.fillStyle = '#8a97b8'; lc.fillRect(px + 3, py + 5, 1, 1); lc.fillRect(px + 12, py + 5, 1, 1);
    if (!isSolid(tget(tx, ty - 1))) { lc.fillStyle = '#ff8a3d'; lc.fillRect(px, py, T, 1); }
  } else if (t === ONEWAY) {
    lc.fillStyle = '#4a5470'; lc.fillRect(px, py, T, 4);
    lc.fillStyle = '#8a97b8'; lc.fillRect(px, py, T, 1);
    lc.fillStyle = '#262b3a'; lc.fillRect(px, py + 4, T, 1);
    lc.fillStyle = '#323a50'; lc.fillRect(px + 2, py + 5, 2, 4); lc.fillRect(px + 12, py + 5, 2, 4);
    lc.fillStyle = '#ffb45a'; lc.fillRect(px + 7, py + 1, 2, 2);
  } else if (t === ICE) {
    lc.fillStyle = '#3f6c98'; lc.fillRect(px, py, T, T);
    for (let i = 0; i < 5; i++) { const h1 = hash(tx * 9 + i, ty * 5); lc.fillStyle = i % 2 ? '#5a8cbc' : '#7fb0dc'; lc.fillRect(px + Math.floor(h1 * 12), py + 4 + Math.floor(hash(ty + i, tx * 3) * 10), 3, 1); }
    lc.fillStyle = 'rgba(255,255,255,0.35)'; lc.fillRect(px + 4, py + 5, 1, 4); lc.fillRect(px + 5, py + 4, 1, 1);
    if (!isSolid(tget(tx, ty - 1))) { lc.fillStyle = '#e8f6ff'; lc.fillRect(px, py, T, 2); lc.fillStyle = '#bfe8ff'; lc.fillRect(px, py + 2, T, 1); }
    if (!isSolid(tget(tx, ty + 1))) { lc.fillStyle = '#1c3456'; lc.fillRect(px, py + T - 2, T, 2); }
  } else if (t === LAVA) {
    const gr = lc.createLinearGradient(0, py + 3, 0, py + T);
    gr.addColorStop(0, '#ffd36b'); gr.addColorStop(0.3, '#ff7a2a'); gr.addColorStop(1, '#9a1a08');
    lc.fillStyle = gr; lc.fillRect(px, py + 3, T, T - 3);
    lc.fillStyle = '#fff2b0'; for (let i = 0; i < 3; i++) lc.fillRect(px + Math.floor(hash(tx + i, ty) * 13), py + 3 + Math.floor(hash(ty, tx + i) * 2), 3, 1);
    lc.fillStyle = '#ffb43d'; lc.fillRect(px, py + 2, T, 1);
  } else if (t === SPIKE) {
    for (let i = 0; i < 4; i++) {
      const sx = px + i * 4;
      lc.fillStyle = '#ff4f8b'; lc.beginPath(); lc.moveTo(sx, py + T); lc.lineTo(sx + 2, py + 5 + (i % 2) * 3); lc.lineTo(sx + 4, py + T); lc.fill();
      lc.fillStyle = '#ffc2d8'; lc.fillRect(sx + 2, py + 7 + (i % 2) * 3, 1, 4);
    }
  }
}
function renderLevel() {
  levelCvs.width = LW * T; levelCvs.height = LH * T; lc = levelCvs.getContext('2d');
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) drawTile(x, y);
}
function redrawAround(tx, ty) { for (let j = ty - 1; j <= ty + 1; j++) for (let i = tx - 1; i <= tx + 1; i++) if (i >= 0 && j >= 0 && i < LW && j < LH) drawTile(i, j); }

// arrière-plans en parallaxe (pré-rendus)
const sky = document.createElement('canvas'); sky.width = W; sky.height = H;
const far = document.createElement('canvas'); far.width = 800; far.height = H;
const mid = document.createElement('canvas'); mid.width = 800; mid.height = H;
function renderBackgrounds(th) {
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let c = sky.getContext('2d');
  const gr = c.createLinearGradient(0, 0, 0, H);
  for (const [o, col] of th.sky) gr.addColorStop(o, col);
  c.fillStyle = gr; c.fillRect(0, 0, W, H);
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,240,255,${0.2 + rnd() * 0.7})`; c.fillRect(Math.floor(rnd() * W), Math.floor(rnd() * H * 0.55), 1, 1); }
  // planète annelée
  c.save(); c.translate(300, 52);
  const pg = c.createRadialGradient(-10, -10, 4, 0, 0, 34); pg.addColorStop(0, th.planet[0]); pg.addColorStop(0.6, th.planet[1]); pg.addColorStop(1, th.planet[2]);
  c.fillStyle = pg; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill();
  c.strokeStyle = th.planet[3]; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 56, 9, -0.25, 0, 7); c.stroke();
  c.restore();
  c = far.getContext('2d'); c.clearRect(0, 0, 800, H);
  c.fillStyle = th.far[0]; c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= 800; x += 4) { const y = 120 + Math.sin(x * 0.012) * 18 + Math.sin(x * 0.037 + 1) * 10 + Math.sin(x * 0.0079 * 2) * 14; c.lineTo(x, y); }
  c.lineTo(800, H); c.fill();
  c.fillStyle = th.far[1]; c.fillRect(0, 160, 800, 70);
  c = mid.getContext('2d'); c.clearRect(0, 0, 800, H);
  const [body, light, base] = th.mid;
  for (let i = 0; i < 26; i++) {
    const x = (i * 31 + Math.floor(hash(i, 3) * 20)) % 800, hgt = 50 + hash(i, 9) * 90, w = 6 + hash(i, 1) * 12;
    c.fillStyle = body;
    if (th.shape === 'crystals') {
      c.beginPath(); c.moveTo(x - w * 0.6, H); c.lineTo(x, H - hgt - 20); c.lineTo(x + w * 0.6, H); c.fill();
      c.fillStyle = light; c.globalAlpha = 0.35; c.beginPath(); c.moveTo(x, H - hgt - 20); c.lineTo(x + w * 0.6, H); c.lineTo(x + 1, H); c.fill(); c.globalAlpha = 1;
    } else if (th.shape === 'chimneys') {
      c.fillRect(x - w / 2, H - hgt, w, hgt); c.fillRect(x - w / 2 - 2, H - hgt, w + 4, 4);
      if (hash(i, 7) > 0.4) { c.fillStyle = light; c.fillRect(x - w / 2 + 1, H - hgt - 1, w - 2, 1); }
    } else if (th.shape === 'towers') {
      c.fillRect(x - w / 2, H - hgt, w, hgt); c.fillRect(x - 1, H - hgt - 12, 2, 12);
      c.fillStyle = light;
      for (let k = 0; k < 8; k++) if (hash(i * 9 + k, 5) > 0.55) c.fillRect(x - w / 2 + 2 + Math.floor(hash(k, i) * (w - 4)), H - hgt + 6 + k * 9, 1, 2);
      c.fillRect(x - 1, H - hgt - 13, 2, 2);
    } else {
      c.beginPath(); c.moveTo(x - w, H); c.lineTo(x - w * 0.3, H - hgt); c.lineTo(x, H - hgt - 14); c.lineTo(x + w * 0.4, H - hgt + 4); c.lineTo(x + w, H); c.fill();
      if (hash(i, 7) > 0.5) { c.fillStyle = light; c.fillRect(x - 1, H - hgt + 6, 2, 2); }
    }
  }
  c.fillStyle = base; c.fillRect(0, 200, 800, 30);
}
function applyTheme(th) { TH = th; PAL = th.pal; if (!th.hd) renderBackgrounds(th); }
applyTheme(THEMES.ember);

// ---------------------------------------------------------------- décor détaillé (secteur 1) : textures, accessoires, plans de fond
const mkc = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.47;
// bruit de valeur, périodique en x et y sur « per » mailles
function vnoise(x, y, per, s = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, m = v => ((v % per) + per) % per;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => hash(m(a) + s * 57, m(b) + s * 131);
  return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v;
}
function paint(w, h, fn) { // fn(x, y) → [r, g, b] ou null
  const c = mkc(w, h), x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let j = 0, k = 0; j < h; j++) for (let i = 0; i < w; i++, k += 4) { const p = fn(i, j); if (p) { im.data[k] = p[0]; im.data[k + 1] = p[1]; im.data[k + 2] = p[2]; im.data[k + 3] = p[3] ?? 255; } }
  x.putImageData(im, 0, 0); return c;
}
const pick = (pal, v, x, y) => pal[clamp(Math.floor(v * pal.length + bay(x, y) * 0.9), 0, pal.length - 1)];
function rockTex(cols, seed, cw = 22, chh = 16) { // blocs de pierre irréguliers, éclairés par le haut à gauche
  const pal = cols.map(rgb), N = 256, gx = Math.round(N / cw), gy = Math.round(N / chh), sx = N / gx, sy = N / gy;
  return paint(N, N, (x, y) => {
    const ci = Math.floor(x / sx), cj = Math.floor(y / sy); let d1 = 1e9, d2 = 1e9, bx = 0, by = 0, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const a = ((ci + i) % gx + gx) % gx, b = ((cj + j) % gy + gy) % gy;
      const px = (ci + i + 0.15 + hash(a + seed, b) * 0.7) * sx, py = (cj + j + 0.15 + hash(b, a + seed) * 0.7) * sy;
      const d = Math.hypot((x - px) * 0.75, y - py); if (d < d1) { d2 = d1; d1 = d; bx = x - px; by = y - py; id = hash(a * 3 + seed, b * 7); } else if (d < d2) d2 = d;
    }
    const e = d2 - d1; if (e < 1.1) return pal[0];
    let v = 0.42 - (bx * 0.018 + by * 0.034) + (id - 0.5) * 0.22 + (vnoise(x / 4, y / 4, 64, seed) - 0.5) * 0.34;
    if (e < 2.4) v -= 0.16; return pick(pal, v, x, y);
  });
}
function brickTex(cols, seed) { // appareillage de ruines
  const pal = cols.map(rgb);
  return paint(256, 256, (x, y) => {
    const r = Math.floor(y / 16), off = r % 2 ? 16 : 0, bx = (x + off) % 32, by = y % 16, id = hash(Math.floor((x + off) % 256 / 32) + seed, r);
    const chip = vnoise(x / 6, y / 6, 256 / 6 | 0, seed) > 0.78;
    if (bx === 0 || by === 15 || (chip && (bx < 4 || by > 11))) return pal[0];
    let v = 0.46 + (id - 0.5) * 0.3 + (vnoise(x / 3, y / 3, 85, seed) - 0.5) * 0.3; if (by === 0 || bx === 1) v += 0.28; if (by > 12 || bx > 29) v -= 0.18;
    if (id > 0.86 && by > 4 && by < 11 && bx > 8 && bx < 24 && (by === 5 || by === 10 || bx === 9 || bx === 23)) v -= 0.4; // gravure
    return pick(pal, v, x, y);
  });
}
function panelTex(cols, seed) { // plaques métalliques rivetées
  const pal = cols.map(rgb);
  return paint(256, 256, (x, y) => {
    const px = x % 32, py = y % 32, id = hash((x >> 5) + seed, y >> 5); if (px === 0 || py === 31) return pal[0];
    let v = 0.42 + (id - 0.5) * 0.16 + (vnoise(x / 5, y / 14, 18, seed) - 0.5) * 0.22; if (py === 0 || px === 1) v += 0.3; if (py > 28 || px > 29) v -= 0.16;
    if ((px === 4 || px === 27) && (py === 4 || py === 26)) return pal[pal.length - 1];
    if (id > 0.62 && px > 8 && px < 24 && py > 9 && py < 22) v += py % 4 < 2 ? -0.32 : 0.06; // grille d'aération
    return pick(pal, v, x, y);
  });
}
let TEX = null;
function hdTextures() {
  if (TEX) return TEX;
  return TEX = {
    rock: rockTex(['#1a1028', '#2a1a3e', '#3b2654', '#4d3368', '#65447f', '#80598f'], 3),
    brick: brickTex(['#1c1424', '#33263c', '#4a3850', '#614b62', '#7d6374', '#9c8088'], 9),
    metal: panelTex(['#12141f', '#222839', '#333c52', '#465270', '#617096', '#8fa0c4'], 5),
    bgRock: rockTex(['#1c1434', '#2c2150', '#3b2d66', '#4a3a7a', '#5d4a90'], 17, 34, 26),
    bgBrick: brickTex(['#1e162e', '#332648', '#46355c', '#584570', '#6c5784'], 21),
    bgMetal: panelTex(['#10121e', '#1e2334', '#2b3248', '#39425e', '#4e5b80'], 31),
  };
}
const inR = (x, y, a, b, c, d) => x >= a && x <= c && y >= b && y <= d;
function matAt(x, y) {
  const t = tget(x, y); if (t === METAL || x >= 226) return 'metal';
  if (inR(x, y, 96, 14, 131, 37) || inR(x, y, 132, 14, 167, 16) || inR(x, y, 140, 26, 159, 36) || inR(x, y, 178, 32, 180, 37) || inR(x, y, 196, 30, 198, 37) || inR(x, y, 59, 17, 65, 22) || inR(x, y, 14, 33, 19, 37)) return 'brick';
  return 'rock';
}
const backCvs = mkc(1, 1);
let bk = null, LIGHTS = [], WATER = [], FALLS = [], TUFTS = [];
function tileHD(tx, ty) {
  const px = tx * T, py = ty * T, t = tget(tx, ty), c = lc, tex = hdTextures();
  c.clearRect(px, py, T, T);
  if (t === ROCK || t === METAL || t === BREAK) {
    const m = matAt(tx, ty);
    c.drawImage(tex[m], px % 256, py % 256, T, T, px, py, T, T);
    const up = isSolid(tget(tx, ty - 1)), dn = isSolid(tget(tx, ty + 1)), lf = isSolid(tget(tx - 1, ty)), rt = isSolid(tget(tx + 1, ty));
    if (!lf) { c.fillStyle = 'rgba(210,170,230,0.28)'; c.fillRect(px, py, 1, T); }
    if (!rt) { c.fillStyle = 'rgba(8,4,16,0.55)'; c.fillRect(px + T - 2, py, 2, T); c.fillStyle = 'rgba(8,4,16,0.25)'; c.fillRect(px + T - 4, py, 2, T); }
    if (!dn) { c.fillStyle = 'rgba(8,4,16,0.6)'; c.fillRect(px, py + T - 3, T, 3); if (m === 'rock') for (let i = 0; i < T; i += 2) { const h = hash(tx * 16 + i, ty * 5) * 4 | 0; c.clearRect(px + i, py + T - h, 2, h); } }
    // coins arrondis
    if (m !== 'metal') for (const [a, b, x, y] of [[up, lf, 0, 0], [up, rt, 1, 0], [dn, lf, 0, 1], [dn, rt, 1, 1]]) if (!a && !b) { const X = px + x * (T - 1), Y = py + y * (T - 1), sx = x ? -1 : 1, sy = y ? -1 : 1; c.clearRect(Math.min(X, X + sx * 2), Y, 3, 1); c.clearRect(X, Math.min(Y, Y + sy * 2), 1, 3); }
    if (!up) {
      if (m === 'metal') { c.fillStyle = '#8fa0c4'; c.fillRect(px, py, T, 1); c.fillStyle = '#12141f'; c.fillRect(px, py + 3, T, 1); for (let i = 0; i < 2; i++) { c.fillStyle = '#ff8a3d'; c.fillRect(px + 2 + i * 8, py + 1, 4, 2); } }
      else {
        if (m === 'brick') { c.fillStyle = '#b8979c'; c.fillRect(px + (lf ? 0 : 1), py, T - (lf ? 0 : 1) - (rt ? 0 : 1), 1); }
        const lush = m === 'rock' ? 1 : vnoise(tx / 3, ty, 999) > 0.5 ? 0.6 : 0;
        if (lush) for (let i = 0; i < T; i++) { // mousse épaisse qui retombe
          const h = hash(tx * 16 + i, ty), w = vnoise((tx * 16 + i) / 5, ty, 9999, 4), L = Math.round((2 + w * 6 + h * 2) * lush);
          c.fillStyle = '#12524f'; c.fillRect(px + i, py, 1, L + 1); c.fillStyle = '#1f8f86'; c.fillRect(px + i, py, 1, Math.max(1, L - 1)); c.fillStyle = '#3fe0c5'; c.fillRect(px + i, py, 1, Math.max(1, L >> 1)); if (h > 0.6) { c.fillStyle = '#b6fff0'; c.fillRect(px + i, py, 1, 1); }
        }
      }
    }
    if (t === BREAK) { c.fillStyle = 'rgba(255,138,61,0.16)'; c.fillRect(px, py, T, T); c.strokeStyle = '#1a0c10'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(px + 2, py + 1); c.lineTo(px + 8, py + 7); c.lineTo(px + 5, py + 15); c.moveTo(px + 8, py + 7); c.lineTo(px + 15, py + 5); c.stroke(); c.fillStyle = '#ffb43d'; c.fillRect(px + 7, py + 6, 2, 2); }
  } else if (t === ONEWAY) {
    const lf = tget(tx - 1, ty) === ONEWAY, rt = tget(tx + 1, ty) === ONEWAY;
    c.fillStyle = '#1a1424'; c.fillRect(px, py, T, 7); c.fillStyle = '#4a5270'; c.fillRect(px, py, T, 5); c.fillStyle = '#7f8db4'; c.fillRect(px, py + 1, T, 1); c.fillStyle = '#c3d0ee'; c.fillRect(px, py, T, 1); c.fillStyle = '#2b3048'; c.fillRect(px, py + 5, T, 1);
    for (let i = 0; i < 2; i++) { c.fillStyle = '#20243a'; c.fillRect(px + 3 + i * 8, py + 2, 3, 2); }
    if (!lf) { c.fillStyle = '#ffb45a'; c.fillRect(px, py + 1, 2, 3); } if (!rt) { c.fillStyle = '#ffb45a'; c.fillRect(px + T - 2, py + 1, 2, 3); }
    c.fillStyle = '#2b3048'; if (lf && rt) { c.fillRect(px + 7, py + 6, 2, 5); c.fillRect(px + 5, py + 10, 6, 1); }
    for (let i = 0; i < T; i++) if (hash(tx * 16 + i, ty * 9) > 0.72) { c.fillStyle = '#1f8f86'; c.fillRect(px + i, py, 1, 2 + (hash(i, tx) * 7 | 0)); c.fillStyle = '#3fe0c5'; c.fillRect(px + i, py, 1, 1); }
  } else if (t === SPIKE) {
    for (let i = 0; i < 4; i++) { const sx = px + i * 4, h = 8 + hash(tx * 4 + i, 5) * 6; c.fillStyle = '#5a1238'; c.beginPath(); c.moveTo(sx - 1, py + T); c.lineTo(sx + 2, py + T - h); c.lineTo(sx + 5, py + T); c.fill(); c.fillStyle = '#ff4f8b'; c.beginPath(); c.moveTo(sx, py + T); c.lineTo(sx + 2, py + T - h); c.lineTo(sx + 2, py + T); c.fill(); c.fillStyle = '#ffd6e6'; c.fillRect(sx + 1, py + T - h | 0, 1, 4); }
  }
}
// --- accessoires : x au centre et y au sol, en pixels
const PR = {
  blob(c, x, y, r, cols, sq = 0.8) { const pal = cols; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j / sq) / r + (hash(x + i, y + j) - 0.5) * 0.28; if (d < 1) { const v = 0.55 - i / r * 0.18 - j / r * 0.42 + (hash(x + (i >> 1), y + (j >> 1)) - 0.5) * 0.4; c.fillStyle = pal[clamp(Math.floor(v * pal.length), 0, pal.length - 1)]; c.fillRect(x + i, y + j, 1, 1); } } },
  tree(c, x, y, h, s = 1) {
    let px = x; for (let j = 0; j < h; j++) { const w = 3 + (1 - j / h) * 5 * s + (j < 6 ? 6 - j : 0); px = x + Math.sin(j / h * 3 + x) * 7; c.fillStyle = '#1c1022'; c.fillRect(px - w / 2 - 1 | 0, y - j, w + 2 | 0, 1); c.fillStyle = '#4a2c46'; c.fillRect(px - w / 2 | 0, y - j, w | 0, 1); c.fillStyle = '#7d4d62'; c.fillRect(px - w / 2 | 0, y - j, 1 + (hash(j >> 2, x) * 2 | 0), 1); }
    const cols = ['#0d3140', '#14525a', '#1f8078', '#35b39a', '#79ecc6'];
    for (let i = 0; i < 8; i++) this.blob(c, Math.round(px + Math.cos(i * 0.9 + x) * (12 + i * 2.4) * s), Math.round(y - h + Math.sin(i * 2.1 + x) * 10 * s), Math.round((10 + hash(i, x) * 7) * s), cols, 0.75);
    for (let i = 0; i < 7; i++) { const vx = Math.round(px - 24 * s + i * 8 * s), L = 10 + hash(i, x) * 22; for (let j = 0; j < L; j++) { c.fillStyle = j > L - 3 ? '#b6fff0' : '#1f8078'; c.fillRect(vx + Math.round(Math.sin(j * 0.25 + i)), y - h + 8 + j, 1, 1); } }
    LIGHTS.push({ x: px, y: y - h, r: 70 * s, col: '#2fb89a', a: 0.45 });
  },
  column(c, x, y, h, broken = true) {
    const tex = hdTextures().brick; c.drawImage(tex, 0, 0, 20, Math.min(240, h), x - 10, y - h, 20, h);
    const gr = c.createLinearGradient(x - 10, 0, x + 10, 0); gr.addColorStop(0, 'rgba(255,220,220,0.18)'); gr.addColorStop(0.35, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(8,4,18,0.72)'); c.fillStyle = gr; c.fillRect(x - 10, y - h, 20, h);
    for (const o of [-5, 0, 5]) { c.fillStyle = 'rgba(8,4,18,0.35)'; c.fillRect(x + o, y - h + 8, 1, h - 16); }
    c.fillStyle = '#3a2b40'; c.fillRect(x - 14, y - 7, 28, 7); c.fillStyle = '#7d6374'; c.fillRect(x - 14, y - 7, 28, 1);
    if (broken) for (let i = 0; i < 20; i++) { const k = 2 + hash(i >> 2, x) * 13 | 0; c.clearRect(x - 10 + i, y - h, 1, k); } else { c.fillStyle = '#4a3850'; c.fillRect(x - 15, y - h - 6, 30, 8); c.fillStyle = '#9c8088'; c.fillRect(x - 15, y - h - 6, 30, 1); }
  },
  arch(c, x, y, w, h) { // grande arcade en ruine
    this.column(c, x - w / 2, y, h, false); this.column(c, x + w / 2, y, h, false); const tex = hdTextures().brick, r = w / 2 + 10, cy = y - h + 2;
    c.save(); c.beginPath(); c.arc(x, cy, r, Math.PI, 0); c.arc(x, cy, r - 16, 0, Math.PI, true); c.clip(); c.drawImage(tex, 0, 0, 2 * r, r, x - r, cy - r, 2 * r, r); c.fillStyle = 'rgba(8,4,18,0.3)'; c.fillRect(x - r, cy - r, 2 * r, r); c.restore();
    c.strokeStyle = '#8d707c'; c.lineWidth = 1; c.beginPath(); c.arc(x, cy, r - 0.5, Math.PI, 0); c.stroke(); this.vines(c, x - r * 0.5, cy - r * 0.5, 5);
  },
  vines(c, x, y, n) { for (let i = 0; i < n; i++) { const L = 14 + hash(i, x | 0) * 34; for (let j = 0; j < L; j++) { c.fillStyle = j % 5 === 0 ? '#35b39a' : '#17635f'; c.fillRect(x + i * 6 + Math.sin(j * 0.2 + i * 2) * 2 | 0, y + j | 0, j % 5 === 0 ? 2 : 1, 1); } } },
  crystal(c, x, y, s, col = '#4ff0ff') { for (const [o, h, w] of [[-9, 14, 5], [8, 17, 5], [-3, 26, 7], [3, 19, 6]]) { const X = x + o * s, H = h * s, w2 = w * s / 2; c.fillStyle = '#123a5a'; c.beginPath(); c.moveTo(X - w2, y); c.lineTo(X + o * 0.4 - w2, y - H + 4); c.lineTo(X + o * 0.4, y - H); c.lineTo(X + o * 0.4 + w2, y - H + 4); c.lineTo(X + w2, y); c.fill(); c.fillStyle = col; c.globalAlpha = 0.75; c.beginPath(); c.moveTo(X - w2 + 1, y); c.lineTo(X + o * 0.4 - w2 + 1, y - H + 4); c.lineTo(X + o * 0.4, y - H + 1); c.lineTo(X, y); c.fill(); c.globalAlpha = 1; c.fillStyle = '#eaffff'; c.fillRect(X + o * 0.4 - 1 | 0, y - H + 4 | 0, 1, H * 0.4 | 0); } LIGHTS.push({ x, y: y - 14 * s, r: 85 * s, col, a: 0.8, fl: 0.08 }); },
  shroom(c, x, y, h, col = '#ff7ad0') { c.fillStyle = '#6a5a86'; c.fillRect(x - 1, y - h, 3, h); c.fillStyle = '#b7a6d6'; c.fillRect(x - 1, y - h, 1, h); const r = 3 + h / 3; c.fillStyle = '#5a1a58'; c.beginPath(); c.ellipse(x, y - h, r + 1, r * 0.7 + 1, 0, Math.PI, 0); c.fill(); c.fillStyle = col; c.beginPath(); c.ellipse(x, y - h, r, r * 0.7, 0, Math.PI, 0); c.fill(); c.fillStyle = '#ffe3f6'; c.fillRect(x - r * 0.4 | 0, y - h - r * 0.45 | 0, 2, 1); c.fillRect(x + r * 0.3 | 0, y - h - r * 0.3 | 0, 1, 1); LIGHTS.push({ x, y: y - h, r: 34 + h, col, a: 0.6, fl: 0.1 }); },
  lamp(c, x, y, h = 40) { c.fillStyle = '#171a28'; c.fillRect(x - 2, y - h, 4, h); c.fillStyle = '#617096'; c.fillRect(x - 2, y - h, 1, h); c.fillStyle = '#171a28'; c.fillRect(x - 5, y - 4, 10, 4); c.fillRect(x - 5, y - h - 9, 10, 11); c.fillStyle = '#ffd98a'; c.fillRect(x - 3, y - h - 7, 6, 7); c.fillStyle = '#fff7da'; c.fillRect(x - 1, y - h - 6, 2, 5); LIGHTS.push({ x, y: y - h - 4, r: 120, col: '#ffb45a', a: 0.95, fl: 0.06 }); },
  hang(c, x, y, L) { c.fillStyle = '#4a5270'; for (let j = 0; j < L; j += 3) c.fillRect(x - (j % 2), y + j, 1 + (j % 2), 2); c.fillStyle = '#171a28'; c.fillRect(x - 5, y + L, 10, 10); c.fillStyle = '#ffd98a'; c.fillRect(x - 3, y + L + 2, 6, 6); LIGHTS.push({ x, y: y + L + 5, r: 125, col: '#ffb45a', a: 0.95, fl: 0.07 }); },
  pod(c, x, y) { // capsule de débarquement du héros
    c.save(); c.translate(x, y - 14); c.rotate(-0.22); c.fillStyle = '#141826'; c.beginPath(); c.ellipse(0, 0, 32, 18, 0, 0, 7); c.fill(); c.fillStyle = '#8592b4'; c.beginPath(); c.ellipse(-1, -1, 30, 16, 0, 0, 7); c.fill(); c.fillStyle = '#c9d4ec'; c.beginPath(); c.ellipse(-3, -5, 25, 9, 0, 0, 7); c.fill(); c.fillStyle = '#4a5674'; c.fillRect(-28, 3, 54, 3); c.fillStyle = '#ff8a3d'; c.fillRect(-20, 7, 36, 2); c.fillStyle = '#0c2434'; c.beginPath(); c.ellipse(12, -5, 10, 7, 0.2, 0, 7); c.fill(); c.fillStyle = '#4ff0ff'; c.beginPath(); c.ellipse(11, -6, 7, 4, 0.2, 0, 7); c.fill(); c.fillStyle = '#2b3348'; c.fillRect(-40, -8, 12, 14); c.fillStyle = '#ff6a3d'; c.fillRect(-42, -5, 3, 8); c.restore();
    for (let i = 0; i < 26; i++) { c.fillStyle = ['#2a1a3e', '#4d3368', '#65447f'][i % 3]; const a = hash(i, 4) * 90 - 45; c.fillRect(x + a | 0, y - hash(i, 9) * 7 | 0, 4, 4); } LIGHTS.push({ x: x + 12, y: y - 20, r: 70, col: '#4ff0ff', a: 0.6 }, { x: x - 40, y: y - 6, r: 60, col: '#ff6a3d', a: 0.7, fl: 0.25 });
  },
  colossus(c, x, y) { // tête de colosse à demi enfouie
    const tex = hdTextures().brick; c.save(); c.beginPath(); c.moveTo(x - 46, y + 4); c.lineTo(x - 50, y - 50); c.quadraticCurveTo(x - 40, y - 98, x + 4, y - 100); c.quadraticCurveTo(x + 46, y - 96, x + 46, y - 46); c.lineTo(x + 40, y + 4); c.clip(); c.drawImage(tex, 0, 0, 100, 106, x - 52, y - 102, 100, 106);
    const gr = c.createLinearGradient(x - 50, 0, x + 48, 0); gr.addColorStop(0, 'rgba(255,220,230,0.2)'); gr.addColorStop(0.5, 'rgba(8,4,18,0.1)'); gr.addColorStop(1, 'rgba(8,4,18,0.8)'); c.fillStyle = gr; c.fillRect(x - 52, y - 102, 104, 108);
    c.fillStyle = '#140c1c'; c.fillRect(x - 36, y - 58, 26, 11); c.fillRect(x + 4, y - 58, 24, 11); c.fillRect(x - 26, y - 14, 44, 4); c.fillRect(x - 6, y - 46, 8, 20); c.fillStyle = 'rgba(255,220,220,0.3)'; c.fillRect(x - 38, y - 62, 30, 3); c.fillRect(x + 2, y - 62, 28, 3); c.fillStyle = '#ff8a3d'; c.fillRect(x - 27, y - 54, 8, 4); c.fillStyle = '#fff2b0'; c.fillRect(x - 25, y - 53, 4, 2); c.restore(); this.vines(c, x - 34, y - 92, 9); LIGHTS.push({ x: x - 23, y: y - 52, r: 60, col: '#ff8a3d', a: 0.8, fl: 0.15 });
  },
  machine(c, x, y) { const tex = hdTextures().metal; c.drawImage(tex, 0, 0, 64, 52, x - 32, y - 52, 64, 52); c.fillStyle = 'rgba(8,8,20,0.35)'; c.fillRect(x - 32, y - 52, 64, 52); c.fillStyle = '#0c0f1a'; c.fillRect(x - 24, y - 44, 28, 18); for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#1a6a8a' : '#4ff0ff'; c.fillRect(x - 22, y - 42 + i * 3, 6 + hash(i, x | 0) * 16, 1); } for (let i = 0; i < 3; i++) { c.fillStyle = ['#ff3d6a', '#ffb43d', '#7dff8a'][i]; c.fillRect(x + 10 + i * 6, y - 42, 3, 3); } c.strokeStyle = '#0c0f1a'; c.lineWidth = 7; c.beginPath(); c.moveTo(x + 20, y - 52); c.quadraticCurveTo(x + 22, y - 84, x + 60, y - 84); c.stroke(); c.strokeStyle = '#465270'; c.lineWidth = 5; c.stroke(); c.strokeStyle = '#8fa0c4'; c.lineWidth = 1; c.stroke(); LIGHTS.push({ x: x - 10, y: y - 36, r: 80, col: '#4ff0ff', a: 0.7, fl: 0.12 }); },
  gear(c, x, y, r) { c.fillStyle = '#1b2030'; for (let i = 0; i < 12; i++) { c.save(); c.translate(x, y); c.rotate(i * Math.PI / 6); c.fillRect(-4, -r - 5, 8, 9); c.restore(); } c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.strokeStyle = '#333c52'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, r - 3, 0, 7); c.stroke(); c.beginPath(); c.arc(x, y, r * 0.45, 0, 7); c.stroke(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.45, y + Math.sin(a) * r * 0.45); c.lineTo(x + Math.cos(a) * (r - 4), y + Math.sin(a) * (r - 4)); c.stroke(); } },
  pipe(c, x0, y, x1) { for (const [o, col] of [[0, '#0c0f1a'], [1, '#2b3348'], [2, '#617096'], [3, '#465270'], [5, '#222839'], [7, '#0c0f1a']]) { c.fillStyle = col; c.fillRect(x0, y + o, x1 - x0, o === 3 || o === 5 ? 2 : 1); } for (let x = x0 + 20; x < x1; x += 60) { c.fillStyle = '#0c0f1a'; c.fillRect(x, y - 2, 7, 12); c.fillStyle = '#617096'; c.fillRect(x + 1, y - 1, 2, 10); } },
  rubble(c, x, y, n = 8) { for (let i = 0; i < n; i++) { const w = 3 + hash(i, x | 0) * 8 | 0, X = x + (hash(x | 0, i) - 0.5) * n * 7 | 0; c.fillStyle = '#1c1424'; c.fillRect(X, y - w, w + 1, w); c.fillStyle = ['#4a3850', '#614b62', '#4d3368'][i % 3]; c.fillRect(X, y - w + 1, w, w - 1); c.fillStyle = '#9c8088'; c.fillRect(X, y - w + 1, w, 1); } },
};
function buildBack() { // murs de fond et accessoires du secteur 1
  LIGHTS = []; WATER = []; FALLS = []; TUFTS = [];
  backCvs.width = LW * T; backCvs.height = LH * T; bk = backCvs.getContext('2d'); const c = bk, tex = hdTextures(), G = 38 * T;
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) if (bgmap[y * LW + x]) {
    const m = x >= 226 ? 'bgMetal' : (x < 66 || vnoise(x / 9, y / 7, 999, 2) > 0.58) ? 'bgBrick' : 'bgRock';
    c.drawImage(tex[m], x * T % 256, y * T % 256, T, T, x * T, y * T, T, T);
  }
  // 1. zone d'atterrissage
  PR.pod(c, 4.6 * T, G); PR.tree(c, 12 * T, G, 86); PR.lamp(c, 22 * T, G); PR.tree(c, 29.5 * T, G, 118, 1.25); PR.column(c, 36 * T, G, 74); PR.column(c, 39.5 * T, G, 46); PR.rubble(c, 38 * T, G, 12); PR.lamp(c, 43.5 * T, G, 46); PR.colossus(c, 55.5 * T, G);
  PR.shroom(c, 17 * T, 33 * T, 9); PR.shroom(c, 17.8 * T, 33 * T, 6, '#ffb43d'); PR.shroom(c, 33 * T, G, 11);
  // 2. ascension
  PR.arch(c, 66 * T, G, 92, 96); PR.tree(c, 74.5 * T, G, 130, 1.2); PR.lamp(c, 80 * T, G, 50); PR.arch(c, 88 * T, G, 110, 150); PR.crystal(c, 93.5 * T, G, 1.2); PR.rubble(c, 84 * T, G, 9); PR.column(c, 78 * T, G, 60);
  // 3. crête
  for (const [x, h] of [[102, 62], [107, 84], [113, 50], [135, 78], [143, 92], [153, 58], [162, 80]]) PR.column(c, x * T, 14 * T, h); PR.lamp(c, 118 * T, 14 * T); PR.lamp(c, 147 * T, 14 * T); PR.tree(c, 125 * T, 14 * T, 70, 0.9); PR.tree(c, 158 * T, 14 * T, 84); PR.arch(c, 110 * T, 14 * T, 74, 70);
  // caverne
  for (const [x, L] of [[109, 46], [121, 70], [133, 40], [150, 34], [164, 90]]) PR.hang(c, x * T, 17 * T, L);
  PR.crystal(c, 106 * T, G, 1.5); PR.crystal(c, 118 * T, G, 1, '#c07bff'); PR.crystal(c, 137.5 * T, G, 1.6); PR.crystal(c, 152 * T, 26 * T, 1.1, '#c07bff'); PR.crystal(c, 166 * T, G, 1.4);
  for (const [x, h] of [[111, 10], [113, 16], [124, 12], [126, 20], [135, 12], [162, 15], [163.5, 9]]) PR.shroom(c, x * T, G, h, hash(x | 0, 1) > 0.5 ? '#ff7ad0' : '#7dffb0'); PR.column(c, 116 * T, G, 120); PR.column(c, 129 * T, G, 160); PR.machine(c, 145 * T, 26 * T);
  for (const x of [105, 114, 124, 138, 157]) PR.vines(c, x * T, 17 * T, 7);
  FALLS.push({ x: 104.6 * T, y0: 17 * T, y1: G, w: 13 }, { x: 128.6 * T, y0: 17 * T, y1: G, w: 18 }); LIGHTS.push({ x: 129 * T, y: 34 * T, r: 110, col: '#5ac8ff', a: 0.6 }, { x: 105 * T, y: 34 * T, r: 90, col: '#5ac8ff', a: 0.5 });
  WATER.push({ x0: 104 * T, x1: 140 * T, y: G });
  // 4. champ d'aiguilles
  PR.tree(c, 172 * T, G, 100, 1.1); PR.lamp(c, 176.5 * T, G); PR.arch(c, 187 * T, G, 96, 80); PR.machine(c, 193 * T, G); PR.gear(c, 202 * T, 33 * T, 26); PR.column(c, 209 * T, G, 90); PR.colossus(c, 215.5 * T, G); PR.lamp(c, 221 * T, G, 52); PR.rubble(c, 211 * T, G, 10); PR.crystal(c, 200.5 * T, G, 1);
  // 5. arène
  const X0 = ARENA * T; for (let i = 0; i < 4; i++) { const x = X0 + 40 + i * 100; c.fillStyle = '#0a0b14'; c.beginPath(); c.arc(x, 29.5 * T, 27, 0, 7); c.fill(); const gr = c.createRadialGradient(x, 29.5 * T, 2, x, 29.5 * T, 24); gr.addColorStop(0, '#ffb45a'); gr.addColorStop(0.6, '#a8442a'); gr.addColorStop(1, '#3a1420'); c.fillStyle = gr; c.beginPath(); c.arc(x, 29.5 * T, 23, 0, 7); c.fill(); c.strokeStyle = '#0a0b14'; c.lineWidth = 4; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - 25, 28 * T + k * 14); c.lineTo(x + 25, 28 * T + k * 14); c.stroke(); } LIGHTS.push({ x, y: 29.5 * T, r: 95, col: '#ff8a4a', a: 0.5, fl: 0.05 }); }
  PR.pipe(c, 226 * T, 25.6 * T, 255 * T); PR.pipe(c, 226 * T, 35.4 * T, 255 * T); PR.gear(c, X0 + 90, 33 * T, 34); PR.gear(c, X0 + 320, 33 * T, 40); PR.gear(c, X0 + 272, 35.6 * T, 20);
  // touffes d'herbe au premier plan
  for (let x = 0; x < 226; x++) for (let y = 1; y < LH; y++) if (tget(x, y) === ROCK && tget(x, y - 1) === EMPTY && matAt(x, y) === 'rock' && hash(x, y * 3) > 0.45) TUFTS.push([x * T + hash(y, x) * 10, y * T, 4 + hash(x, y) * 7]);
  for (const l of LIGHTS) l.ph = hash(l.x | 0, l.y | 0) * 7;
  for (const e of CHECKS) LIGHTS.push({ x: e.tx * T + 8, y: e.ty * T - 8, r: 70, col: '#4f8cff', a: 0.4, ph: 0 });
}
// --- plans de fond : 6 profondeurs
let BGHD = null;
function hdBackgrounds() {
  if (BGHD) return BGHD; const N = 800, HH = 330, L = [];
  const skyP = ['#0a0720', '#150c33', '#241246', '#3f1a5a', '#682a68', '#9c3f68', '#d1605c', '#f59358', '#ffc978'].map(rgb);
  const skyC = paint(W, H, (x, y) => { const v = Math.pow(y / 190, 1.25) + (vnoise(x / 60, y / 12, 99) - 0.5) * 0.13; return pick(skyP, clamp(v, 0, 0.999), x, y); });
  const c = skyC.getContext('2d'); for (let i = 0; i < 130; i++) { const y = hash(i, 2) * 95; c.fillStyle = `rgba(255,240,255,${0.25 + hash(i, 5) * 0.7})`; c.fillRect(hash(i, 1) * W | 0, y | 0, 1, 1); if (hash(i, 8) > 0.93) { c.fillStyle = 'rgba(200,220,255,0.5)'; c.fillRect((hash(i, 1) * W | 0) - 1, y | 0, 3, 1); c.fillRect(hash(i, 1) * W | 0, (y | 0) - 1, 1, 3); } }
  // géante annelée, avec bandes et terminateur
  const pp = ['#2a1240', '#5a2358', '#93406a', '#cc6a6e', '#f2a27a', '#ffd9a8'].map(rgb), pl = paint(180, 130, (x, y) => { const dx = x - 90, dy = y - 62, r = Math.hypot(dx, dy); if (r > 46) return null; const v = 0.62 - (dx * 0.5 + dy * 0.72) / 78 - Math.pow(r / 46, 6) * 0.3 + Math.sin(dy * 0.42 + dx * 0.05 + vnoise(x / 9, y / 4, 99) * 3) * 0.08; return pick(pp, clamp(v, 0, 0.99), x, y); });
  const pc = pl.getContext('2d'); for (let k = 0; k < 5; k++) { pc.strokeStyle = ['rgba(255,214,180,0.85)', 'rgba(210,140,150,0.6)', 'rgba(255,230,200,0.7)', 'rgba(150,90,130,0.5)', 'rgba(255,200,170,0.4)'][k]; pc.lineWidth = 1.6; pc.beginPath(); pc.ellipse(90, 62, 62 + k * 4, 11 + k * 1.1, -0.22, -0.25, Math.PI + 0.25); pc.stroke(); }
  const ridge = (base, waves, rough, sd) => x => base + waves.reduce((s, [k, a, p]) => s + Math.sin(x / N * 6.28318 * k + p) * a, 0) - Math.abs(vnoise(x / 20, 0, 40, sd) - 0.5) * rough - vnoise(x / 5, 1, 160, sd) * rough * 0.2;
  const hills = (f, cols, fog, depth, sd) => { const pal = cols.map(rgb), fg = rgb(fog); return paint(N, HH, (x, y) => { const t = f(x); if (y < t) return null; const d = (y - t) / depth, sl = clamp((f(x + 3) - f(x - 3)) * 0.05, -0.35, 0.35); const v = 0.62 + sl - d * 0.35 + (vnoise(x / 7 + y / 9, y / 13, 114, sd) - 0.5) * 0.65; const p = pick(pal, clamp(v, 0, 0.99), x, y), k = clamp(d * 0.75 + bay(x, y) * 0.1, 0, 0.85); return [p[0] + (fg[0] - p[0]) * k, p[1] + (fg[1] - p[1]) * k, p[2] + (fg[2] - p[2]) * k]; }); };
  // nuages
  const cl = paint(N, 120, (x, y) => { const v = vnoise(x / 50, y / 14, 16, 3) * 0.6 + vnoise(x / 20, y / 7, 40, 5) * 0.4 - Math.abs(y - 60) / 95; if (v < 0.27 + bay(x, y) * 0.05) return null; return v > 0.42 ? [255, 176, 140, 150] : v > 0.34 ? [214, 108, 120, 130] : [130, 60, 110, 110]; });
  L.push({ c: cl, f: 0.05, y: 60, fy: 0.02, drift: 4 });
  // montagnes et volcan
  const mt = ridge(122, [[2, 13, 1], [5, 8, 2]], 62, 11), vol = x => { const d = Math.abs(x - 560); return d < 150 ? Math.min(mt(x), 62 + Math.max(0, d - 15) * 0.72 + vnoise(x / 6, 3, 133, 2) * 5) : mt(x); };
  const m1 = hills(vol, ['#2b1546', '#44204f', '#6a2f5c', '#93466a'], '#a8506a', 170, 1), mc = m1.getContext('2d');
  for (const [o, sg] of [[-4, -0.35], [5, 0.3], [0, 0.05]]) { let x = 560 + o; for (let y = 64; y < 150; y++) { x += sg + (vnoise(y / 6, o + 9, 99) - 0.5) * 1.6; mc.fillStyle = y < 90 ? '#ffe08a' : y < 120 ? '#ff8a3d' : '#d1402e'; mc.fillRect(x | 0, y, y < 100 ? 3 : 2, 1); } }
  const vg = mc.createRadialGradient(560, 62, 2, 560, 62, 60); vg.addColorStop(0, 'rgba(255,170,80,0.75)'); vg.addColorStop(1, 'rgba(255,90,60,0)'); mc.fillStyle = vg; mc.fillRect(490, 0, 140, 125); L.push({ c: m1, f: 0.1, y: 20, fy: 0.04 });
  // cité en ruine
  const city = mkc(N, HH), cc = city.getContext('2d'); for (let i = 0; i < 34; i++) { const x = i * 24 + hash(i, 3) * 12 | 0, w = 12 + hash(i, 5) * 20 | 0, h = 26 + hash(i, 7) * 78 | 0, top = 190 - h; cc.fillStyle = i % 3 ? '#32174a' : '#3d1d52'; cc.fillRect(x, top, w, HH); cc.fillStyle = '#7a3a68'; cc.fillRect(x + w - 1, top, 1, h + 20); for (let k = 0; k < w; k++) { const b = hash(k >> 1, i) * 9 | 0; cc.clearRect(x + k, top, 1, b); } if (hash(i, 9) > 0.6) { cc.fillStyle = '#3d1d52'; cc.beginPath(); cc.arc(x + w / 2, top + 10, w * 0.7, Math.PI, 0); cc.fill(); cc.fillRect(x + w / 2 - 1, top - w * 0.7 - 6, 2, 20); } for (let k = 0; k < h / 9; k++) for (let q = 3; q < w - 3; q += 5) if (hash(i * 31 + k, q) > 0.8) { cc.fillStyle = hash(k, q) > 0.5 ? '#ffb45a' : '#ff7a6a'; cc.fillRect(x + q, top + 14 + k * 9, 2, 3); } }
  cc.fillStyle = 'rgba(168,80,106,0.35)'; cc.fillRect(0, 170, N, HH); L.push({ c: city, f: 0.18, y: 18, fy: 0.07 });
  L.push({ c: hills(ridge(178, [[3, 11, 4], [7, 5, 1]], 34, 7), ['#1f1038', '#2e1748', '#45215a', '#63306a'], '#4a2050', 130, 6), f: 0.28, y: 16, fy: 0.1 });
  // forêt luminescente
  const wood = hills(ridge(212, [[4, 7, 2], [9, 4, 5]], 12, 21), ['#140b28', '#1d1036', '#291745', '#371f52'], '#1a0e30', 90, 8), wc = wood.getContext('2d');
  for (let i = 0; i < 15; i++) { const x = 30 + i * 52 + hash(i, 2) * 18 | 0, h = 56 + hash(i, 4) * 62 | 0; wc.fillStyle = '#160c2a'; for (let j = 0; j < h; j++) wc.fillRect(x + Math.sin(j * 0.05 + i) * 5 - 2 | 0, 218 - j, 4 + (j < 10 ? (10 - j) / 2 : 0), 1); const tx = x + Math.sin(h * 0.05 + i) * 5 | 0; for (let k = 0; k < 6; k++) PR.blob(wc, tx + Math.cos(k * 1.3 + i) * 15 | 0, 218 - h + Math.sin(k * 2 + i) * 9 | 0, 9 + (hash(k, i) * 6 | 0), ['#160f33', '#1b2248', '#20405e', '#2c6a74'], 0.7); }
  L.push({ c: wood, f: 0.42, y: 8, fy: 0.16 });
  // premier plan flou
  const fr = mkc(1200, 120), fc = fr.getContext('2d'); fc.filter = 'blur(2.2px)'; fc.fillStyle = '#07040f'; for (let i = 0; i < 26; i++) { const x = i * 46 + hash(i, 6) * 26, h = 20 + hash(i, 8) * 46; for (let k = -4; k <= 4; k++) { fc.beginPath(); fc.moveTo(x + k * 2, 124); fc.quadraticCurveTo(x + k * 5, 120 - h, x + k * 11, 126 - h * (1 - Math.abs(k) * 0.09)); fc.lineTo(x + k * 2 + 5, 124); fc.fill(); } }
  const fog = paint(512, 80, (x, y) => { const v = (vnoise(x / 64, y / 26, 8, 1) * 0.65 + vnoise(x / 32, y / 13, 16, 2) * 0.35) * Math.sin(y / 80 * Math.PI); return [255, 255, 255, Math.max(0, v - 0.22) * 330 | 0]; });
  const tint = (src, col) => { const t = mkc(src.width, src.height), x = t.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, t.width, t.height); return t; };
  return BGHD = { sky: skyC, planet: pl, L, front: fr, fogA: tint(fog, '#c86a86'), fogB: tint(fog, '#5a8ad0') };
}
function tileX(ctx, c, off, y) { const w = c.width; let x = -(((off % w) + w) % w); for (; x < W; x += w) ctx.drawImage(c, Math.round(x), Math.round(y)); }
function drawBackgroundHD(cx, cy) {
  const B = hdBackgrounds(); g.drawImage(B.sky, 0, 0); g.drawImage(B.planet, Math.round(210 - cx * 0.012), Math.round(-6 + (400 - cy) * 0.015));
  B.L.forEach((l, i) => {
    tileX(g, l.c, cx * l.f + (l.drift || 0) * clock, l.y - 30 + (400 - cy) * l.fy);
    if (i === 1 || i === 3) { g.globalAlpha = 0.5; tileX(g, B.fogA, cx * (l.f + 0.04) + clock * (6 + i * 3), 112 + i * 12 + (400 - cy) * l.fy); g.globalAlpha = 1; }
  });
}

// ---------------------------------------------------------------- lumière dynamique (secteur 1)
const litCvs = mkc(W / 2, Math.ceil(H / 2)), lg = litCvs.getContext('2d'), shCvs = mkc(160, 160), shc = shCvs.getContext('2d'), reflCvs = mkc(W, 40), rfc = reflCvs.getContext('2d');
let ambCvs = null, dyn = [], lowQ = false, slowT = 0;
const sprites = new Map();
function lightSprite(col) { // halo précalculé par couleur
  let s = sprites.get(col); if (s) return s;
  s = mkc(64, 64); const c = s.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); sprites.set(col, s); return s;
}
function computeAmbient() { // la lumière du ciel se propage dans les cavernes et s'éteint dans la roche
  const v = new Float32Array(LW * LH), im = new ImageData(LW, LH);
  for (let y = 0; y < LH; y++) for (let x = 0; x < LW; x++) { const i = y * LW + x; if (!isSolid(map[i]) && !bgmap[i]) v[i] = 1; }
  for (let p = 0; p < 6; p++) for (let k = 0; k < LW * LH; k++) { const i = p % 2 ? LW * LH - 1 - k : k, x = i % LW, d = isSolid(map[i]) ? 0.62 : 0.88; const n = Math.max(x > 0 ? v[i - 1] : 0, x < LW - 1 ? v[i + 1] : 0, i >= LW ? v[i - LW] : 0, i < LW * (LH - 1) ? v[i + LW] : 0) * d; if (n > v[i]) v[i] = n; }
  for (let i = 0; i < LW * LH; i++) { const x = i % LW, s = isSolid(map[i]), a = x >= 226 ? [118, 102, 140] : [104, 98, 150], k = v[i]; const b = s ? [a[0] * 0.55, a[1] * 0.5, a[2] * 0.55] : a; im.data[i * 4] = b[0] + (240 - b[0]) * k; im.data[i * 4 + 1] = b[1] + (218 - b[1]) * k; im.data[i * 4 + 2] = b[2] + (238 - b[2]) * k; im.data[i * 4 + 3] = 255; }
  ambCvs = ambCvs || mkc(LW, LH); ambCvs.width = LW; ambCvs.height = LH; ambCvs.getContext('2d').putImageData(im, 0, 0);
}
// ombres portées : chaque face tournée vers la lampe projette un volume sombre, avec 9 px de matière éclairée
function carveShadows(c, lx, ly, r, sc) {
  const x0 = Math.floor((lx - r) / T), x1 = Math.floor((lx + r) / T), y0 = Math.floor((ly - r) / T), y1 = Math.floor((ly + r) / T);
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.beginPath();
  const quad = (ax, ay, bx, by) => { const f = v => v * sc + r * sc, k = 40; ax -= lx; ay -= ly; bx -= lx; by -= ly; c.moveTo(f(ax), f(ay)); c.lineTo(f(bx), f(by)); c.lineTo(f(bx * k), f(by * k)); c.lineTo(f(ax * k), f(ay * k)); c.closePath(); };
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    if (!isSolid(tget(x, y))) continue; const X = x * T, Y = y * T, n = 9;
    if (ly < Y && !isSolid(tget(x, y - 1))) quad(X, Y + n, X + T, Y + n); if (ly > Y + T && !isSolid(tget(x, y + 1))) quad(X, Y + T - n, X + T, Y + T - n);
    if (lx < X && !isSolid(tget(x - 1, y))) quad(X + n, Y, X + n, Y + T); if (lx > X + T && !isSolid(tget(x + 1, y))) quad(X + T - n, Y, X + T - n, Y + T);
  }
  c.fill('nonzero'); c.globalCompositeOperation = 'source-over';
}
function applyLight(cx, cy) {
  lg.globalCompositeOperation = 'source-over'; lg.globalAlpha = 1; lg.fillStyle = '#6a5a80'; lg.fillRect(0, 0, 200, 113); lg.imageSmoothingEnabled = true;
  lg.drawImage(ambCvs, cx / T, cy / T, W / T, litCvs.height * 2 / T, 0, 0, 200, litCvs.height); lg.globalCompositeOperation = 'lighter';
  for (const l of LIGHTS) {
    if (l.x + l.r < cx || l.x - l.r > cx + W || l.y + l.r < cy || l.y - l.r > cy + H) continue;
    if (!l.s) { const n = Math.ceil(l.r); l.s = mkc(n, n); const c = l.s.getContext('2d'); c.drawImage(lightSprite(l.col), 0, 0, n, n); carveShadows(c, l.x, l.y, l.r, 0.5); }
    lg.globalAlpha = l.a * (1 - (l.fl || 0) * (0.5 + 0.5 * Math.sin(clock * 9 + l.ph) * Math.sin(clock * 5.3 + l.ph * 2))); lg.drawImage(l.s, (l.x - l.r - cx) / 2, (l.y - l.r - cy) / 2);
  }
  gg.globalCompositeOperation = 'lighter';
  for (const l of LIGHTS) { if (Math.abs(l.x - cx - W / 2) > W / 2 + 40 || Math.abs(l.y - cy - H / 2) > H / 2 + 40) continue; const r = l.r * 0.36; gg.globalAlpha = l.a * 0.34; gg.drawImage(lightSprite(l.col), (l.x - r - cx) / 2, (l.y - r - cy) / 2, r, r); }
  gg.globalAlpha = 1; gg.globalCompositeOperation = 'source-over';
  dyn.sort((a, b) => b.r * b.a - a.r * a.a); let sh = lowQ ? 0 : 4;
  for (let i = 0; i < Math.min(dyn.length, 50); i++) {
    const d = dyn[i], n = Math.min(160, d.r); lg.globalAlpha = Math.min(1, d.a);
    if (sh > 0 && d.r >= 50) { sh--; shc.clearRect(0, 0, 160, 160); shc.drawImage(lightSprite(d.col), 0, 0, n, n); carveShadows(shc, d.x, d.y, n, 0.5); lg.drawImage(shCvs, 0, 0, n, n, (d.x - n - cx) / 2, (d.y - n - cy) / 2, n, n); }
    else lg.drawImage(lightSprite(d.col), (d.x - d.r - cx) / 2, (d.y - d.r - cy) / 2, d.r, d.r);
  }
  g.globalCompositeOperation = 'multiply'; g.imageSmoothingEnabled = true; g.drawImage(litCvs, 0, 0, W, litCvs.height * 2); g.globalCompositeOperation = 'source-over'; g.imageSmoothingEnabled = false;
}
function drawFalls(cx, cy) { // cascades
  for (const f of FALLS) { const x = Math.round(f.x - cx), y0 = Math.max(0, f.y0 - cy), y1 = Math.min(H, f.y1 - cy); if (x < -40 || x > W + 40 || y1 <= y0) continue;
    g.fillStyle = 'rgba(70,150,220,0.38)'; g.fillRect(x, y0, f.w, y1 - y0);
    for (let i = 0; i < f.w * 1.6; i++) { const sp = 150 + hash(i, 1) * 130, L = 10 + hash(i, 2) * 26, y = f.y0 + ((clock * sp + hash(i, 3) * 900) % (f.y1 - f.y0)) - cy; g.fillStyle = i % 3 ? 'rgba(150,215,255,0.5)' : 'rgba(240,252,255,0.75)'; g.fillRect(x + (hash(i, 4) * f.w | 0), y | 0, 1, Math.min(L, f.y1 - cy - y) | 0); }
    if (state === 'play' && Math.random() < 0.5) part(f.x + R(0, f.w), f.y1 - 2, R(-40, 40), R(-70, -15), 0.5, '#d9f4ff', 1.4, false, 220); }
}
function drawWater(cx, cy) { // sol mouillé : reflet ondulant de la scène
  if (lowQ) return;
  for (const w of WATER) { const x0 = Math.max(0, w.x0 - cx | 0), x1 = Math.min(W, w.x1 - cx | 0), y = w.y - cy; if (x1 <= x0 || y < 40 || y > H + 2) continue; const n = Math.min(26, H - y); rfc.clearRect(0, 0, W, 40); rfc.drawImage(buf, 0, y - 40, W, 40, 0, 0, W, 40);
    for (let j = 0; j < n; j++) { g.globalAlpha = 0.6 * (1 - j / 26); g.drawImage(reflCvs, x0, 39 - j, x1 - x0, 1, x0 + Math.round(Math.sin(clock * 3 + j * 0.7) * j * 0.09), y + j, x1 - x0, 1); }
    g.globalAlpha = 0.6; g.fillStyle = '#9fe6ff'; for (let i = 0; i < 26; i++) { const X = w.x0 + hash(i, 8) * (w.x1 - w.x0) + Math.sin(clock + i) * 6 - cx; if (X > x0 && X < x1 - 12) g.fillRect(X | 0, y + 1 + (i % 6) * 3, 4 + hash(i, 9) * 9 | 0, 1); } g.globalAlpha = 1; }
}
function drawFrontHD(cx, cy) { // herbes, brume et premier plan flou
  for (const [x, y, h] of TUFTS) { const X = x - cx; if (X < -8 || X > W + 8 || y - cy < 0 || y - cy > H + 10) continue; const near = Math.abs(P.x + 6 - x) < 12 && Math.abs(P.y + P.h - y) < 6 ? Math.sign(P.vx) * 3 : 0; for (let k = 0; k < 4; k++) for (let j = 0; j < h; j++) { g.fillStyle = j > h - 2 ? '#b6fff0' : k % 2 ? '#2aa595' : '#17736c'; g.fillRect(X + k * 2 + (Math.sin(clock * 2 + x + k) * 0.8 + (k - 1.5) * 0.5 + near) * (j / h) * (j / h) * 2 | 0, y - cy - j | 0, 1, 1); } }
}
function drawNearHD(cx, cy) {
  const B = hdBackgrounds(); g.globalAlpha = 0.16; tileX(g, B.fogB, cx * 1.1 + clock * 14, 34.4 * T - cy); g.globalAlpha = 1;
  if (cx < 100 * T || cx > 166 * T) if (!bossLocked) tileX(g, B.front, cx * 1.4, 38 * T - cy + 28);
}

// ---------------------------------------------------------------- monde
let P, cam, ents, pbul, ebul, parts, pops, mines, boss, checkpoint, banner, flash, shake, hitstop, time, score, shards, shardsTotal, secretsFound, state, stateT, best, bossLocked, novaFx;
let fails = 0, lastSec = -1; // échecs dans le secteur en cours, pour l'aide progressive
let sector = 0, winT = 0, runTime = 0, sectorSnap = null, selSector = 0, helpFrom = 'title';
best = +(localStorage.getItem('arcfall.best') || 0);
const DIFFS = [
  { name: 'FACILE', dmg: 0.6, lives: 5 },
  { name: 'NORMAL', dmg: 1, lives: 3 },
  { name: 'DIFFICILE', dmg: 1.4, lives: 2 },
];
const save = { unlocked: 0, diff: 1, mus: 7, sfx: 8, q: 0, assist: 1, map: 1, tuto: 1, tut: 0, bs: 1, ba: 1, btn: {} };
try { Object.assign(save, JSON.parse(localStorage.getItem('arcfall.save') || '{}')); } catch (e) { /* sauvegarde illisible : on repart de zéro */ }
save.unlocked = clamp(save.unlocked | 0, 0, LEVELS.length - 1); save.diff = clamp(save.diff | 0, 0, DIFFS.length - 1);
for (const [k, n] of [['mus', 10], ['sfx', 10], ['q', 2], ['assist', 1], ['map', 1], ['tuto', 1], ['tut', 255], ['bs', 3], ['ba', 2]]) save[k] = clamp(save[k] | 0, 0, n);
if (!save.btn || typeof save.btn !== 'object') save.btn = {};
selSector = save.unlocked;
function writeSave() { try { localStorage.setItem('arcfall.save', JSON.stringify(save)); } catch (e) { /* stockage indisponible */ } }

const WEAPONS = {
  spread: { name: 'ÉVENTAIL', col: '#ffb43d', short: 'S' },
  laser: { name: 'LANCE', col: '#4ff0ff', short: 'L' },
  bounce: { name: 'RICOCHET', col: '#a6ff4f', short: 'R' },
};
const WLIST = ['spread', 'laser', 'bounce'];

// nouvelle partie : à partir du secteur 1, ou d'un secteur déjà débloqué avec un équipement adapté
function startGame(sec) {
  score = 0; runTime = 0;
  P = makePlayer(0, 0);
  P.lives = DIFFS[save.diff].lives;
  if (sec > 0) { P.wl.spread = Math.min(3, 1 + sec); if (sec >= 2) P.wl.laser = 1; if (sec >= 3) P.wl.bounce = 1; P.novas = Math.min(5, 2 + sec); }
  startSector(sec);
  state = 'play';
}
function startSector(sec) {
  sector = sec; LV = LEVELS[sec]; applyTheme(LV.theme);
  buildLevel(); renderLevel(); resetMap(); if (sector !== lastSec) { fails = 0; lastSec = sector; }
  if (TH.hd) { if (!bk) buildBack(); computeAmbient(); }
  ents = []; pbul = []; ebul = []; parts = []; pops = []; mines = [];
  boss = null; bossLocked = false; banner = null; flash = 0; shake = 0; hitstop = 0; time = 0; shards = 0; secretsFound = 0; novaFx = 0; winT = 0;
  shardsTotal = 0;
  const mul = 1 + 0.25 * sec; // ennemis plus résistants secteur après secteur
  for (const s of SPAWNS) {
    const e = makeEnt(s.type, s.tx, s.ty, s); if (!e) continue;
    if (isEnemy(e)) e.hp = Math.ceil(e.hp * mul);
    ents.push(e);
    if (s.type === 'shard') shardsTotal++;
  }
  for (const c of CHECKS) ents.push({ type: 'check', x: c.tx * T + 2, y: (c.ty + 1) * T - 28, w: 12, h: 28, on: false, t: 0 });
  checkpoint = { x: 3 * T, y: 38 * T - 22 };
  Object.assign(P, { x: checkpoint.x, y: checkpoint.y, vx: 0, vy: 0, hp: P.maxhp, dead: false, inv: 2, rolled: false, crouch: false, w: 12, h: 22, rollE: 100, arc: false, face: 1, bonus: 0, record: false });
  sectorSnap = { score, lives: P.lives, wl: { ...P.wl }, weapon: P.weapon, novas: P.novas };
  cam = { x: 0, y: P.y - H / 2 };
  snapCam();
  Music.play(LV.song);
  showBanner(`SECTEUR ${sec + 1} — ${LV.name}`, 3, LV.tag);
}
function restartSector() {
  const s = sectorSnap; score = s.score;
  P = makePlayer(0, 0);
  Object.assign(P, { lives: s.lives, wl: { ...s.wl }, weapon: s.weapon, novas: s.novas });
  startSector(sector); state = 'play';
}
function nextSector() { startSector(sector + 1); state = 'play'; }
function continueRun() {
  P.lives = DIFFS[save.diff].lives + 1; P.dead = true; P.deadT = 0; score = Math.floor(score / 2);
  state = 'play'; respawn(); Music.play(bossLocked ? LV.bossSong : LV.song);
}
function resume() { state = 'play'; }
function openHelp(from) { helpFrom = from; state = 'help'; }
function openOpts(from) { helpFrom = from; state = 'opt'; }
function closeHelp() { const k = state === 'opt' ? 3 : 2; state = helpFrom; menuOf = state; menuSel = k; }
const isSub = () => state === 'help' || state === 'opt' || state === 'btns';
function goTitle() {
  state = 'title'; stateT = 0; AU.arc(false);
  selSector = Math.min(selSector, save.unlocked); applyTheme(LEVELS[selSector].theme);
  Music.play('title');
}
function quitGame() {
  if (NATIVE && NATIVE.quit) { try { NATIVE.quit(); return; } catch (e) { /* ancienne application sans « quit » */ } }
  state = 'bye'; stateT = 0; AU.arc(false); Music.play(null);
  try { window.close(); } catch (e) { /* l'onglet ne peut pas se fermer tout seul */ }
}
function sectorClear() {
  const last = sector === LEVELS.length - 1;
  const bonus = Math.max(0, Math.floor((600 - time) * 20)) + secretsFound * 3000 + (last ? Math.max(0, P.lives) * 2000 : 0);
  score += bonus; P.bonus = bonus; P.record = false; runTime += time;
  if (!last && save.unlocked < sector + 1) { save.unlocked = sector + 1; writeSave(); }
  if (score > best) { best = score; localStorage.setItem('arcfall.best', best); P.record = true; }
  state = 'win'; stateT = 0; Music.play('win');
}

// ---------------------------------------------------------------- menus
let menuSel = 0, menuOf = '';
function diffAdj(d) { save.diff = (save.diff + d + DIFFS.length) % DIFFS.length; writeSave(); }
function sectorAdj(d) { const n = clamp(selSector + d, 0, save.unlocked); if (n !== selSector) { selSector = n; applyTheme(LEVELS[n].theme); } }
function menuDef() {
  switch (state) {
    case 'title': return { y: 100, items: [
      { label: `JOUER — SECTEUR ${selSector + 1} : ${LEVELS[selSector].name}`, act: () => startGame(selSector), adj: save.unlocked > 0 ? sectorAdj : null },
      { label: `DIFFICULTÉ : ${DIFFS[save.diff].name}`, act: () => diffAdj(1), adj: diffAdj },
      { label: 'COMMANDES', act: () => openHelp('title') },
      { label: 'OPTIONS', act: () => openOpts('title') },
      { label: 'QUITTER', act: quitGame },
    ] };
    case 'pause': return { y: 82, items: [
      { label: 'REPRENDRE', act: resume },
      { label: 'RECOMMENCER LE SECTEUR', act: restartSector },
      { label: 'COMMANDES', act: () => openHelp('pause') },
      { label: 'OPTIONS', act: () => openOpts('pause') },
      { label: 'MENU PRINCIPAL', act: goTitle },
      { label: 'QUITTER LE JEU', act: quitGame },
    ] };
    case 'over': return stateT < 1 ? null : { y: 132, items: [
      { label: 'CONTINUER (score ÷ 2)', act: continueRun },
      { label: 'RECOMMENCER LE SECTEUR', act: restartSector },
      { label: 'MENU PRINCIPAL', act: goTitle },
    ] };
    case 'win': return stateT < 2.5 ? null : { y: 178, items: sector < LEVELS.length - 1 ? [
      { label: `SECTEUR ${sector + 2} : ${LEVELS[sector + 1].name}`, act: nextSector },
      { label: 'MENU PRINCIPAL', act: goTitle },
    ] : [{ label: 'RETOUR AU TITRE', act: goTitle }] };
    case 'opt': return optDef();
    case 'btns': return { y: 62, items: [{ label: 'TERMINÉ', act: () => { state = 'opt'; } }, { label: 'POSITIONS PAR DÉFAUT', act: () => { save.btn = {}; writeSave(); } }] };
    case 'help': return { y: 206, items: [{ label: 'RETOUR', act: closeHelp }] };
    case 'bye': return { y: 150, items: [{ label: 'RETOUR AU JEU', act: goTitle }] };
  }
  return null;
}
function menuHit(m, x, y) {
  if (Math.abs(x - W / 2) > 105) return -1;
  const i = Math.floor((y - m.y + 7) / 14);
  return i >= 0 && i < m.items.length ? i : -1;
}
function updateMenu() {
  if (menuOf !== state) { menuOf = state; menuSel = 0; }
  const click = touch.click || mouse.click; touch.click = mouse.click = null;
  if (state === 'pause' && (pressed.esc || pressed.roll || (pressed.pause && !pressed.enter))) { resume(); return; }
  if (state === 'btns' && pressed.esc) { state = 'opt'; return; }
  if (isSub() && (pressed.esc || pressed.roll)) { closeHelp(); return; }
  const m = menuDef(); if (!m) return;
  const n = m.items.length; menuSel = clamp(menuSel, 0, n - 1);
  if (pressed.up) { menuSel = (menuSel + n - 1) % n; AU.sfx.tink(); }
  if (pressed.down) { menuSel = (menuSel + 1) % n; AU.sfx.tink(); }
  const it = m.items[menuSel];
  if ((pressed.left || pressed.right) && it.adj) { it.adj(pressed.right ? 1 : -1); AU.sfx.tink(); }
  if (mouse.moved && !touch.on) { mouse.moved = false; const i = menuHit(m, mouse.x, mouse.y); if (i >= 0) menuSel = i; }
  if (click) {
    const i = menuHit(m, click.x, click.y); if (i < 0) return;
    menuSel = i; const item = m.items[i];
    AU.sfx.pickup();
    if (item.adj && Math.abs(click.x - W / 2) > 55) item.adj(click.x > W / 2 ? 1 : -1); else item.act();
    return;
  }
  if (pressed.jump || pressed.enter || pressed.fire) { AU.sfx.pickup(); it.act(); }
}
function drawMenu() {
  const m = menuDef(); if (!m) return;
  m.items.forEach((it, i) => {
    const y = m.y + i * 14, sel = i === menuSel;
    if (sel) {
      out.fillStyle = 'rgba(79,240,255,0.14)'; out.fillRect(OX + (W / 2 - 105) * S, OY + (y - 6) * S, 210 * S, 12 * S);
      out.fillStyle = '#4ff0ff'; out.fillRect(OX + (W / 2 - 105) * S, OY + (y - 6) * S, 2 * S, 12 * S);
    }
    txt(it.label, W / 2, y, 7, sel ? '#ffffff' : '#9fb0d0', 'center', sel ? '#4ff0ff' : null);
    if (it.adj) { txt('◀', W / 2 - 96, y, 7, sel ? '#ffd36b' : '#5a6a8a', 'center'); txt('▶', W / 2 + 96, y, 7, sel ? '#ffd36b' : '#5a6a8a', 'center'); }
  });
}

function makePlayer(x, y) {
  return { x, y, w: 12, h: 22, vx: 0, vy: 0, onGround: false, face: 1, hp: 100, maxhp: 100, lives: 3, inv: 2, coyote: 0, jbuf: 0, drop: 0,
    rolled: false, rollE: 100, crouch: false, weapon: 'spread', wl: { spread: 1, laser: 0, bounce: 0 }, fireCd: 0, novas: 2,
    arc: false, arcAng: 0, arcLen: 0, anim: 0, dead: false, deadT: 0, aimX: 1, aimY: 0, mineSpin: 0, landT: 0 };
}

function makeEnt(type, tx, ty, s) {
  const base = (w, h, o) => Object.assign({ type, w, h, x: tx * T + (T - w) / 2, y: (ty + 1) * T - h, vx: 0, vy: 0, hitT: 0, t: Math.random() * 10, alive: true }, o);
  switch (type) {
    case 'crawler': return base(14, 12, { hp: 4, dir: -1, score: 100, dmg: 15 });
    case 'drone': return base(14, 12, { hp: 3, score: 150, dmg: 12, hx: tx * T, hy: ty * T, shootT: R(1, 3) });
    case 'turret': return base(14, 12, { hp: 8, score: 250, dmg: 10, shootT: R(0.5, 2), ang: Math.PI });
    case 'hopper': return base(16, 14, { hp: 6, score: 200, dmg: 18, jt: R(0.5, 1.5), onGround: false });
    case 'pod': return base(16, 16, { hp: 3, score: 100, content: s.content, by: (ty + 1) * T - 16, dmg: 0 });
    case 'shard': return base(8, 8, { hp: 1, by: (ty + 1) * T - 12, dmg: 0 });
    case 'icicle': return base(8, 14, { hp: 1, score: 60, dmg: 15, y: ty * T, st: 'hang', sh: 0 });
    case 'bomber': return base(18, 13, { hp: 4, score: 200, dmg: 12, hx: tx * T, hy: (ty + 1) * T - 13, dir: 1, dropT: R(0.6, 1.6) });
  }
  return null;
}

// ---------------------------------------------------------------- physique
function moveBody(b, dt, oneway = true) {
  const res = { hx: false, hy: false, ceil: false };
  b.x += b.vx * dt;
  const y0 = Math.floor(b.y / T), y1 = Math.floor((b.y + b.h - 0.01) / T);
  if (b.vx > 0) {
    const tx = Math.floor((b.x + b.w - 0.01) / T);
    for (let ty = y0; ty <= y1; ty++) if (isSolid(tget(tx, ty))) { b.x = tx * T - b.w; res.hx = true; break; }
  } else if (b.vx < 0) {
    const tx = Math.floor(b.x / T);
    for (let ty = y0; ty <= y1; ty++) if (isSolid(tget(tx, ty))) { b.x = (tx + 1) * T; res.hx = true; break; }
  }
  const prevBottom = b.y + b.h;
  b.y += b.vy * dt;
  b.onGround = false;
  const x0 = Math.floor(b.x / T), x1 = Math.floor((b.x + b.w - 0.01) / T);
  if (b.vy > 0) {
    const ty = Math.floor((b.y + b.h - 0.01) / T);
    for (let tx = x0; tx <= x1; tx++) {
      const t = tget(tx, ty);
      if (isSolid(t) || (oneway && t === ONEWAY && prevBottom <= ty * T + 0.5 && !(b.drop > 0))) { b.y = ty * T - b.h; b.vy = 0; b.onGround = true; res.hy = true; break; }
    }
  } else if (b.vy < 0) {
    const ty = Math.floor(b.y / T);
    for (let tx = x0; tx <= x1; tx++) if (isSolid(tget(tx, ty))) { b.y = (ty + 1) * T; b.vy = 0; res.hy = true; res.ceil = true; break; }
  }
  return res;
}
function rectFree(x, y, w, h) {
  for (let ty = Math.floor(y / T); ty <= Math.floor((y + h - 0.01) / T); ty++)
    for (let tx = Math.floor(x / T); tx <= Math.floor((x + w - 0.01) / T); tx++) if (isSolid(tget(tx, ty))) return false;
  return true;
}
function solidPt(x, y) { return isSolid(tget(Math.floor(x / T), Math.floor(y / T))); }
function damageTile(tx, ty, d, quiet = false) {
  if (tget(tx, ty) !== BREAK) return false;
  const k = ty * LW + tx; const hp = (breakHP.get(k) ?? 6) - d; breakHP.set(k, hp);
  if (hp <= 0) {
    tset(tx, ty, EMPTY); redrawAround(tx, ty);
    for (let i = 0; i < 10; i++) part(tx * T + 8, ty * T + 8, R(-120, 120), R(-200, 40), R(0.4, 0.8), '#7a4a5a', 2, false, 600);
    if (!quiet) { AU.sfx.boom(false); addShake(3); }
    damageTile(tx, ty - 1, 99, true); // ce qui reposait dessus s'effondre aussi
  }
  return true;
}

// ---------------------------------------------------------------- effets
function part(x, y, vx, vy, life, col, size = 2, glowy = false, grav = 0) { if (parts.length < 900) parts.push({ x, y, vx, vy, life, max: life, col, size, glowy, grav }); }
function explode(x, y, n = 18, big = false) {
  for (let i = 0; i < n; i++) { const a = R(0, 6.28), s = R(30, big ? 260 : 160); part(x, y, Math.cos(a) * s, Math.sin(a) * s, R(0.25, 0.7), ['#fff2b0', '#ffb43d', '#ff6a3d', '#ff3d6a'][i % 4], R(2, 4), true, 0); }
  for (let i = 0; i < n / 2; i++) part(x, y, R(-100, 100), R(-220, -40), R(0.5, 1.1), '#3a2a4a', 2, false, 700);
  parts.push({ x, y, vx: 0, vy: 0, life: 0.25, max: 0.25, col: '#ffffff', size: big ? 40 : 18, glowy: true, ring: true, grav: 0 });
  AU.sfx.boom(big); addShake(big ? 8 : 3);
}
function spark(x, y, col = '#fff2b0', n = 5) { for (let i = 0; i < n; i++) { const a = R(0, 6.28), s = R(40, 140); part(x, y, Math.cos(a) * s, Math.sin(a) * s, R(0.1, 0.25), col, 1.5, true); } }
function popup(x, y, txt, col = '#fff') { pops.push({ x, y, txt, col, t: 1 }); }
function addShake(v) { shake = Math.min(14, shake + v); }
function showBanner(text, t = 2.5, sub = '') { banner = { text, sub, t, max: t }; }

// ---------------------------------------------------------------- joueur
function setHeight(p, h) {
  if (h === p.h) return true;
  const ny = p.y + p.h - h;
  if (h > p.h && !rectFree(p.x, ny, p.w, h)) return false;
  p.y = ny; p.h = h; return true;
}
function hurtPlayer(dmg, fromX) {
  const p = P; if (p.inv > 0 || p.dead || state !== 'play') return;
  if (p.rolled) dmg = Math.ceil(dmg * 0.5);
  dmg = Math.max(1, Math.round(dmg * DIFFS[save.diff].dmg * (save.assist ? Math.max(0.6, 1 - 0.1 * fails) : 1)));
  p.hp -= dmg; p.inv = 1.2; AU.sfx.hurt(); vibrate(60); addShake(5); hitstop = 0.06; flash = 0.15;
  p.vx = (p.x + p.w / 2 < fromX ? -1 : 1) * 170; p.vy = -280;
  for (let i = 0; i < 8; i++) part(p.x + 6, p.y + 10, R(-120, 120), R(-160, 20), 0.4, '#ff3d6a', 2, true);
  if (p.hp <= 0) killPlayer();
}
function killPlayer() {
  const p = P; p.dead = true; p.deadT = 2.2; p.hp = 0; AU.arc(false); vibrate(300);
  explode(p.x + 6, p.y + 10, 40, true);
  for (let i = 0; i < 24; i++) { const a = i / 24 * 6.28; part(p.x + 6, p.y + 10, Math.cos(a) * 180, Math.sin(a) * 180, 1, '#4ff0ff', 3, true); }
}
function respawn() {
  const p = P;
  p.lives--; fails++;
  if (p.lives < 0) { state = 'over'; stateT = 0; Music.play(null); return; }
  Object.assign(p, { x: checkpoint.x, y: checkpoint.y, vx: 0, vy: 0, hp: p.maxhp, dead: false, inv: 2.5, rolled: false, w: 12, h: 22, rollE: 100, arc: false });
  ebul.length = 0;
  if (boss && boss.alive && !(save.assist && fails > 2)) { boss.hp = Math.min(boss.max, boss.hp + boss.max * 0.15); }
  if (save.assist && fails >= 2) { p.novas = Math.max(p.novas, 1); popup(p.x + 6, p.y - 8, 'AIDE : DÉGÂTS RÉDUITS', '#7dff8a'); }
  snapCam();
}
function aimAngleFor(p) { return Math.atan2(inp.aimY, inp.aimX); }

function updatePlayer(dt) {
  const p = P;
  if (p.dead) { p.deadT -= dt; if (p.deadT <= 0) respawn(); return; }
  p.inv = Math.max(0, p.inv - dt); p.fireCd -= dt; p.drop -= dt; p.landT -= dt;

  // gyro (boule)
  if (pressed.roll) {
    if (!p.rolled && p.rollE > 15) { p.rolled = true; p.crouch = false; setHeight(p, 12); p.w = 12; AU.sfx.roll(); }
    else if (p.rolled) { if (setHeight(p, 22)) p.rolled = false; }
  }
  if (p.rolled) { p.rollE -= 18 * dt; if (p.rollE <= 0) { p.rollE = 0; if (setHeight(p, 22)) p.rolled = false; } }
  else p.rollE = Math.min(100, p.rollE + 16 * dt);

  // accroupi
  const wantCrouch = !p.rolled && p.onGround && inp.down && !inp.up;
  if (wantCrouch && !p.crouch) { setHeight(p, 15); p.crouch = true; }
  else if (!wantCrouch && p.crouch) { if (setHeight(p, 22)) p.crouch = false; }

  // arc électrique
  const wasArc = p.arc;
  p.arc = inp.arc && !p.rolled;
  const ta = aimAngleFor(p);
  if (p.arc) {
    if (!wasArc) { p.arcAng = ta; p.arcLen = 0; }
    let d = ta - p.arcAng; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const sp = (inp.free ? 14 : 4.5) * dt;
    p.arcAng += clamp(d, -sp, sp);
    p.arcLen = Math.min(150, p.arcLen + 900 * dt);
  }
  AU.arc(p.arc);

  // déplacement : accélération vive, freinage net, demi-tour instantané
  const maxSp = p.rolled ? 210 : 150;
  let target = inp.x * maxSp;
  if (p.crouch || (p.arc && p.onGround)) target = 0;
  let acc;
  const turning = target !== 0 && Math.sign(target) !== Math.sign(p.vx) && Math.abs(p.vx) > 20;
  if (p.onGround) acc = target === 0 ? 2800 : turning ? 4500 : 2600;
  else acc = target === 0 ? 700 : turning ? 2600 : 1900;
  // la glace glisse : on accélère et on freine beaucoup moins vite
  if (p.onGround && tget(Math.floor((p.x + p.w / 2) / T), Math.floor((p.y + p.h + 1) / T)) === ICE) acc *= target === 0 ? 0.1 : 0.32;
  p.vx = approach(p.vx, target, acc * dt);
  if (inp.free) { if (Math.abs(inp.aimX) > 0.15) p.face = Math.sign(inp.aimX); }
  else if (inp.x !== 0 && !p.arc) p.face = inp.x;

  // saut : coyote time, saut mémorisé, hauteur variable, flottement au sommet, chute plus franche
  p.coyote = p.onGround ? 0.12 : p.coyote - dt;
  p.jbuf = pressed.jump ? 0.14 : p.jbuf - dt;
  if (p.jbuf > 0 && p.coyote > 0) {
    const under = tget(Math.floor((p.x + p.w / 2) / T), Math.floor((p.y + p.h + 1) / T));
    if ((inp.down || p.crouch) && under === ONEWAY) { p.drop = 0.25; p.y += 2; if (p.crouch && setHeight(p, 22)) p.crouch = false; }
    else {
      if (p.crouch && setHeight(p, 22)) p.crouch = false;
      p.vy = p.rolled ? -380 : -480; p.jumping = true; p.jumpT = 0; AU.sfx.jump();
      for (let i = 0; i < 5; i++) part(p.x + 6, p.y + p.h, R(-60, 60), R(-30, 0), 0.3, '#9f8fbf', 2);
    }
    p.coyote = 0; p.jbuf = 0;
  }
  if (p.jumping && !inp.jump && p.vy < -100) { p.vy *= 0.45; p.jumping = false; } // relâcher = saut court, tout de suite
  let gm = 1;
  if (!p.onGround && inp.jump && Math.abs(p.vy) < 70) gm = 0.55;   // flottement au sommet
  else if (p.vy > 0) gm = 1.2;                                     // retombée plus nette
  p.vy = Math.min(p.vy + GRAV * gm * dt, 640);
  // correction de coin : la tête qui frôle un rebord glisse sur le côté au lieu de bloquer
  if (p.vy < 0) {
    const ny = p.y + p.vy * dt;
    if (!rectFree(p.x, ny, p.w, p.h)) for (const dx of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) {
      if (rectFree(p.x + dx, ny, p.w, p.h) && rectFree(p.x + dx, p.y, p.w, p.h)) { p.x += dx; break; }
    }
  }
  const wasGround = p.onGround, vyBefore = p.vy;
  const res = moveBody(p, dt);
  // aide au rebord : un saut un peu court qui touche l'arête d'une plateforme se hisse dessus
  if (res.hx && !p.onGround && p.vy > -120 && inp.x !== 0 && !p.rolled) {
    const dir = Math.sign(inp.x);
    for (let k = 1; k <= 7; k++) if (rectFree(p.x + dir * 2, p.y - k, p.w, p.h)) { p.y -= k; p.x += dir * 2; p.vy = Math.min(p.vy, 0); break; }
  }
  if (p.onGround) p.jumping = false;
  if (p.onGround && !wasGround) {
    p.landT = vyBefore > 300 ? 0.14 : 0.07;
    if (vyBefore > 300) for (let i = 0; i < 6; i++) part(p.x + 6, p.y + p.h, R(-80, 80), R(-40, 0), 0.3, '#9f8fbf', 2);
  }
  p.x = clamp(p.x, 0, LW * T - p.w);
  if (p.y > LH * T) { killPlayer(); return; }
  p.anim += Math.abs(p.vx) * dt * 0.09;
  p.t = (p.t || 0) + dt;
  if (p.onGround && Math.abs(p.vx) > 100 && Math.random() < 0.15) part(p.x + 6 - p.face * 4, p.y + p.h, -p.face * R(10, 40), R(-30, -5), 0.3, '#7a6a9a', 1.5);
  updateScarf(p, dt);
  if (p.rolled) p.mineSpin += p.vx * dt * 0.15;

  // pics et lave
  const fx0 = Math.floor((p.x + 2) / T), fx1 = Math.floor((p.x + p.w - 2) / T), fy = Math.floor((p.y + p.h - 4) / T);
  for (let tx = fx0; tx <= fx1; tx++) {
    const ht = tget(tx, fy);
    if (!isHazard(ht) || p.inv > 0) continue;
    if (ht === LAVA) {
      hurtPlayer(25, p.x + 6 - p.face); p.vy = -520;
      for (let i = 0; i < 14; i++) part(p.x + 6, p.y + p.h, R(-80, 80), R(-220, -60), 0.5, i % 2 ? '#ffb43d' : '#ff5a1a', 2, true, 500);
    } else { hurtPlayer(20, p.x + 6 - p.face); p.vy = -430; }
    break;
  }

  // tir
  p.aimX = inp.aimX; p.aimY = inp.aimY;
  if (inp.fire && !p.arc && p.fireCd <= 0) {
    if (p.rolled) {
      if (pressed.fire || p.fireCd < -0.25) { if (mines.length < 3) { mines.push({ x: p.x + 6, y: p.y + 6, vx: 0, vy: -60, t: 1.1, w: 6, h: 6 }); AU.sfx.shot(); } p.fireCd = 0.35; }
    } else fireWeapon(p);
  }
  if (pressed.swap) {
    const owned = WLIST.filter(w => p.wl[w] > 0);
    const i = owned.indexOf(p.weapon); p.weapon = owned[(i + 1) % owned.length];
    popup(p.x + 6, p.y - 6, WEAPONS[p.weapon].name, WEAPONS[p.weapon].col);
  }
  if (pressed.nova && p.novas > 0) doNova();
}
function gunOrigin(p) {
  const cx = p.x + p.w / 2, cy = p.y + (p.crouch ? 6 : 9);
  return [cx + p.aimX * 9, cy + p.aimY * 9];
}
function fireWeapon(p) {
  const lv = p.wl[p.weapon];
  const [ox, oy] = gunOrigin(p);
  const a = Math.atan2(p.aimY, p.aimX);
  const shot = (ang, sp, o) => pbul.push(Object.assign({ x: ox, y: oy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, life: 0.9, r: 2, dmg: 1, kind: p.weapon, hit: null }, o));
  if (p.weapon === 'spread') {
    const n = [3, 3, 5, 7][lv], spr = [0, 0.13, 0.2, 0.26][lv];
    for (let i = 0; i < n; i++) shot(a + (n === 1 ? 0 : (i / (n - 1) - 0.5) * 2 * spr), 400, { dmg: 1, life: 0.55 });
    p.fireCd = 0.15; AU.sfx.spread();
  } else if (p.weapon === 'laser') {
    const len = [0, 18, 26, 34][lv], dmg = [0, 3, 4, 5][lv];
    if (lv >= 3) { const nx = -Math.sin(a) * 4, ny = Math.cos(a) * 4; for (const s of [-1, 1]) pbul.push({ x: ox + nx * s, y: oy + ny * s, vx: Math.cos(a) * 580, vy: Math.sin(a) * 580, life: 0.7, r: 2, dmg, kind: 'laser', len, hit: new Set(), pierce: true }); }
    else shot(a, 580, { dmg, len, hit: new Set(), pierce: true, life: 0.7, r: lv >= 2 ? 3 : 2 });
    p.fireCd = 0.13; AU.sfx.laser();
  } else {
    const n = lv; for (let i = 0; i < n; i++) shot(a + (i - (n - 1) / 2) * 0.18, 320, { dmg: 3, bounces: 4, life: 2.2, r: 3 + (lv >= 3 ? 1 : 0), grav: 300 });
    p.fireCd = 0.24; AU.sfx.bounce();
  }
  for (let i = 0; i < 2; i++) part(ox, oy, Math.cos(a) * 60 + R(-30, 30), Math.sin(a) * 60 + R(-30, 30), 0.08, WEAPONS[p.weapon].col, 2, true);
}
function doNova() {
  P.novas--; AU.sfx.nova(); vibrate(200); flash = 0.5; addShake(12); novaFx = 1; hitstop = 0.1;
  ebul.length = 0;
  for (const e of ents) if (e.alive && isEnemy(e) && onScreen(e, 20)) damageEnt(e, 30);
  if (boss && boss.alive && boss.state !== 'intro') damageBoss(40);
}

// ---------------------------------------------------------------- ennemis
const isEnemy = e => ['crawler', 'drone', 'turret', 'hopper', 'wave', 'icicle', 'bomber'].includes(e.type);
function onScreen(e, m = 0) { return e.x + e.w > cam.x - m && e.x < cam.x + W + m && e.y + e.h > cam.y - m && e.y < cam.y + H + m; }
function damageEnt(e, d) {
  if (!e.alive) return;
  if (e.type === 'wave') return;
  e.hp -= d; e.hitT = 0.08;
  if (e.hp <= 0) {
    e.alive = false;
    if (e.type === 'pod') { openPod(e); return; }
    score += e.score; popup(e.x + e.w / 2, e.y, '' + e.score, '#ffd36b');
    explode(e.x + e.w / 2, e.y + e.h / 2, 16); hitstop = Math.max(hitstop, 0.03);
    if (Math.random() < 0.25) dropPickup(e.x + e.w / 2, e.y, 'shard');
  }
}
function openPod(e) {
  explode(e.x + 8, e.y + 8, 10); score += 100;
  dropPickup(e.x + 8, e.y + 4, e.content);
}
function dropPickup(x, y, kind) { ents.push({ type: 'pickup', kind, x: x - 6, y: y - 6, w: 12, h: 12, vx: R(-30, 30), vy: -180, t: 0, alive: true, cyc: 0, life: kind === 'shard' ? 8 : 9999 }); }
function shootAt(x, y, sp, spreadA = 0, dmg = 10) {
  const a = Math.atan2(P.y + 10 - y, P.x + 6 - x) + spreadA;
  ebul.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 3, dmg, life: 4 });
}
function updateEnt(e, dt) {
  e.t += dt; e.hitT = Math.max(0, e.hitT - dt);
  const px = P.x + 6, py = P.y + P.h / 2, ex = e.x + e.w / 2, ey = e.y + e.h / 2;
  const dist = Math.hypot(px - ex, py - ey);
  switch (e.type) {
    case 'crawler': {
      e.vx = e.dir * 42; e.vy = Math.min(e.vy + GRAV * dt, 600);
      const r = moveBody(e, dt);
      if (r.hx) e.dir *= -1;
      else if (e.onGround) { const ahead = e.dir > 0 ? e.x + e.w + 1 : e.x - 1; const t = tget(Math.floor(ahead / T), Math.floor((e.y + e.h + 2) / T)); if (!isSolid(t) && t !== ONEWAY) e.dir *= -1; }
      break;
    }
    case 'drone': {
      if (dist < 280) {
        const tx = px + Math.sin(e.t * 1.3) * 50, ty = py - 40 + Math.cos(e.t * 2.1) * 20;
        e.vx = approach(e.vx, clamp((tx - ex) * 1.2, -80, 80), 160 * dt); e.vy = approach(e.vy, clamp((ty - ey) * 1.2, -70, 70), 160 * dt);
        e.shootT -= dt; if (e.shootT <= 0 && dist < 200) { e.shootT = R(2.2, 3.4); shootAt(ex, ey, 110); AU.sfx.shot(); }
      } else { e.vx *= 0.95; e.vy = Math.sin(e.t * 2) * 15; }
      moveBody(e, dt, false);
      break;
    }
    case 'turret': {
      const ta = Math.atan2(py - ey, px - ex); e.ang = ta;
      if (dist < 230) { e.shootT -= dt; if (e.shootT <= 0) { e.shootT = 1.7; shootAt(ex, ey - 2, 140); AU.sfx.shot(); } }
      break;
    }
    case 'hopper': {
      e.vy = Math.min(e.vy + GRAV * dt, 600);
      if (e.onGround) { e.vx = approach(e.vx, 0, 600 * dt); e.jt -= dt; if (e.jt <= 0 && dist < 260) { e.jt = R(0.9, 1.6); e.vy = -R(330, 430); e.vx = Math.sign(px - ex) * R(70, 120); } }
      const r = moveBody(e, dt); if (r.hx) e.vx *= -1;
      break;
    }
    case 'wave': {
      e.x += e.vx * dt; e.life -= dt;
      if (Math.random() < 0.6) part(e.x + R(0, e.w), e.y + e.h, R(-20, 20), R(-140, -40), 0.35, '#ff8a3d', 2, true, 300);
      if (e.life <= 0 || solidPt(e.x + (e.vx > 0 ? e.w : 0), e.y + 4)) e.alive = false;
      break;
    }
    case 'icicle': {
      if (e.st === 'hang') { if (Math.abs(px - ex) < 30 && py > ey && py - ey < 170) { e.st = 'shake'; e.sh = 0.45; AU.sfx.tink(); } }
      else if (e.st === 'shake') { e.sh -= dt; if (e.sh <= 0) e.st = 'fall'; }
      else {
        e.vy = Math.min(e.vy + GRAV * dt, 700); e.y += e.vy * dt;
        if (solidPt(ex, e.y + e.h) || e.y > LH * T) {
          e.alive = false; AU.sfx.tink();
          for (let i = 0; i < 8; i++) part(ex, e.y + e.h, R(-90, 90), R(-160, -20), 0.4, '#bfe8ff', 2, false, 600);
        }
      }
      break;
    }
    case 'bomber': {
      if (dist < 300) e.dir = px > ex ? 1 : -1;
      else if (e.x > e.hx + 90) e.dir = -1; else if (e.x < e.hx - 90) e.dir = 1;
      e.vx = approach(e.vx, dist < 300 ? clamp((px - ex) * 1.5, -75, 75) : e.dir * 45, 220 * dt);
      e.vy = (e.hy + Math.sin(e.t * 1.7) * 8 - e.y) * 3;
      moveBody(e, dt, false);
      e.dropT -= dt;
      if (e.dropT <= 0 && Math.abs(px - ex) < 46 && py > ey) {
        e.dropT = 1.4; AU.sfx.shot();
        ebul.push({ x: ex, y: e.y + e.h, vx: e.vx * 0.5, vy: 40, grav: 520, r: 3, dmg: 14, life: 3, col: '#ffb43d' });
      }
      break;
    }
    case 'pod': { e.y = e.by + Math.sin(e.t * 2) * 3; break; }
    case 'shard': {
      e.y = e.by + Math.sin(e.t * 3 + e.x) * 2;
      if (Math.hypot(px - ex, py - ey) < 18) { e.alive = false; collectShard(ex, ey); }
      break;
    }
    case 'pickup': {
      e.t += dt; e.life -= dt; if (e.life <= 0) e.alive = false;
      e.vy = Math.min(e.vy + 700 * dt, 300); e.vx *= 0.97; moveBody(e, dt);
      if (e.kind === 'weapon') e.cyc = Math.floor(e.t / 1.4) % 3;
      if (e.kind === 'shard') { if (dist < 50) { e.x += (px - ex) * 6 * dt; e.y += (py - ey) * 6 * dt; } if (dist < 14) { e.alive = false; collectShard(ex, ey); } }
      else if (overlap(e, P) && !P.dead) { e.alive = false; applyPickup(e); }
      break;
    }
    case 'check': {
      if (!e.on && overlap(e, P)) {
        e.on = true; checkpoint = { x: e.x, y: e.y + e.h - 22 }; AU.sfx.check(); popup(e.x + 6, e.y - 4, 'BALISE ACTIVÉE', '#4ff0ff');
        P.hp = Math.min(P.maxhp, P.hp + 25);
        for (let i = 0; i < 20; i++) part(e.x + 6, e.y + 4, R(-80, 80), R(-160, -20), 0.6, '#4ff0ff', 2, true);
      }
      break;
    }
  }
  if (isEnemy(e) && !P.dead && overlap(e, P)) {
    if (P.rolled && e.type !== 'wave') { if (!e.rollHit || e.rollHit < e.t) { damageEnt(e, 3); e.rollHit = e.t + 0.25; spark(ex, ey); } if (e.type !== 'turret') hurtPlayer(Math.ceil(e.dmg * 0.5), ex); }
    else hurtPlayer(e.dmg, ex);
  }
}
function collectShard(x, y) {
  shards++; score += 50; AU.sfx.shard();
  for (let i = 0; i < 6; i++) part(x, y, R(-60, 60), R(-60, 60), 0.3, '#7ff6ff', 2, true);
  if (shards % 50 === 0) { P.lives++; popup(P.x + 6, P.y - 10, '+1 VIE !', '#ff8a3d'); AU.sfx.power(); }
}
function applyPickup(e) {
  const p = P;
  switch (e.kind) {
    case 'weapon': {
      const w = WLIST[e.cyc];
      if (p.weapon === w || p.wl[w] === 0) p.wl[w] = Math.min(3, p.wl[w] + 1);
      p.weapon = w; AU.sfx.power(); flash = 0.12;
      popup(p.x + 6, p.y - 8, `${WEAPONS[w].name} NIV ${p.wl[w]}`, WEAPONS[w].col);
      break;
    }
    case 'health': p.hp = Math.min(p.maxhp, p.hp + 50); AU.sfx.pickup(); popup(p.x + 6, p.y - 8, '+50 PV', '#7dff8a'); break;
    case 'nova': p.novas = Math.min(5, p.novas + 1); AU.sfx.pickup(); popup(p.x + 6, p.y - 8, '+1 NOVA', '#ffffff'); break;
    case 'life': p.lives++; AU.sfx.power(); popup(p.x + 6, p.y - 8, '+1 VIE !', '#ff8a3d'); break;
  }
  score += 250;
}

// ---------------------------------------------------------------- boss : le Gardien Hexacœur
function spawnBoss() {
  const B = LV.boss;
  boss = { x: (ARENA + 12) * T - 30, y: 18 * T, w: 60, h: 44, hp: B.hp, max: B.hp, t: 0, state: 'intro', st: 0, phase: 1, hitT: 0, alive: true, atk: 2, eyeA: 0, homeY: 27 * T, deathT: 0, vy: 0, nextAtk: 0 };
  if (B.giant) initGiant(boss);
  Music.play(LV.bossSong);
  showBanner(B.name, 3, B.sub);
}
function damageBoss(d, fromHand = false) {
  const b = boss; if (!b.alive || b.state === 'intro' || b.state === 'dying') return;
  if (b.giant && !fromHand) d = damageCoreGiant(d);
  b.hp -= d; if (!fromHand) b.hitT = 0.06;
  if (b.phase === 1 && b.hp < b.max * 0.5) { b.phase = 2; showBanner(LV.boss.hot, 1.6); AU.sfx.warn(); for (let i = 0; i < 3; i++) setTimeout(() => boss && explode(boss.x + R(0, 60), boss.y + R(0, 40), 10), i * 150); }
  if (b.hp <= 0) { b.hp = 0; b.state = 'dying'; b.st = 0; ebul.length = 0; for (const e of ents) if (e.type === 'drone' || e.type === 'wave') e.alive = false; Music.play(null); }
}
function updateBoss(dt) {
  if (boss.giant) return updateGiant(dt);
  const b = boss; b.t += dt; b.st += dt; b.hitT = Math.max(0, b.hitT - dt);
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  const px = P.x + 6, py = P.y + 10;
  b.eyeA = Math.atan2(py - cy, px - cx);
  const arenaL = ARENA * T, arenaR = (ARENA + 25) * T;
  const fast = b.phase === 2 ? 1.35 : 1;
  switch (b.state) {
    case 'intro':
      b.y += (b.homeY - b.y) * 2 * dt;
      if (b.st > 2.4) { b.state = 'float'; b.st = 0; }
      break;
    case 'float': {
      const tx = (arenaL + arenaR) / 2 + Math.sin(b.t * 0.7 * fast) * 120 - b.w / 2;
      const ty = b.homeY + Math.sin(b.t * 1.6) * 14;
      b.x += (tx - b.x) * 2.5 * dt; b.y += (ty - b.y) * 3 * dt;
      if (b.st > (b.phase === 2 ? 1.1 : 1.6)) {
        b.st = 0; b.atk++;
        const list = b.phase === 2 ? LV.boss.p2 : LV.boss.p1;
        b.state = list[b.atk % list.length]; b.n = 0; b.sub = 0;
        if (b.state === 'drones' && ents.filter(e => e.alive && e.type === 'drone').length >= 3) b.state = 'ring';
        if (b.state === 'slam') { b.tx = clamp(px - b.w / 2, arenaL + 4, arenaR - b.w - 4); AU.sfx.warn(); }
      }
      break;
    }
    case 'volley':
      b.sub -= dt;
      if (b.sub <= 0) {
        b.sub = 0.35 / fast; b.n++;
        for (const s of [-0.22, 0, 0.22]) shootAt(cx + Math.cos(b.eyeA) * 16, cy + Math.sin(b.eyeA) * 12, 150 * fast, s, 12);
        AU.sfx.shot();
        if (b.n >= (b.phase === 2 ? 4 : 3)) { b.state = 'float'; b.st = 0; }
      }
      break;
    case 'ring':
      b.sub -= dt;
      if (b.sub <= 0) {
        b.sub = 0.45; b.n++;
        const k = b.phase === 2 ? 16 : 12;
        for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2 + b.n * 0.2; ebul.push({ x: cx, y: cy, vx: Math.cos(a) * 105, vy: Math.sin(a) * 105, r: 3, dmg: 12, life: 4 }); }
        AU.sfx.laser();
        if (b.n >= 2) { b.state = 'float'; b.st = 0; }
      }
      break;
    case 'icefall': // pluie d'éclats depuis le plafond de l'arène
      b.sub -= dt;
      if (b.sub <= 0) {
        b.sub = 0.75 / fast; b.n++;
        const k = b.phase === 2 ? 8 : 6, off = R(0.1, 0.9);
        for (let i = 0; i < k; i++) ebul.push({ x: arenaL + (i + off) / k * (arenaR - arenaL), y: 25 * T + 3, vx: 0, vy: 20, grav: 420, r: 3, dmg: 12, life: 3, col: '#7fd8ff' });
        AU.sfx.tink();
        if (b.n >= 2) { b.state = 'float'; b.st = 0; }
      }
      break;
    case 'sweep': // éventail de tirs balayant le joueur
      b.sub -= dt;
      if (b.sub <= 0) {
        b.sub = 0.42 / fast; b.n++;
        for (let i = 0; i < 9; i++) { const a = b.eyeA + (i / 8 - 0.5) * 1.5 + (b.n % 2 ? 0.08 : -0.08); ebul.push({ x: cx, y: cy, vx: Math.cos(a) * 125 * fast, vy: Math.sin(a) * 125 * fast, r: 3, dmg: 12, life: 4 }); }
        AU.sfx.laser();
        if (b.n >= (b.phase === 2 ? 3 : 2)) { b.state = 'float'; b.st = 0; }
      }
      break;
    case 'drones':
      if (b.st > 0.4 && b.n < 2) {
        b.n++; const d = makeEnt('drone', 0, 0, {}); d.x = cx - 7 + (b.n === 1 ? -20 : 20); d.y = cy; d.hp = 2; d.score = 50; d.shootT = 3; ents.push(d);
        spark(d.x + 7, d.y + 6, '#ff3d6a', 10);
      }
      if (b.st > 1.2) { b.state = 'float'; b.st = 0; }
      break;
    case 'slam':
      if (b.sub === 0) {
        b.x += (b.tx - b.x) * 5 * dt; b.y += (b.homeY - 30 - b.y) * 4 * dt;
        if (b.st > 0.8) { b.sub = 1; b.vy = 0; }
      } else if (b.sub === 1) {
        b.vy += 1800 * dt; b.y += b.vy * dt;
        const floor = 38 * T - b.h;
        if (b.y >= floor) {
          b.y = floor; b.sub = 2; b.st = 0; AU.sfx.slam(); addShake(10); vibrate(120);
          for (const d of [-1, 1]) ents.push({ type: 'wave', x: cx - 9 + d * 30, y: 38 * T - 14, w: 18, h: 14, vx: d * 190 * fast, life: 3, alive: true, t: 0, hitT: 0, dmg: 20, hp: 1 });
          for (let i = 0; i < 20; i++) part(cx + R(-30, 30), 38 * T, R(-200, 200), R(-200, -40), 0.6, '#9f8fbf', 3, false, 600);
        }
      } else if (b.st > 0.7) { b.y += (b.homeY - b.y) * 3 * dt; if (b.st > 1.4) { b.state = 'float'; b.st = 0; } }
      break;
    case 'dying':
      if (Math.random() < 0.3) explode(b.x + R(0, b.w), b.y + R(0, b.h), 8);
      b.y += 15 * dt; flash = Math.max(flash, 0.05);
      if (b.st > 2.6) {
        explode(cx, cy, 80, true); flash = 1; addShake(14); b.alive = false;
        score += 10000; popup(cx, cy, '10000', '#ffd36b');
        winT = 1.8;
      }
      break;
  }
  if (b.alive && b.state !== 'dying' && b.state !== 'intro' && !P.dead && overlap({ x: b.x + 6, y: b.y + 6, w: b.w - 12, h: b.h - 10 }, P)) hurtPlayer(20, cx);
}
// ---------------------------------------------------------------- boss géant articulé (secteur 1) : torse, tête et deux poings destructibles
const SEG = 82; // longueur d'un segment de bras
function giantSprites() {
  if (giantSprites.s) return giantSprites.s;
  const metal = hdTextures().metal;
  const spr = (w, h, fn) => { const c = mkc(w, h), x = c.getContext('2d'); fn(x); const wh = mkc(w, h), y = wh.getContext('2d'); y.drawImage(c, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#fff'; y.fillRect(0, 0, w, h); return { c, wh, w, h }; };
  const plate = (x, pts, tint, o = {}) => {
    const path = () => { x.beginPath(); pts.forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); };
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), l = Math.min(...xs), r = Math.max(...xs), t = Math.min(...ys), b = Math.max(...ys);
    path(); x.save(); x.clip(); x.fillStyle = '#465270'; x.fillRect(l, t, r - l, b - t);
    x.globalAlpha = 0.55; x.drawImage(metal, o.u || 0, 0, Math.min(256, r - l + 1), Math.min(256, b - t + 1), l, t, r - l + 1, b - t + 1); x.globalAlpha = 1;
    x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(l, t, r - l, b - t); x.globalCompositeOperation = 'source-over';
    const gr = x.createLinearGradient(l, t, l + (r - l) * 0.35, b); gr.addColorStop(0, 'rgba(255,240,230,0.42)'); gr.addColorStop(0.35, 'rgba(255,240,230,0.04)'); gr.addColorStop(1, 'rgba(6,4,20,0.62)'); x.fillStyle = gr; x.fillRect(l, t, r - l, b - t); x.restore();
    path(); x.strokeStyle = '#0a0812'; x.lineWidth = 2; x.stroke();
    x.beginPath(); x.moveTo(pts[0][0] + 1.5, pts[0][1] + 1.5); x.lineTo(pts[1][0] - 1.5, pts[1][1] + 1.5); x.strokeStyle = 'rgba(255,245,235,0.7)'; x.lineWidth = 1; x.stroke();
  };
  const rust = '#ff9a78', steel = '#c8d2ff', dark = '#7a80a8';
  const mirror = (pts, w) => pts.map(([a, b]) => [w - a, b]).reverse();
  const s = {
    torso: spr(170, 136, x => { // centre du noyau en (85, 62)
      plate(x, [[60, 96], [110, 96], [100, 126], [85, 134], [70, 126]], dark); // bassin
      for (let i = 0; i < 4; i++) { x.fillStyle = '#0a0812'; x.fillRect(66 + i * 2, 100 + i * 7, 38 - i * 4, 2); }
      const L = [[14, 14], [70, 6], [62, 60], [66, 104], [40, 92], [20, 52]]; plate(x, L, steel); plate(x, mirror(L, 170), steel, { u: 64 });
      plate(x, [[58, 8], [112, 8], [106, 34], [64, 34]], rust); plate(x, [[64, 88], [106, 88], [100, 108], [70, 108]], rust);
      const R1 = [[18, 60], [38, 60], [48, 88], [34, 84]]; plate(x, R1, dark); plate(x, mirror(R1, 170), dark);
      x.fillStyle = '#0a0812'; x.beginPath(); x.arc(85, 62, 30, 0, 7); x.fill();
      x.strokeStyle = '#8fa0c4'; x.lineWidth = 4; x.beginPath(); x.arc(85, 62, 27, 0, 7); x.stroke(); x.strokeStyle = '#dfe8ff'; x.lineWidth = 1; x.beginPath(); x.arc(85, 62, 28.5, 3.3, 5.2); x.stroke();
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.26; x.fillStyle = '#12141f'; x.fillRect(84 + Math.cos(a) * 27 | 0, 61 + Math.sin(a) * 27 | 0, 2, 2); }
      for (const [a, b] of [[26, 24], [133, 24]]) for (let i = 0; i < 3; i++) { x.fillStyle = i % 2 ? '#1a1424' : '#ffb43d'; x.fillRect(a + i * 4, b, 4, 5); }
    }),
    head: spr(58, 42, x => {
      plate(x, [[2, 4], [12, 12], [12, 26], [4, 20]], rust); plate(x, [[46, 12], [56, 4], [54, 20], [46, 26]], rust);
      plate(x, [[14, 6], [44, 6], [50, 20], [44, 34], [36, 40], [22, 40], [14, 34], [8, 20]], steel); plate(x, [[24, 2], [34, 2], [32, 16], [26, 16]], rust);
      x.fillStyle = '#0a0812'; x.fillRect(12, 18, 34, 8); for (let i = 0; i < 4; i++) x.fillRect(22 + i * 4, 31, 2, 7);
    }),
    shoulder: spr(52, 46, x => { plate(x, [[6, 10], [30, 2], [48, 14], [50, 34], [30, 44], [4, 34]], rust); plate(x, [[12, 16], [30, 10], [42, 18], [42, 28], [28, 36], [12, 30]], steel); x.fillStyle = '#0a0812'; x.fillRect(20, 20, 14, 4); x.fillStyle = '#ffb43d'; x.fillRect(21, 21, 12, 2); }),
    arm: spr(SEG + 10, 24, x => { plate(x, [[4, 6], [SEG + 6, 7], [SEG + 6, 17], [4, 18]], dark); plate(x, [[16, 1], [SEG - 16, 1], [SEG - 10, 22], [10, 22]], steel, { u: 32 }); x.fillStyle = '#0a0812'; for (let i = 0; i < 4; i++) x.fillRect(26 + i * 9, 9, 5, 6); }),
    fore: spr(SEG + 10, 32, x => { plate(x, [[4, 11], [SEG + 6, 11], [SEG + 6, 21], [4, 21]], dark); plate(x, [[20, 3], [SEG - 2, 1], [SEG + 2, 30], [14, 27]], rust); plate(x, [[30, 8], [SEG - 12, 7], [SEG - 10, 18], [26, 17]], steel); x.fillStyle = '#ffb43d'; x.fillRect(34, 22, 26, 2); }),
    fist: spr(52, 46, x => {
      plate(x, [[8, 4], [44, 4], [50, 16], [46, 30], [6, 30], [2, 16]], steel); plate(x, [[14, 1], [38, 1], [36, 14], [16, 14]], rust);
      for (let i = 0; i < 4; i++) plate(x, [[4 + i * 11, 24], [14 + i * 11, 24], [13 + i * 11, 42], [6 + i * 11, 42]], i % 2 ? dark : steel);
      x.fillStyle = '#0a0812'; x.fillRect(20, 17, 12, 5); x.fillStyle = '#ff8a3d'; x.fillRect(21, 18, 10, 3);
    }),
  };
  return giantSprites.s = s;
}
function initGiant(b) {
  b.giant = true; b.homeY = 461; b.y = 290; b.open = 0; b.dir = 1; b.rest = 0;
  b.hands = [-1, 1].map(s => ({ s, hp: 90, max: 90, alive: true, hitT: 0, x: b.x + 30 + s * 120, y: 330, w: 44, h: 36, hurts: 0 }));
}
const handBox = h => ({ x: h.x - 22, y: h.y - 18, w: 44, h: 36 });
const coreHot = b => b.open > 0.5;
// cibles touchables du boss : [zone, dégâts, clé pour les tirs perçants]
function bossTargets() {
  const b = boss; if (!b || !b.alive) return [];
  const core = { box: b.giant ? { x: b.x + 6, y: b.y - 2, w: 48, h: 48 } : { x: b.x + 4, y: b.y + 4, w: b.w - 8, h: b.h - 8 }, key: b, hit: damageBoss };
  if (!b.giant) return [core];
  return b.hands.filter(h => h.alive).map(h => ({ box: handBox(h), key: h, hit: d => damageHand(h, d) })).concat(core);
}
function damageHand(h, d) {
  const b = boss; if (!h.alive || b.state === 'intro' || b.state === 'dying') return;
  h.hp -= d; h.hitT = 0.06;
  if (h.hp <= 0) {
    h.alive = false; score += 1500; popup(h.x, h.y - 20, 'BRAS DÉTRUIT  +1500', '#ffd36b'); explode(h.x, h.y, 50, true); hitstop = 0.12; vibrate(120);
    for (let i = 0; i < 26; i++) part(h.x + R(-20, 20), h.y + R(-16, 16), R(-180, 180), R(-320, -60), R(0.8, 1.6), ['#465270', '#8fa0c4', '#a86a5a'][i % 3], R(3, 6), false, 700);
    dropPickup(h.x, h.y, 'health'); if (b.cur === h) { b.cur = null; b.state = 'float'; b.st = 0; }
  }
  damageBoss(d * 0.5, true);
}
function damageCoreGiant(d) { return coreHot(boss) ? d : d * 0.35; }
function giantRest(b, rest) { b.state = 'float'; b.st = 0; b.cur = null; b.rest = rest; }
function updateGiant(dt) {
  const b = boss, cx = b.x + 30, cy = b.y + 22, px = P.x + 6, py = P.y + 10, aL = ARENA * T, aR = (ARENA + 25) * T, floor = 38 * T, fast = b.phase === 2 ? 1.25 : 1;
  b.t += dt; b.st += dt; b.hitT = Math.max(0, b.hitT - dt); b.eyeA = Math.atan2(py - cy, px - cx); b.rest = Math.max(0, b.rest - dt);
  const openT = ['volley', 'ring', 'beam'].includes(b.state) || b.rest > 0 || b.state === 'dying' ? 1 : 0; b.open += clamp(openT - b.open, -3 * dt, 3 * dt);
  let tx = (aL + aR) / 2 + Math.sin(b.t * 0.55 * fast) * 75, ty = b.homeY + Math.sin(b.t * 1.5) * 7;
  const alive = b.hands.filter(h => h.alive);
  switch (b.state) {
    case 'intro':
      tx = (aL + aR) / 2; ty = b.homeY; if (b.st > 1.1 && !b.roar) { b.roar = true; AU.sfx.slam(); addShake(10); }
      if (b.st > 2.6) { giantRest(b, 0); } break;
    case 'float':
      if (b.st > (b.phase === 2 ? 0.9 : 1.3) && b.rest <= 0) {
        b.atk++; const list = alive.length ? (b.phase === 2 ? ['sweep', 'beam', 'punch', 'mortar', 'ring', 'punch', 'drones'] : ['punch', 'volley', 'sweep', 'mortar', 'beam']) : ['beam', 'mortar', 'volley', 'ring', 'drones'];
        b.state = list[b.atk % list.length]; b.st = 0; b.n = 0; b.sub = 0; b.step = 0;
        if (b.state === 'drones' && ents.filter(e => e.alive && e.type === 'drone').length >= 3) b.state = 'volley';
        if (b.state === 'punch' || b.state === 'sweep') { b.cur = alive.slice().sort((m, n) => Math.abs(m.x - px) - Math.abs(n.x - px))[0]; AU.sfx.warn(); }
        if (b.state === 'beam') { b.dir = px > cx ? 1 : -1; if (Math.random() < 0.5) b.dir *= -1; b.ang = b.eyeA - b.dir * 0.5; AU.sfx.warn(); }
      } break;
    case 'punch': {
      const h = b.cur; if (!h) { giantRest(b, 0); break; } tx = clamp(px - h.s * 60, aL + 90, aR - 90);
      if (b.step === 0) { h.x += (clamp(px, aL + 26, aR - 26) - h.x) * Math.min(1, 7 * dt); h.y += (446 - h.y) * Math.min(1, 7 * dt); if (b.st > 0.75 / fast) { b.step = 1; b.st = 0; } }
      else if (b.step === 1) { h.x += Math.sin(b.t * 70) * 0.8; if (b.st > 0.28) { b.step = 2; b.vy = 100; } }
      else if (b.step === 2) {
        b.vy += 2600 * dt; h.y += b.vy * dt; h.hurts = 22;
        if (h.y >= floor - 18) {
          h.y = floor - 18; h.hurts = 0; b.step = 3; b.st = 0; b.n++; AU.sfx.slam(); addShake(10); vibrate(100);
          for (const d of [-1, 1]) ents.push({ type: 'wave', x: h.x - 9 + d * 30, y: floor - 14, w: 18, h: 14, vx: d * 170 * fast, life: 1.1 * fast, alive: true, t: 0, hitT: 0, dmg: 16, hp: 1 });
          for (let i = 0; i < 24; i++) part(h.x + R(-26, 26), floor, R(-200, 200), R(-220, -40), 0.7, i % 3 ? '#8fa0c4' : '#ffb43d', 3, i % 3 === 0, 600);
        }
      } else if (b.st > 0.75) { b.step = 0; b.st = 0; if (b.n >= (b.phase === 2 ? 3 : 2)) giantRest(b, 0); }
      break;
    }
    case 'sweep': {
      const h = b.cur; if (!h) { giantRest(b, 0); break; } const from = h.s < 0 ? aL + 26 : aR - 26; tx = clamp(h.x - h.s * 60, aL + 90, aR - 90);
      if (b.step === 0) { h.x += (from - h.x) * Math.min(1, 6 * dt); h.y += (floor - 18 - h.y) * Math.min(1, 6 * dt); if (Math.random() < 0.4) part(h.x + R(-20, 20), floor, R(-30, 30), R(-90, -20), 0.4, '#ffb43d', 2, true, 200); if (b.st > 1) { b.step = 1; b.st = 0; AU.sfx.roll(); } }
      else { h.hurts = 20; h.y = floor - 18; h.x -= h.s * 215 * fast * dt; for (let i = 0; i < 2; i++) part(h.x + h.s * 20, floor - 2, h.s * R(40, 160), R(-140, -20), 0.4, '#ffb43d', 2, true, 400); if (h.s < 0 ? h.x > aR - 26 : h.x < aL + 26) { h.hurts = 0; addShake(6); AU.sfx.slam(); giantRest(b, 0); } }
      break;
    }
    case 'volley':
      b.sub -= dt; if (b.st > 0.4 && b.sub <= 0) { b.sub = 0.38 / fast; b.n++; for (const s of [-0.24, 0, 0.24]) shootAt(cx + Math.cos(b.eyeA) * 18, cy + Math.sin(b.eyeA) * 18, 145 * fast, s, 12); AU.sfx.shot(); if (b.n >= (b.phase === 2 ? 5 : 4)) giantRest(b, 1.6); } break;
    case 'ring':
      b.sub -= dt; if (b.st > 0.4 && b.sub <= 0) { b.sub = 0.5; b.n++; for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832 + b.n * 0.22; ebul.push({ x: cx, y: cy, vx: Math.cos(a) * 100, vy: Math.sin(a) * 100, r: 3, dmg: 12, life: 4 }); } AU.sfx.laser(); if (b.n >= 3) giantRest(b, 1.6); } break;
    case 'mortar':
      b.sub -= dt; if (b.sub <= 0) { b.sub = 0.2; b.n++; const s = b.n % 2 ? 1 : -1, x = cx + s * 66, y = cy - 28; ebul.push({ x, y, vx: clamp((px + R(-60, 60) - x) / 1.2, -220, 220), vy: -110, grav: 420, r: 4, dmg: 13, life: 4, col: '#ffb43d' }); AU.sfx.shot(); for (let i = 0; i < 5; i++) part(x, y - 6, R(-40, 40), R(-60, -10), 0.4, '#c9b0c0', 3); if (b.n >= (b.phase === 2 ? 9 : 6)) giantRest(b, 0); } break;
    case 'drones':
      if (b.st > 0.4 && b.n < 2) { b.n++; const d = makeEnt('drone', 0, 0, {}); d.x = cx - 7 + (b.n === 1 ? -66 : 66); d.y = cy - 20; d.hp = 2; d.score = 50; d.shootT = 3; ents.push(d); spark(d.x + 7, d.y + 6, '#ff3d6a', 10); } if (b.st > 1.1) giantRest(b, 0.8); break;
    case 'beam': {
      tx = cx; const CH = 1.05, DUR = 1.4;
      if (b.st < CH) { if (Math.random() < 0.7) { const a = R(0, 6.28); part(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44, -Math.cos(a) * 110, -Math.sin(a) * 110, 0.36, '#ffd36b', 2, true); } }
      else {
        if (!b.step) { b.step = 1; AU.sfx.nova(); addShake(6); } b.ang += b.dir * 0.8 * fast * dt; addShake(0.6);
        const ca = Math.cos(b.ang), sa = Math.sin(b.ang); let l = 20; while (l < 460 && !solidPt(cx + ca * l, cy + sa * l)) l += 4; b.len = l;
        const dx = px - cx, dy = P.y + P.h / 2 - cy, along = dx * ca + dy * sa; if (along > 0 && along < l + 8 && Math.abs(dy * ca - dx * sa) < 13) hurtPlayer(18, cx);
        for (let i = 0; i < 3; i++) part(cx + ca * l, cy + sa * l, R(-120, 120), R(-160, 0), 0.4, i ? '#ff8a3d' : '#fff2b0', 2, true, 300);
        if (b.st > CH + DUR) giantRest(b, 2);
      } break;
    }
    case 'dying':
      tx = cx; ty = b.y + 40; if (Math.random() < 0.35) explode(cx + R(-80, 80), cy + R(-50, 60), 9); for (const h of b.hands) if (h.alive && b.st > 0.6 + (h.s > 0 ? 0.7 : 0)) { h.alive = false; explode(h.x, h.y, 40, true); }
      flash = Math.max(flash, 0.04);
      if (b.st > 3) { for (let i = 0; i < 6; i++) explode(cx + R(-70, 70), cy + R(-50, 50), 30, i === 0); for (let i = 0; i < 90; i++) part(cx + R(-70, 70), cy + R(-50, 50), R(-280, 280), R(-420, -40), R(0.9, 2), ['#465270', '#8fa0c4', '#a86a5a', '#ffb43d'][i % 4], R(3, 7), i % 4 === 3, 700); flash = 1; addShake(14); b.alive = false; score += 10000; popup(cx, cy, '10000', '#ffd36b'); winT = 2.2; } break;
  }
  b.x += (tx - 30 - b.x) * Math.min(1, 2.6 * dt); b.y += (ty - b.y) * Math.min(1, 2.4 * dt);
  for (const h of b.hands) {
    h.hitT = Math.max(0, h.hitT - dt);
    if (h !== b.cur) { h.hurts = 0; h.x += (clamp(b.x + 30 + h.s * 112, aL + 24, aR - 24) - h.x) * Math.min(1, 4 * dt); h.y += (b.y + 22 + 62 + Math.sin(b.t * 1.8 + h.s) * 8 - h.y) * Math.min(1, 4 * dt); }
    if (h.alive && h.hurts && !P.dead && overlap(handBox(h), P)) hurtPlayer(h.hurts, h.x);
  }
  if (b.state !== 'dying' && b.state !== 'intro' && b.alive && !P.dead && overlap({ x: b.x + 8, y: b.y, w: 44, h: 44 }, P)) hurtPlayer(18, b.x + 30);
}
function drawGiant(cx, cy) {
  const b = boss, S0 = giantSprites(), hot = b.phase === 2, eye = hot ? '#ff3d6a' : '#ff8a3d', X = b.x + 30, Y = b.y + 22, jx = b.state === 'dying' ? R(-2, 2) : 0;
  const put = (s, x, y, wh, a = 0, sx = 1) => { g.save(); g.translate(Math.round(x - cx + jx), Math.round(y - cy)); if (a) g.rotate(a); if (sx !== 1) g.scale(sx, 1); g.drawImage(wh ? s.wh : s.c, -s.w / 2, -s.h / 2); g.restore(); };
  const bw = b.hitT > 0.035;
  // câbles et rail au plafond
  for (const o of [-46, -16, 16, 46]) { g.strokeStyle = '#0a0812'; g.lineWidth = 5; g.beginPath(); g.moveTo(X + o * 1.5 - cx, 398 - cy); g.quadraticCurveTo(X + o * 1.6 - cx, Y - 70 - cy, X + o - cx, Y - 44 - cy); g.stroke(); g.strokeStyle = '#4a5270'; g.lineWidth = 2; g.stroke(); }
  // bras : cinématique inverse, le coude part vers l'extérieur
  for (const h of b.hands) {
    const sx = X + h.s * 68, sy = Y - 30;
    if (h.alive) {
      const dx = h.x - sx, dy = h.y - 10 - sy, d = Math.max(8, Math.hypot(dx, dy)), L = Math.max(SEG, d / 2 + 1), a = Math.atan2(dy, dx), off = Math.acos(clamp(d / 2 / L, -1, 1)) * -h.s, k = L / SEG;
      const ex = sx + Math.cos(a + off) * L, ey = Math.max(sy - 6, sy + Math.sin(a + off) * L), a1 = Math.atan2(ey - sy, ex - sx), a2 = Math.atan2(h.y - 10 - ey, h.x - ex), l1 = Math.hypot(ex - sx, ey - sy), l2 = Math.hypot(h.x - ex, h.y - 10 - ey);
      put(S0.arm, (sx + ex) / 2, (sy + ey) / 2, h.hitT > 0.035, a1, l1 / SEG); put(S0.fore, (ex + h.x) / 2, (ey + h.y - 10) / 2, h.hitT > 0.035, a2, l2 / SEG);
      g.fillStyle = '#0a0812'; g.beginPath(); g.arc(ex - cx, ey - cy, 10, 0, 7); g.fill(); g.fillStyle = '#8fa0c4'; g.beginPath(); g.arc(ex - cx, ey - cy, 7, 0, 7); g.fill(); g.fillStyle = eye; g.beginPath(); g.arc(ex - cx, ey - cy, 3, 0, 7); g.fill(); glowAt(ex, ey, 22, eye, 0.6);
    } else { if (Math.random() < 0.3) part(sx + h.s * 14, sy + 6, h.s * R(10, 90), R(-60, 40), 0.4, '#ffd36b', 2, true, 400); glowAt(sx + h.s * 14, sy + 4, 26, '#ff6a3d', 0.4 + Math.random() * 0.4); }
  }
  put(S0.torso, X, Y + 6, bw);
  // noyau et volets
  if (!bw) {
    const pul = 0.7 + 0.3 * Math.sin(b.t * 7), ox = X - cx + jx, oy = Y - cy; g.fillStyle = '#2a0a14'; g.beginPath(); g.arc(ox, oy, 24, 0, 7); g.fill();
    const gr = g.createRadialGradient(ox, oy, 1, ox, oy, 20); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.35, hot ? '#ff8aa0' : '#ffd36b'); gr.addColorStop(1, hot ? '#a0103a' : '#c0401a'); g.fillStyle = gr; g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + b.t * 0.8; g.lineTo(ox + Math.cos(a) * 18, oy + Math.sin(a) * 18); } g.fill();
    g.save(); g.beginPath(); g.arc(ox, oy, 24, 0, 7); g.clip(); const op = b.open * 24;
    for (const s of [-1, 1]) { const y0 = s < 0 ? oy - 24 - op : oy + op; g.fillStyle = '#333c52'; g.fillRect(ox - 24, y0, 48, 24); g.fillStyle = '#617096'; for (let i = 0; i < 3; i++) g.fillRect(ox - 24, y0 + 3 + i * 8, 48, 2); g.fillStyle = '#ffb43d'; for (let i = 0; i < 6; i++) g.fillRect(ox - 22 + i * 8, s < 0 ? y0 + 21 : y0, 4, 3); }
    g.restore(); glowAt(X, Y, 40 + b.open * 60, eye, (0.35 + b.open * 0.5) * pul);
  }
  for (const s of [-1, 1]) put(S0.shoulder, X + s * 68, Y - 32, bw, 0, s);
  // tête : la visière suit le joueur
  const hx = X + clamp((P.x - X) * 0.03, -5, 5), hy = Y - 48 + Math.sin(b.t * 2) * 1.5; put(S0.head, hx, hy, bw);
  g.fillStyle = eye; const vx = Math.cos(b.eyeA) * 8; g.fillRect(Math.round(hx - cx + vx - 7), Math.round(hy - cy - 1), 14, 4); g.fillStyle = '#fff2b0'; g.fillRect(Math.round(hx - cx + vx - 3), Math.round(hy - cy), 6, 2); glowAt(hx + vx, hy + 1, 40, eye, 0.9);
  for (const h of b.hands) if (h.alive) {
    put(S0.fist, h.x, h.y - 2, h.hitT > 0.035); glowAt(h.x, h.y, 26, eye, h.hurts ? 1 : 0.4);
    if (h.hp < h.max) { g.fillStyle = '#0a0812'; g.fillRect(h.x - 17 - cx | 0, h.y - 32 - cy | 0, 34, 4); g.fillStyle = '#ffb43d'; g.fillRect((h.x - 16 - cx | 0), h.y - 31 - cy | 0, 32 * h.hp / h.max, 2); }
  }
  // annonces des attaques
  const blink = Math.floor(clock * 12) % 2;
  if (b.state === 'punch' && b.cur && b.step < 2) { g.fillStyle = `rgba(255,61,106,${blink ? 0.35 : 0.15})`; g.fillRect(b.cur.x - 24 - cx, b.cur.y + 18 - cy, 48, 38 * T - b.cur.y - 18); g.fillStyle = '#ff3d6a'; g.fillRect(b.cur.x - 24 - cx, 38 * T - 2 - cy, 48, 2); }
  if (b.state === 'sweep' && b.cur && b.step === 0) { g.fillStyle = `rgba(255,61,106,${blink ? 0.32 : 0.12})`; g.fillRect(ARENA * T - cx, 38 * T - 34 - cy, 25 * T, 34); }
  if (b.state === 'beam') {
    const ca = Math.cos(b.ang), sa = Math.sin(b.ang), x0 = X + ca * 16, y0 = Y + sa * 16;
    const ln = (l, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0 - cx, y0 - cy); g.lineTo(X + ca * l - cx, Y + sa * l - cy); g.stroke(); };
    if (b.st < 1.05) { ln(300, 1, blink ? '#ff3d6a' : '#ffd36b'); glowAt(X, Y, 60 + b.st * 60, '#ffd36b', b.st); }
    else { const l = b.len || 200, w = 12 + Math.sin(clock * 60) * 2; ln(l, w + 6, 'rgba(255,90,40,0.55)'); ln(l, w, '#ffb43d'); ln(l, w * 0.45, '#fffbe0'); for (let q = 20; q < l; q += 26) glowAt(X + ca * q, Y + sa * q, 64, '#ff8a3d', 0.55); glowAt(X + ca * l, Y + sa * l, 90, '#ffd36b', 1); }
  }
}

// ---------------------------------------------------------------- ennemis en pixel art
const ENP = { k: '#120b1c', p: '#4a2068', v: '#7a3aa0', l: '#c088ec', r: '#ff3d6a', y: '#ffd36b', s: '#333c52', m: '#617096', h: '#a9b8e0', w: '#ffffff', g: '#1f6a48', G: '#3fae6a', L: '#b6ff9f', o: '#ff8a3d' };
const mkSpr = rows => { const mk = (flip, wh) => { const c = mkc(rows[0].length, rows.length), x = c.getContext('2d'); rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ENP[ch]) { x.fillStyle = wh ? '#fff' : ENP[ch]; x.fillRect(flip ? r.length - 1 - i : i, j, 1, 1); } })); return c; }; return { R: mk(0, 0), L: mk(1, 0), W: mk(0, 1), WL: mk(1, 1) }; };
const ENS = {
  crawler: mkSpr(['......kkkkkk......', '....kkvvllllkk....', '...kvvpvvlllvvk...', '..kvvpvvkvvllvvk..', '.kvppvvvkvvvlvvvk.', '.kvpvvvpkpvvvvvvkk', 'kvppvvppkppvvvkrrk', 'kvpppvppkpppvkrywk', 'kkpppppkkkppppkrrk', '.kkkkkkkkkkkkkkkk.']),
  drone: mkSpr(['.....kkkkkkkk.....', '...kkhhhhhhmmkk...', '..khhwwhhmmmmssk..', '.kmhhhmmmmmmmsssk.', 'kmmkkkkkkkkkkkkssk', 'kmkrrrrrrryywrrksk', 'kmkkkkkkkkkkkkkksk', '.kmmmmmmssssssssk.', '..kksssssssssskk..', '....kkkoookkk.....']),
  hopper: mkSpr(['...kkk......kkk...', '..kGLGk....kGLGk..', '..kLrLkkkkkkLrLk..', '..kGLGGGGGGGGLGk..', '.kGGGGLLLLGGGGGGk.', '.kGGLLLLLGGGGGgGk.', 'kGGGGGGGGGGGGGggGk', 'kGkkkkkkkkkkkkkkgk', 'kGgkykykykykykkggk', '.kggggggggggggggk.', '..kkkkkkkkkkkkkk..']),
  base: mkSpr(['..kkkkkkkkkkkkkk..', '.khhmmmmmmmmmssk..', 'khmmkoksskoksmssk.', 'kmmmmmmmmmsssssssk', 'kkkkkkkkkkkkkkkkkk']),
  dome: mkSpr(['....kkkkkk....', '..kkhhhhmmkk..', '.khwwhhmmmmsk.', 'khhwhhmmmmmssk', 'khhhmmmmmmsssk', 'kmmmmmmmsssssk', 'kkkkkkkkkkkkkk']),
};
function drawEntHD(e, x, y) { // renvoie vrai si l'ennemi a été dessiné ici
  const wh = e.hitT > 0, sp = (s, dir, X, Y) => g.drawImage(wh ? (dir > 0 ? s.W : s.WL) : dir > 0 ? s.R : s.L, X, Y), C = c => wh ? '#fff' : c;
  switch (e.type) {
    case 'crawler': {
      for (let i = 0; i < 4; i++) { const q = Math.sin(e.t * 16 + i * 1.7), X = x + 1 + i * 4; g.fillStyle = C('#120b1c'); g.fillRect(X + Math.round(q * 1.4), y + 8, 2, q > 0.3 ? 3 : 4); g.fillStyle = C('#7a3aa0'); g.fillRect(X + Math.round(q * 1.4), y + 8, 1, 2); }
      sp(ENS.crawler, e.dir, x - 2, y - 1); glowAt(e.x + (e.dir > 0 ? 13 : 1), e.y + 6, 14, '#ff3d6a', 0.8); return true;
    }
    case 'drone': {
      const dir = P && P.x < e.x ? -1 : 1, tilt = clamp(e.vx * 0.02, -2, 2) | 0; for (const s of [-1, 1]) { const r = 2 + Math.abs(Math.sin(e.t * 34 + s)) * 5, X = x + 7 + s * 9, Y = y - 1 + s * tilt; g.fillStyle = C('#333c52'); g.fillRect(X - 1, Y, 2, 5); g.fillStyle = C('#dfe8ff'); g.fillRect(X - r, Y - 1, r * 2, 1); }
      sp(ENS.drone, dir, x - 2, y); g.fillStyle = '#ffd36b'; g.fillRect(x + 6, y + 10, 2, 1 + Math.random() * 3); glowAt(e.x + 7 + dir * 3, e.y + 5, 18, '#ff3d6a', 0.8); glowAt(e.x + 7, e.y + 13, 12, '#ff8a3d', 0.6); return true;
    }
    case 'turret': {
      const a = e.ang, rc = e.shootT > 1.55 ? 2 : 0; for (const [w, c, l] of [[6, '#120b1c', 13], [4, '#617096', 12], [1, '#dfe8ff', 12]]) { g.strokeStyle = C(c); g.lineWidth = w; g.beginPath(); g.moveTo(x + 7, y + 4); g.lineTo(x + 7 + Math.cos(a) * (l - rc), y + 4 + Math.sin(a) * (l - rc)); g.stroke(); }
      g.drawImage(wh ? ENS.dome.W : ENS.dome.R, x, y); sp(ENS.base, 1, x - 2, y + 7); g.fillStyle = C('#ffb43d'); g.fillRect(x + 5, y + 3, 4, 2); glowAt(e.x + 7, e.y + 4, 14, '#ffb43d', 0.5); if (e.shootT < 0.4) glowAt(e.x + 7 + Math.cos(a) * 12, e.y + 4 + Math.sin(a) * 12, 26, '#ffb43d', 1 - e.shootT / 0.4); return true;
    }
    case 'hopper': {
      const air = !e.onGround, sq = air ? -2 : e.jt < 0.25 ? 3 : Math.sin(e.t * 4) > 0.5 ? 1 : 0;
      for (const s of [-1, 1]) { const X = x + 8 + s * 8; g.fillStyle = C('#120b1c'); if (air) { g.fillRect(X - 2, y + 9, 4, 9); g.fillStyle = C('#3fae6a'); g.fillRect(X - 1, y + 9, 2, 8); } else { g.fillRect(X - 3, y + 8, 6, 6); g.fillStyle = C('#3fae6a'); g.fillRect(X - 2, y + 9, 4, 4); } }
      sp(ENS.hopper, 1, x - 1, y + 1 + sq); glowAt(e.x + 3, e.y + 3 + sq, 9, '#ff3d6a', 0.6); glowAt(e.x + 13, e.y + 3 + sq, 9, '#ff3d6a', 0.6); return true;
    }
    case 'pod': {
      const col = { weapon: '#ffb43d', health: '#7dff8a', nova: '#ffffff', life: '#ff8a3d' }[e.content]; g.fillStyle = C('#120b1c'); g.beginPath(); g.ellipse(x + 8, y + 8, 9, 10, 0, 0, 7); g.fill(); g.fillStyle = C('#465270'); g.beginPath(); g.ellipse(x + 8, y + 8, 8, 9, 0, 0, 7); g.fill(); g.fillStyle = C('#a9b8e0'); g.beginPath(); g.ellipse(x + 6, y + 5, 4, 4, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(x + 4, y + 3, 2, 2);
      g.fillStyle = C('#120b1c'); g.fillRect(x, y + 7, 16, 5); g.fillStyle = C(col); g.fillRect(x + 1, y + 8, 14, 3); for (const s of [-1, 1]) { g.fillStyle = C('#617096'); const w = Math.sin(e.t * 9) > 0 ? 1 : 0; g.fillRect(x + 7 + s * 11, y + 3 - w, 3, 6 + w); } glowAt(e.x + 8, e.y + 9, 28, col, 0.5 + 0.3 * Math.sin(e.t * 4)); return true;
    }
  }
  return false;
}

// ---------------------------------------------------------------- projectiles & mines
function updateBullets(dt) {
  for (const b of pbul) {
    b.life -= dt;
    if (b.grav) b.vy += b.grav * dt;
    const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt;
    if (b.kind === 'bounce') {
      if (solidPt(nx, b.y)) { damageTile(Math.floor(nx / T), Math.floor(b.y / T), 2); b.vx *= -1; b.bounces--; AU.sfx.tink(); } else b.x = nx;
      if (solidPt(b.x, ny)) { damageTile(Math.floor(b.x / T), Math.floor(ny / T), 2); b.vy = b.vy > 0 ? -Math.max(200, Math.abs(b.vy) * 0.8) : -b.vy; b.bounces--; } else b.y = ny;
      if (b.bounces < 0) { b.life = 0; spark(b.x, b.y, '#a6ff4f'); }
    } else {
      b.x = nx; b.y = ny;
      if (solidPt(b.x, b.y)) { damageTile(Math.floor(b.x / T), Math.floor(b.y / T), b.dmg); b.life = 0; spark(b.x, b.y, WEAPONS[b.kind].col, 3); }
    }
    if (b.life <= 0) continue;
    for (const e of ents) {
      if (!e.alive || !(isEnemy(e) || e.type === 'pod') || e.type === 'wave') continue;
      if (ptIn(b.x, b.y, e, b.r)) {
        if (b.hit) { if (b.hit.has(e)) continue; b.hit.add(e); }
        damageEnt(e, b.dmg); spark(b.x, b.y, '#fff', 3); AU.sfx.hit();
        if (!b.pierce) { b.life = 0; break; }
      }
    }
    if (b.life > 0) for (const q of bossTargets()) {
      if (!ptIn(b.x, b.y, q.box, b.r) || (b.hit && b.hit.has(q.key))) continue;
      if (b.hit) b.hit.add(q.key);
      const armored = boss.state === 'intro' || (boss.giant && q.key === boss && !coreHot(boss));
      if (boss.state !== 'intro') q.hit(b.dmg);
      if (armored) { spark(b.x, b.y, '#8fa0c4', 2); AU.sfx.tink(); } else { spark(b.x, b.y, '#fff', 3); AU.sfx.hit(); }
      if (!b.pierce) { b.life = 0; break; }
    }
  }
  pbul = pbul.filter(b => b.life > 0);
  for (const b of ebul) {
    b.life -= dt; if (b.grav) b.vy += b.grav * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    if (solidPt(b.x, b.y)) { b.life = 0; spark(b.x, b.y, b.col || '#ff3d6a', 3); }
    else if (!P.dead && ptIn(b.x, b.y, { x: P.x + 2, y: P.y + 2, w: P.w - 4, h: P.h - 3 }, b.r - 1)) { b.life = 0; hurtPlayer(b.dmg, b.x); }
  }
  ebul = ebul.filter(b => b.life > 0);
  for (const m of mines) {
    m.t -= dt; m.vy = Math.min(m.vy + 900 * dt, 400); m.vx = 0; moveBody(m, dt);
    let boom = m.t <= 0;
    for (const e of ents) if (e.alive && isEnemy(e) && overlap(m, e)) boom = true;
    if (boom) {
      m.t = -1; explode(m.x + 3, m.y + 3, 14);
      for (const e of ents) if (e.alive && (isEnemy(e) || e.type === 'pod') && Math.hypot(e.x + e.w / 2 - m.x, e.y + e.h / 2 - m.y) < 34) damageEnt(e, 12);
      for (const q of bossTargets()) if (Math.hypot(q.box.x + q.box.w / 2 - m.x, q.box.y + q.box.h / 2 - m.y) < 50) q.hit(12);
      const tx = Math.floor((m.x + 3) / T), ty = Math.floor((m.y + 3) / T);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) damageTile(tx + i, ty + j, 12);
    }
  }
  mines = mines.filter(m => m.t !== -1);
}
function arcPoints() {
  const p = P; const [ox, oy] = gunOrigin({ ...p, aimX: Math.cos(p.arcAng), aimY: Math.sin(p.arcAng) });
  const dx = Math.cos(p.arcAng), dy = Math.sin(p.arcAng);
  let len = 0;
  while (len < p.arcLen) { len += 4; if (solidPt(ox + dx * len, oy + dy * len)) break; }
  return { ox, oy, dx, dy, len };
}
function updateArc(dt) {
  if (!P.arc || P.dead) return;
  const a = arcPoints(), bt = bossTargets();
  for (let l = 0; l <= a.len; l += 6) {
    const x = a.ox + a.dx * l, y = a.oy + a.dy * l;
    for (const e of ents) if (e.alive && (isEnemy(e) || e.type === 'pod') && ptIn(x, y, e, 3)) { e.arcAcc = (e.arcAcc || 0) + 40 * dt / Math.max(1, a.len / 30); }
    for (const q of bt) if (ptIn(x, y, q.box)) q.key.arcAcc = (q.key.arcAcc || 0) + 42 * dt / Math.max(1, a.len / 30);
  }
  for (const e of ents) if (e.arcAcc >= 1) { const d = Math.floor(e.arcAcc); e.arcAcc -= d; damageEnt(e, d); if (Math.random() < 0.5) spark(e.x + e.w / 2, e.y + e.h / 2, '#bff8ff', 2); }
  for (const q of bt) if (q.key.arcAcc >= 1) { const d = Math.floor(q.key.arcAcc); q.key.arcAcc -= d; if (boss.state !== 'intro') q.hit(d); }
  const ex = a.ox + a.dx * a.len, ey = a.oy + a.dy * a.len;
  if (a.len < P.arcLen - 2) { if (Math.random() < 0.15) damageTile(Math.floor((ex + a.dx * 3) / T), Math.floor((ey + a.dy * 3) / T), 1); if (Math.random() < 0.5) spark(ex, ey, '#bff8ff', 1); }
}

// ---------------------------------------------------------------- caméra
function snapCam() { cam.x = clamp(P.x + 6 - W / 2, 0, LW * T - W); cam.y = clamp(P.y + 10 - H * 0.63, 0, LH * T - H); }
function updateCam(dt) {
  if (bossLocked) { cam.x += (ARENA * T - cam.x) * 4 * dt; cam.y += (38 * T + 26 - H - cam.y) * 4 * dt; return; }
  cam.look = (cam.look || 0) + ((P.face * 40 + (inp.free ? inp.aimX * 30 : 0) + P.vx * 0.15) - (cam.look || 0)) * Math.min(1, 3 * dt);
  const look = cam.look;
  const tx = clamp(P.x + 6 - W / 2 + look, 0, LW * T - W);
  const ty = clamp(P.y + 10 - H * 0.63 + (inp.down && P.onGround && !P.rolled ? 40 : 0) + (inp.up && !inp.free ? -30 : 0), 0, LH * T - H);
  cam.x += (tx - cam.x) * Math.min(1, 8 * dt);
  cam.y += (ty - cam.y) * Math.min(1, 4 * dt);
}

// ---------------------------------------------------------------- mise à jour principale
function update(dt) {
  mouse.t -= dt;
  if (state !== 'play') { stateT += dt; updateMenu(); if (state === 'win') updateFx(dt); return; }
  touch.click = mouse.click = null; menuOf = 'play';
  if (pressed.pause) { state = 'pause'; AU.arc(false); return; }
  if (winT > 0 && (winT -= dt) <= 0) { sectorClear(); return; }
  if (hitstop > 0) { hitstop -= dt; updateFx(dt * 0.3); return; }
  time += dt;
  updatePlayer(dt);
  updateArc(dt);
  for (const e of ents) if (e.alive && (e.type === 'pickup' || e.type === 'wave' || e.type === 'check' || onScreen(e, 140))) updateEnt(e, dt);
  ents = ents.filter(e => e.alive);
  if (boss) { if (boss.alive) updateBoss(dt); }
  updateBullets(dt);
  // secrets
  for (const s of SECRETS) if (!s.found && overlap({ x: s.x * T, y: s.y * T, w: s.w * T, h: s.h * T }, P)) {
    s.found = true; secretsFound++; score += 1000; AU.sfx.power(); showBanner('ZONE SECRÈTE !', 2, `${secretsFound} / ${SECRETS.length}`);
  }
  // déclenchement du boss
  if (!bossLocked && P.x > (ARENA + 2) * T && !P.dead) {
    const gx = ARENA - 1;
    bossLocked = true; rect(gx, 25, 1, 13, METAL); for (let y = 24; y < 39; y++) drawTile(gx, y), drawTile(gx - 1, y), drawTile(gx + 1, y);
    addShake(6); AU.sfx.slam(); spawnBoss();
  }
  // bulles de lave
  for (const [lx, ly] of LAVAS) if (lx * T > cam.x - 16 && lx * T < cam.x + W && Math.random() < 0.012) part(lx * T + R(2, 14), ly * T + 4, R(-10, 10), R(-90, -30), 0.6, '#ffb43d', 2, true, 220);
  updateTuto(dt); updateMap();
  updateCam(dt);
  updateFx(dt);
}
function updateFx(dt) {
  for (const p of parts) { p.life -= dt; p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (!p.ring) { p.vx *= 0.985; } }
  parts = parts.filter(p => p.life > 0);
  for (const p of pops) { p.t -= dt * 0.8; p.y -= 20 * dt; }
  pops = pops.filter(p => p.t > 0);
  if (banner) { banner.t -= dt; if (banner.t <= 0) banner = null; }
  flash = Math.max(0, flash - dt * 2.5); shake = Math.max(0, shake - dt * 30); novaFx = Math.max(0, novaFx - dt * 1.5);
}

// ---------------------------------------------------------------- rendu
function glowAt(x, y, r, col, a = 1) {
  const gx = (x - cam.x) / 2, gy = (y - cam.y) / 2, gr = r / 2;
  if (gx < -gr || gy < -gr || gx > W / 2 + gr || gy > H / 2 + gr) return;
  const grd = gg.createRadialGradient(gx, gy, 0, gx, gy, gr);
  grd.addColorStop(0, col); grd.addColorStop(1, 'rgba(0,0,0,0)');
  if (TH.hd && r >= 9 && dyn.length < 400) dyn.push({ x, y, r: Math.min(150, r * 2.6 + 14), col, a: a * 0.75 }); // éclaire aussi le décor
  gg.globalAlpha = a; gg.fillStyle = grd; gg.fillRect(gx - gr, gy - gr, gr * 2, gr * 2); gg.globalAlpha = 1;
}
function drawBackground(cx, cy) {
  if (TH.hd) drawBackgroundHD(cx, cy); else {
  g.drawImage(sky, 0, 0);
  const fx = -Math.floor(cx * 0.12) % 800, fy = Math.floor(-cy * 0.04) + 10;
  g.drawImage(far, fx, fy); g.drawImage(far, fx + 800, fy);
  const mx = -Math.floor(cx * 0.3) % 800, my = Math.floor(-cy * 0.12) + 50;
  g.drawImage(mid, mx, my); g.drawImage(mid, mx + 800, my);
  }
  // braises flottantes
  for (let i = 0; i < 40; i++) {
    const sx = (hash(i, 1) * 900 - cx * (0.4 + hash(i, 2) * 0.4) + clock * (8 + hash(i, 4) * 14)) % 440;
    const sy = (hash(i, 3) * 400 - cy * 0.5 + (TH.fall ? 1 : -1) * clock * (10 + hash(i, 5) * 20)) % 260;
    const x = (sx + 440) % 440 - 20, y = (sy + 260) % 260 - 20;
    g.fillStyle = TH.fx[i % 3 ? 0 : 1]; g.globalAlpha = 0.5 + 0.5 * Math.sin(clock * 3 + i); g.fillRect(x | 0, y | 0, TH.fall && i % 4 === 0 ? 2 : 1, TH.fall && i % 4 === 0 ? 2 : 1);
  }
  g.globalAlpha = 1;
}
// ---------------------------------------------------------------- héros (pixel art original)
const HERO_PAL = { k: '#141022', d: '#3a4258', m: '#8a97b8', l: '#d9e3f0', w: '#ffffff', o: '#ff8a3d', y: '#ffd36b', c: '#4ff0ff', b: '#1a6a8a', g: '#5f6b8c' };
// buste et casque, de profil vers la droite (12 × 14) ; la visière est à l'avant
const HERO_TORSO = [
  '...kkkkkk...',
  '..kllllwwk..',
  '.klllllllwk.',
  '.kmllkkkkkkk',
  '.kmlkcccwcck',
  '.kmmkbbccbck',
  '..kmmkkkkkk.',
  '...kgddgk...',
  '.kmmllllmmk.',
  'kmlllyolllmk',
  'kmmlloollmdk',
  '.kmmllllmdk.',
  '.kdoooooodk.',
  '.kdgdddgddk.',
];
function spriteFrom(rows, flip) {
  const c = document.createElement('canvas'); c.width = rows[0].length; c.height = rows.length;
  const x = c.getContext('2d');
  rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== '.') { x.fillStyle = HERO_PAL[ch]; x.fillRect(flip ? r.length - 1 - i : i, j, 1, 1); } }));
  return c;
}
const TORSO_R = spriteFrom(HERO_TORSO, false), TORSO_L = spriteFrom(HERO_TORSO, true);
function pxLine(x0, y0, x1, y1, w, col) {
  g.fillStyle = col;
  const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const o = Math.floor(w / 2);
  for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n) - o, Math.round(y0 + (y1 - y0) * i / n) - o, w, w);
}
// jambe à deux segments : le genou est placé par cinématique inverse et plie vers l'avant
function legJoints(hx, hy, fx, fy, face) {
  const L = 5, dx = fx - hx, dy = fy - hy;
  const d = Math.min(Math.hypot(dx, dy), 2 * L - 0.1);
  const a = Math.atan2(dy, dx), off = Math.acos(d / (2 * L));
  const ka = face > 0 ? a - off : a + off;
  return [hx + Math.cos(ka) * L, hy + Math.sin(ka) * L, hx + Math.cos(a) * d, hy + Math.sin(a) * d];
}
function updateScarf(p, dt) {
  const n = 7, seg = 2.4;
  const ax = p.x + 6 - p.face * 2, ay = p.y + (p.crouch ? 3 : 6);
  if (!p.scarf || Math.hypot(p.scarf[0].x - ax, p.scarf[0].y - ay) > 40) p.scarf = Array.from({ length: n }, (_, i) => ({ x: ax - p.face * i * seg, y: ay, px: ax - p.face * i * seg, py: ay }));
  const sc = p.scarf, t = p.t || 0;
  sc[0].x = ax; sc[0].y = ay;
  for (let i = 1; i < n; i++) {
    const q = sc[i], vx = (q.x - q.px) * 0.9, vy = (q.y - q.py) * 0.9;
    q.px = q.x; q.py = q.y;
    q.x += vx - p.face * 18 * dt - p.vx * 0.02 * dt * 10; q.y += vy + 120 * dt * dt * 10 + Math.sin(t * 9 + i) * 0.12;
  }
  for (let k = 0; k < 3; k++) for (let i = 1; i < n; i++) {
    const a = sc[i - 1], b = sc[i], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
    b.x = a.x + dx / l * seg; b.y = a.y + dy / l * seg;
  }
}
function drawPlayer(cx, cy) {
  const p = P; if (p.dead) return;
  if (p.inv > 0 && p.inv < 50 && Math.floor(p.inv * 20) % 2 === 0) return;
  if (p.rolled) {
    const ccx = Math.round(p.x + 6 - cx), ccy = Math.round(p.y + 6 - cy);
    g.fillStyle = HERO_PAL.k; g.beginPath(); g.arc(ccx, ccy, 7, 0, 7); g.fill();
    for (let i = 0; i < 6; i++) { const a = p.mineSpin + i * Math.PI / 3; g.fillStyle = i % 2 ? HERO_PAL.l : HERO_PAL.g; g.beginPath(); g.moveTo(ccx, ccy); g.arc(ccx, ccy, 6, a, a + Math.PI / 3.4); g.fill(); }
    g.fillStyle = HERO_PAL.d; g.fillRect(ccx - 3, ccy - 3, 6, 6);
    g.fillStyle = HERO_PAL.o; g.fillRect(ccx - 2, ccy - 2, 4, 4); g.fillStyle = HERO_PAL.y; g.fillRect(ccx - 1, ccy - 1, 2, 2);
    glowAt(p.x + 6, p.y + 6, 28, 'rgba(255,138,61,0.9)');
    return;
  }
  const f = p.face;
  const fx = Math.round(p.x + 6 - cx), fy = Math.round(p.y + p.h - cy); // pieds, centre
  const X = x => fx + (f > 0 ? x : -x);
  const run = p.onGround && Math.abs(p.vx) > 15;
  const ph = p.anim * 2.2;
  let hipY = p.crouch ? -5 : -9;
  if (run) hipY += Math.abs(Math.cos(ph)) > 0.75 ? 1 : 0;
  else if (p.onGround && !p.crouch) hipY += Math.sin((p.t || 0) * 2.5) > 0.6 ? 1 : 0; // respiration
  if (p.landT > 0) hipY += p.landT > 0.07 ? 2 : 1;
  // position des pieds (repère local : +x = vers l'avant)
  let feet;
  if (p.crouch) feet = [[4, 0], [-3, 0]];
  else if (!p.onGround) feet = p.vy < 0 ? [[4, -5], [-3, -1]] : [[3, -2], [-2, 0]];
  else if (run) feet = [0, Math.PI].map(o => { const q = ph + o; return [Math.sin(q) * 4.5 + (o ? -1 : 1), -Math.max(0, Math.cos(q)) * 3]; });
  else feet = [[3, 0], [-3, 0]];
  const hips = [[1, hipY], [-1, hipY]];
  // écharpe (derrière)
  if (p.scarf) {
    const sc = p.scarf;
    for (let i = 1; i < sc.length; i++) pxLine(Math.round(sc[i - 1].x - cx), Math.round(sc[i - 1].y - cy), Math.round(sc[i].x - cx), Math.round(sc[i].y - cy), 2, i > sc.length - 3 ? HERO_PAL.y : HERO_PAL.o);
  }
  const drawLeg = (i, cThigh, cShin) => {
    const [hx, hy] = hips[i]; const [tx, ty] = feet[i];
    const [kx, ky, ex, ey] = legJoints(hx, hy, tx, ty, 1);
    pxLine(X(hx), fy + hy, X(kx), fy + ky, 4, HERO_PAL.k); pxLine(X(kx), fy + ky, X(ex), fy + ey, 4, HERO_PAL.k);
    pxLine(X(hx), fy + hy, X(kx), fy + ky, 2, cThigh); pxLine(X(kx), fy + ky, X(ex), fy + ey, 2, cShin);
    g.fillStyle = HERO_PAL.g; g.fillRect(Math.round(X(kx)) - 1, Math.round(fy + ky) - 1, 2, 2);
    // botte
    const bx = Math.round(X(ex + 1)), by = Math.round(fy + ey);
    g.fillStyle = HERO_PAL.k; g.fillRect(bx - 3, by - 3, 7, 4);
    g.fillStyle = cShin === HERO_PAL.m ? HERO_PAL.l : HERO_PAL.m; g.fillRect(bx - 2, by - 2, 5, 2);
    g.fillStyle = HERO_PAL.o; g.fillRect(f > 0 ? bx + 1 : bx - 2, by - 2, 2, 1);
  };
  drawLeg(1, '#262b3a', HERO_PAL.d);                       // jambe arrière, dans l'ombre
  // propulseur dorsal
  const by0 = fy + hipY - 12;
  g.fillStyle = HERO_PAL.k; g.fillRect(Math.min(X(-8), X(-4)), by0, 5, 9);
  g.fillStyle = HERO_PAL.g; g.fillRect(Math.min(X(-7), X(-5)), by0 + 1, 3, 7);
  g.fillStyle = HERO_PAL.o; g.fillRect(Math.min(X(-7), X(-5)), by0 + 6, 3, 1);
  if (!p.onGround && p.vy < 60) {
    const fl = 2 + Math.floor(Math.random() * 3);
    g.fillStyle = HERO_PAL.y; g.fillRect(Math.min(X(-7), X(-5)), by0 + 9, 3, fl); g.fillStyle = '#fff2b0'; g.fillRect(Math.min(X(-6), X(-6)), by0 + 9, 1, fl - 1);
    glowAt(p.x + 6 - f * 6, p.y + p.h + hipY - 2, 18, 'rgba(255,180,61,1)', 0.8);
  }
  // buste + casque
  const topY = fy + hipY - 13;
  g.drawImage(f > 0 ? TORSO_R : TORSO_L, f > 0 ? fx - 6 : fx - 5, topY);
  glowAt(p.x + 6 + f * 3, p.y + p.h + hipY - 8, 10, 'rgba(79,240,255,1)', 0.5);   // visière
  glowAt(p.x + 6 + f * 0.5, p.y + p.h + hipY - 3, 8, 'rgba(255,180,61,1)', 0.35);  // cœur
  drawLeg(0, HERO_PAL.d, HERO_PAL.m);                       // jambe avant
  // bras-canon, orienté selon la visée
  const ang = p.arc ? p.arcAng : Math.atan2(p.aimY, p.aimX);
  const ax = Math.cos(ang), ay = Math.sin(ang);
  const sx = fx, sy = topY + 9;
  pxLine(sx, sy, sx + ax * 10, sy + ay * 10, 4, HERO_PAL.k);
  pxLine(sx, sy, sx + ax * 9, sy + ay * 9, 2, HERO_PAL.l);
  pxLine(sx + ax * 4, sy + ay * 4, sx + ax * 6, sy + ay * 6, 2, HERO_PAL.g);
  g.fillStyle = HERO_PAL.o; g.fillRect(Math.round(sx + ax * 2) - 1, Math.round(sy + ay * 2) - 1, 2, 2);
  g.fillStyle = WEAPONS[p.weapon].col; g.fillRect(Math.round(sx + ax * 10) - 1, Math.round(sy + ay * 10) - 1, 2, 2);
  glowAt(p.x + 6 + ax * 10, p.y + p.h + hipY - 4 + ay * 10, 8, WEAPONS[p.weapon].col, 0.35);
}
function drawArc(cx, cy) {
  if (!P.arc || P.dead) return;
  const a = arcPoints(); const nx = -a.dy, ny = a.dx;
  for (let pass = 0; pass < 2; pass++) {
    g.strokeStyle = pass ? '#ffffff' : '#4ff0ff'; g.lineWidth = pass ? 1 : 3; g.globalAlpha = pass ? 1 : 0.7;
    g.beginPath(); g.moveTo(a.ox - cx, a.oy - cy);
    for (let l = 8; l < a.len; l += 8) { const o = R(-5, 5) * Math.min(1, l / 20); g.lineTo(a.ox + a.dx * l + nx * o - cx, a.oy + a.dy * l + ny * o - cy); }
    g.lineTo(a.ox + a.dx * a.len - cx, a.oy + a.dy * a.len - cy); g.stroke();
  }
  g.globalAlpha = 1;
  for (let l = 0; l < a.len; l += 20) glowAt(a.ox + a.dx * l, a.oy + a.dy * l, 36, 'rgba(79,240,255,0.8)', 0.6);
  glowAt(a.ox + a.dx * a.len, a.oy + a.dy * a.len, 30, 'rgba(200,255,255,1)');
}
function drawEnt(e, cx, cy) {
  const x = Math.round(e.x - cx), y = Math.round(e.y - cy);
  if (x < -40 || x > W + 40 || y < -40 || y > H + 40) return;
  if (drawEntHD(e, x, y)) return;
  const white = e.hitT > 0;
  const C = c => white ? '#ffffff' : c;
  switch (e.type) {
    case 'crawler': {
      const l = Math.sin(e.t * 14) > 0 ? 1 : 0;
      g.fillStyle = C('#1d1030'); for (let i = 0; i < 3; i++) g.fillRect(x + 2 + i * 4 + l, y + 10, 2, 2);
      g.fillStyle = C('#6a2f8e'); g.beginPath(); g.ellipse(x + 7, y + 7, 7, 5, 0, Math.PI, 0); g.fill(); g.fillRect(x, y + 7, 14, 3);
      g.fillStyle = C('#9a4fc0'); g.fillRect(x + 4, y + 3, 5, 1);
      g.fillStyle = C('#ff3d6a'); g.fillRect(e.dir > 0 ? x + 10 : x + 2, y + 6, 2, 2);
      glowAt(e.x + (e.dir > 0 ? 11 : 3), e.y + 7, 10, 'rgba(255,61,106,1)', 0.8);
      break;
    }
    case 'drone': {
      g.fillStyle = C('#3a4258'); g.fillRect(x + 1, y + 3, 12, 7);
      g.fillStyle = C('#5f6b8c'); g.fillRect(x + 3, y + 1, 8, 2); g.fillRect(x + 3, y + 10, 8, 2);
      const r = Math.abs(Math.sin(e.t * 30)) * 8; g.fillStyle = C('#bfc8e0'); g.fillRect(x + 7 - r, y - 1, r * 2, 1);
      g.fillStyle = C('#ff3d6a'); g.fillRect(x + 5, y + 5, 4, 3);
      glowAt(e.x + 7, e.y + 6, 14, 'rgba(255,61,106,1)', 0.8);
      break;
    }
    case 'turret': {
      g.fillStyle = C('#3a4258'); g.fillRect(x, y + 6, 14, 6);
      g.fillStyle = C('#5f6b8c'); g.beginPath(); g.arc(x + 7, y + 7, 6, Math.PI, 0); g.fill();
      g.strokeStyle = C('#d9e3f0'); g.lineWidth = 3; g.beginPath(); g.moveTo(x + 7, y + 5); g.lineTo(x + 7 + Math.cos(e.ang) * 9, y + 5 + Math.sin(e.ang) * 9); g.stroke();
      g.fillStyle = C('#ffb43d'); g.fillRect(x + 6, y + 4, 2, 2);
      if (e.shootT < 0.4) glowAt(e.x + 7, e.y + 5, 20, 'rgba(255,180,61,1)', 1 - e.shootT / 0.4);
      break;
    }
    case 'hopper': {
      const sq = e.onGround ? (e.jt < 0.25 ? 3 : 0) : -2;
      g.fillStyle = C('#2f8e5a'); g.beginPath(); g.ellipse(x + 8, y + 9 + sq / 2, 8 + sq / 2, 6 - sq / 2, 0, 0, 7); g.fill();
      g.fillStyle = C('#a6ff4f'); g.fillRect(x + 3, y + 5 + sq, 3, 3); g.fillRect(x + 10, y + 5 + sq, 3, 3);
      g.fillStyle = '#111'; g.fillRect(x + 4, y + 6 + sq, 1, 1); g.fillRect(x + 11, y + 6 + sq, 1, 1);
      break;
    }
    case 'wave': {
      g.fillStyle = '#ff8a3d'; g.globalAlpha = 0.8; g.beginPath(); g.moveTo(x, y + 14); g.lineTo(x + 9, y + R(0, 3)); g.lineTo(x + 18, y + 14); g.fill(); g.globalAlpha = 1;
      glowAt(e.x + 9, e.y + 8, 34, 'rgba(255,138,61,1)');
      break;
    }
    case 'pod': {
      g.fillStyle = C('#3a4258'); g.beginPath(); g.ellipse(x + 8, y + 8, 7, 8, 0, 0, 7); g.fill();
      g.fillStyle = C('#8a97b8'); g.fillRect(x + 3, y + 2, 10, 2);
      const col = { weapon: '#ffb43d', health: '#7dff8a', nova: '#ffffff', life: '#ff8a3d' }[e.content];
      g.fillStyle = C(col); g.fillRect(x + 2, y + 7, 12, 3);
      glowAt(e.x + 8, e.y + 8, 22, col, 0.5 + 0.3 * Math.sin(e.t * 4));
      break;
    }
    case 'icicle': {
      const sh = e.st === 'shake' ? R(-1, 1) : 0;
      g.fillStyle = C('#9fd0f0'); g.beginPath(); g.moveTo(x + sh, y); g.lineTo(x + 8 + sh, y); g.lineTo(x + 4 + sh, y + 14); g.fill();
      g.fillStyle = C('#ffffff'); g.fillRect(x + 3 + sh, y + 1, 1, 7);
      glowAt(e.x + 4, e.y + 5, 12, 'rgba(127,216,255,1)', 0.4);
      break;
    }
    case 'bomber': {
      g.fillStyle = C('#4a2a2a'); g.fillRect(x + 1, y + 4, 16, 6);
      g.fillStyle = C('#8a4a3a'); g.fillRect(x + 4, y + 1, 10, 3);
      g.fillStyle = C('#2a1a1a'); g.fillRect(x + 6, y + 10, 6, 3);
      const r = Math.abs(Math.sin(e.t * 28)) * 9; g.fillStyle = C('#d9c0b0'); g.fillRect(x + 9 - r, y, r * 2, 1);
      g.fillStyle = C('#ffb43d'); g.fillRect(x + (e.vx > 0 ? 13 : 3), y + 6, 2, 2);
      glowAt(e.x + 9, e.y + 12, 14, 'rgba(255,120,40,1)', 0.7);
      break;
    }
    case 'shard': drawShard(x + 4, y + 4, e.t); glowAt(e.x + 4, e.y + 4, 14, 'rgba(79,240,255,1)', 0.6); break;
    case 'pickup': {
      if (e.kind === 'shard') { drawShard(x + 6, y + 6, e.t); glowAt(e.x + 6, e.y + 6, 14, 'rgba(79,240,255,1)', 0.6); break; }
      if (e.life < 2 && Math.floor(e.life * 10) % 2) break;
      let col, ch;
      if (e.kind === 'weapon') { const w = WEAPONS[WLIST[e.cyc]]; col = w.col; ch = w.short; }
      else if (e.kind === 'health') { col = '#7dff8a'; ch = '+'; }
      else if (e.kind === 'nova') { col = '#ffffff'; ch = '*'; }
      else { col = '#ff8a3d'; ch = '1'; }
      g.fillStyle = '#1a1129'; g.fillRect(x, y, 12, 12);
      g.fillStyle = col; g.fillRect(x + 1, y + 1, 10, 10);
      g.fillStyle = '#1a1129'; g.font = 'bold 9px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, x + 6, y + 7);
      glowAt(e.x + 6, e.y + 6, 26, col, 0.8);
      break;
    }
    case 'check': {
      g.fillStyle = '#3a4258'; g.fillRect(x + 4, y + 6, 4, 22);
      g.fillStyle = '#5f6b8c'; g.fillRect(x + 1, y + 24, 10, 4);
      const c = e.on ? '#4ff0ff' : '#5a3f7c';
      g.fillStyle = c; g.fillRect(x + 2, y, 8, 6);
      if (e.on) glowAt(e.x + 6, e.y + 3, 30, 'rgba(79,240,255,1)', 0.7 + 0.3 * Math.sin(time * 4));
      break;
    }
  }
}
function drawShard(x, y, t) {
  const w = Math.abs(Math.cos(t * 3)) * 3 + 1;
  g.fillStyle = '#4ff0ff'; g.beginPath(); g.moveTo(x, y - 4); g.lineTo(x + w, y); g.lineTo(x, y + 4); g.lineTo(x - w, y); g.fill();
  g.fillStyle = '#ffffff'; g.fillRect(x - 0.5, y - 2, 1, 2);
}
function drawBoss(cx, cy) {
  const b = boss; if (!b || !b.alive) return;
  if (b.giant) return drawGiant(cx, cy);
  const B = LV.boss, n = B.sides, rot = B.rot;
  const x = Math.round(b.x - cx), y = Math.round(b.y - cy);
  const white = b.hitT > 0.035, hot = b.phase === 2;
  const C = c => white ? '#ffffff' : c;
  const eye = B.eye[hot ? 1 : 0];
  // propulseurs
  for (const s of [-1, 1]) {
    const tx = x + 30 + s * 30, ty = y + 26;
    g.fillStyle = C('#3a4258'); g.fillRect(tx - 5, ty - 8, 10, 16);
    const fl = 6 + Math.random() * 6;
    g.fillStyle = eye; g.beginPath(); g.moveTo(tx - 4, ty + 8); g.lineTo(tx, ty + 8 + fl); g.lineTo(tx + 4, ty + 8); g.fill();
    glowAt(b.x + 30 + s * 30, b.y + 36, 26, eye);
  }
  // coque
  g.fillStyle = C('#2a2f45'); g.beginPath();
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rot; g.lineTo(x + 30 + Math.cos(a) * 30, y + 22 + Math.sin(a) * 24); }
  g.fill();
  g.fillStyle = C(B.hull[hot ? 1 : 0]); g.beginPath();
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rot + Math.sin(b.t) * 0.05; g.lineTo(x + 30 + Math.cos(a) * 24, y + 22 + Math.sin(a) * 19); }
  g.fill();
  g.fillStyle = C('#8a97b8'); g.fillRect(x + 14, y + 4, 32, 2);
  // œil
  g.fillStyle = '#120b1c'; g.beginPath(); g.arc(x + 30, y + 22, 11, 0, 7); g.fill();
  const ex = x + 30 + Math.cos(b.eyeA) * 4, ey = y + 22 + Math.sin(b.eyeA) * 4;
  g.fillStyle = C(eye); g.beginPath(); g.arc(ex, ey, 6, 0, 7); g.fill();
  g.fillStyle = '#fff2b0'; g.beginPath(); g.arc(ex, ey, 2.5, 0, 7); g.fill();
  glowAt(b.x + 30 + Math.cos(b.eyeA) * 4, b.y + 22 + Math.sin(b.eyeA) * 4, 50, eye, 0.9);
  if (b.state === 'slam' && b.sub === 0 && Math.floor(b.st * 10) % 2) { g.strokeStyle = '#ff3d6a'; g.lineWidth = 1; g.strokeRect(x + 2, y + 2, 56, 40); g.fillStyle = 'rgba(255,61,106,0.25)'; g.fillRect(x, y + 44, 60, 38 * T - b.y - 44); }
}
function render() {
  if (state === 'title' || state === 'bye' || (isSub() && helpFrom === 'title')) { renderTitle(); return; }
  const sx = shake > 0 ? R(-shake, shake) * 0.5 : 0, sy = shake > 0 ? R(-shake, shake) * 0.5 : 0;
  const cx = Math.round(cam.x + sx), cy = Math.round(cam.y + sy);
  gg.clearRect(0, 0, glow.width, glow.height); dyn.length = 0;
  drawBackground(cx, cy);
  if (TH.hd) { g.drawImage(backCvs, cx, cy, W, H, 0, 0, W, H); drawFalls(cx, cy); }
  g.drawImage(levelCvs, cx, cy, W, H, 0, 0, W, H);
  if (TH.hd) drawFrontHD(cx, cy);
  for (const [lx, ly] of LAVAS) if ((lx & 1) === 0 && lx * T > cx - 30 && lx * T < cx + W + 30) glowAt(lx * T + 16, ly * T + 8, 46, 'rgba(255,100,30,1)', 0.4 + 0.15 * Math.sin(clock * 3 + lx));
  for (const e of ents) drawEnt(e, cx, cy);
  drawBoss(cx, cy);
  for (const m of mines) { const x = m.x - cx, y = m.y - cy; g.fillStyle = Math.floor(m.t * 8) % 2 ? '#ff3d6a' : '#ffd36b'; g.fillRect(x, y, 6, 6); glowAt(m.x + 3, m.y + 3, 16, 'rgba(255,61,106,1)'); }
  drawPlayer(cx, cy);
  drawArc(cx, cy);
  for (const b of pbul) {
    const x = b.x - cx, y = b.y - cy, col = WEAPONS[b.kind].col;
    if (b.kind === 'laser') {
      const l = Math.hypot(b.vx, b.vy), dx = b.vx / l, dy = b.vy / l;
      g.strokeStyle = col; g.lineWidth = b.r; g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx * b.len, y - dy * b.len); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x - dx * b.len * 0.7, y - dy * b.len * 0.7); g.stroke();
      glowAt(b.x - dx * b.len / 2, b.y - dy * b.len / 2, 22, col, 0.6);
    } else {
      g.fillStyle = col; g.beginPath(); g.arc(x, y, b.r, 0, 7); g.fill();
      g.fillStyle = '#fff'; g.fillRect(x - 1, y - 1, 2, 2);
      glowAt(b.x, b.y, b.r * 6, col, 0.6);
    }
  }
  for (const b of ebul) {
    const x = b.x - cx, y = b.y - cy;
    const col = b.col || '#ff3d6a';
    g.fillStyle = col; g.beginPath(); g.arc(x, y, b.r + 1, 0, 7); g.fill();
    g.fillStyle = '#ffe0ea'; g.beginPath(); g.arc(x, y, b.r - 1, 0, 7); g.fill();
    glowAt(b.x, b.y, 18, col, 0.9);
  }
  for (const p of parts) {
    const a = p.life / p.max, x = p.x - cx, y = p.y - cy;
    if (p.ring) { g.strokeStyle = p.col; g.globalAlpha = a; g.lineWidth = 2; g.beginPath(); g.arc(x, y, p.size * (1 - a) + 2, 0, 7); g.stroke(); g.globalAlpha = 1; glowAt(p.x, p.y, p.size * 3, 'rgba(255,220,150,1)', a); continue; }
    g.globalAlpha = Math.min(1, a * 1.5); g.fillStyle = p.col; const s = p.size * (p.glowy ? a + 0.3 : 1); g.fillRect(x - s / 2, y - s / 2, s, s);
    if (p.glowy && a > 0.5 && parts.length < 300) glowAt(p.x, p.y, 8, p.col, a * 0.5);
  }
  g.globalAlpha = 1;
  if (novaFx > 0) { g.strokeStyle = '#ffffff'; g.globalAlpha = novaFx; g.lineWidth = 6 * novaFx; g.beginPath(); g.arc(P.x + 6 - cx, P.y + 10 - cy, (1 - novaFx) * 420, 0, 7); g.stroke(); g.globalAlpha = 1; }

  if (TH.hd) { drawWater(cx, cy); applyLight(cx, cy); drawNearHD(cx, cy); }

  // composition
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.fillStyle = '#05030c'; out.fillRect(0, 0, cvs.width, cvs.height);
  out.imageSmoothingEnabled = false;
  out.drawImage(buf, OX, OY, W * S, H * S);
  out.globalCompositeOperation = 'lighter';
  out.imageSmoothingEnabled = true;
  out.drawImage(glow, OX, OY, W * S, glow.height * 2 * S);
  out.globalCompositeOperation = 'source-over';
  if (flash > 0) { out.fillStyle = `rgba(255,255,255,${Math.min(0.8, flash)})`; out.fillRect(OX, OY, W * S, H * S); }
  if (P.hp < 30 && !P.dead) { out.fillStyle = `rgba(255,0,60,${0.08 + 0.06 * Math.sin(time * 8)})`; out.fillRect(OX, OY, W * S, H * S); }
  out.drawImage(vignette, 0, 0);
  renderHUD(cx, cy);
}

// ---------------------------------------------------------------- HUD (haute résolution)
function txt(s, x, y, size, col = '#fff', align = 'left', glowCol = null) {
  out.font = `bold ${Math.round(size * S)}px "Trebuchet MS", "Segoe UI", sans-serif`;
  out.textAlign = align; out.textBaseline = 'middle';
  if (glowCol) { out.shadowColor = glowCol; out.shadowBlur = 8 * S; }
  out.fillStyle = 'rgba(0,0,0,0.6)'; out.fillText(s, OX + x * S + S * 0.6, OY + y * S + S * 0.6);
  out.fillStyle = col; out.fillText(s, OX + x * S, OY + y * S);
  out.shadowBlur = 0;
}
function bar(x, y, w, h, v, col, back = 'rgba(0,0,0,0.5)') {
  out.fillStyle = back; out.fillRect(OX + x * S, OY + y * S, w * S, h * S);
  out.fillStyle = col; out.fillRect(OX + x * S, OY + y * S, w * S * clamp(v, 0, 1), h * S);
  out.strokeStyle = 'rgba(255,255,255,0.35)'; out.lineWidth = Math.max(1, S * 0.4); out.strokeRect(OX + x * S, OY + y * S, w * S, h * S);
}
function fmtTime(t) { const m = Math.floor(t / 60), s = Math.floor(t % 60); return `${m}:${String(s).padStart(2, '0')}`; }
function renderHUD(cx, cy) {
  for (const p of pops) txt(p.txt, p.x - cx, p.y - cy, 6, p.col, 'center');
  if (state === 'over') return renderOver();
  if (state === 'win') return renderWin();
  const p = P;
  // PV
  txt('PV', 8, 10, 6, '#9fb0d0');
  bar(20, 7, 70, 6, p.hp / p.maxhp, p.hp < 30 ? '#ff3d6a' : '#4ff0ff');
  txt(`× ${Math.max(0, p.lives)}`, 96, 10, 7, '#ff8a3d');
  // gyro
  txt('GYRO', 8, 19, 5, '#9fb0d0'); bar(26, 17, 40, 3, p.rollE / 100, p.rolled ? '#ff8a3d' : '#8a97b8');
  // score
  txt(String(score).padStart(7, '0'), W / 2, 10, 9, '#fff', 'center', '#ff8a3d');
  txt(`◆ ${shards}/${shardsTotal}`, W - 8, 9, 7, '#7ff6ff', 'right');
  txt(`S${sector + 1} · ${fmtTime(time)}`, W - 8, 19, 6, '#9fb0d0', 'right');
  // arme
  const w = WEAPONS[p.weapon];
  txt(w.name, 8, H - 12, 7, w.col, 'left', w.col);
  for (let i = 0; i < 3; i++) { out.fillStyle = i < p.wl[p.weapon] ? w.col : 'rgba(255,255,255,0.2)'; out.fillRect(OX + (8 + i * 7) * S, OY + (H - 6) * S, 5 * S, 2 * S); }
  txt(`NOVA ${'✦'.repeat(p.novas)}`, 70, H - 12, 6, '#fff');
  if (boss && boss.alive && boss.state !== 'intro') {
    txt(LV.boss.short, W / 2, H - 16, 6, LV.boss.eye[0], 'center');
    bar(W / 2 - 80, H - 11, 160, 5, boss.hp / boss.max, LV.boss.eye[boss.phase === 2 ? 1 : 0]);
  }
  if (banner && state === 'play') {
    const a = Math.min(1, banner.t * 2, (banner.max - banner.t) * 4);
    out.globalAlpha = a;
    out.fillStyle = 'rgba(10,5,20,0.6)'; out.fillRect(OX, OY + (H * 0.32) * S, W * S, (banner.sub ? 30 : 20) * S);
    txt(banner.text, W / 2, H * 0.32 + 10, 11, '#ffffff', 'center', '#ff8a3d');
    if (banner.sub) txt(banner.sub, W / 2, H * 0.32 + 23, 6, '#ffd36b', 'center');
    out.globalAlpha = 1;
  }
  if (state === 'pause') {
    out.fillStyle = 'rgba(5,3,12,0.75)'; out.fillRect(OX, OY, W * S, H * S);
    txt('PAUSE', W / 2, 42, 18, '#fff', 'center', '#4ff0ff');
    txt(`Secteur ${sector + 1} : ${LV.name}`, W / 2, 62, 6, '#ffd36b', 'center');
    drawMenu();
    txt(touch.on ? 'Touchez une option' : '↑↓ choisir · Entrée valider · Échap reprendre', W / 2, H - 14, 5, '#9fb0d0', 'center');
  }
  if (isSub()) renderSub();
  if (state === 'play') { drawMap(); drawTuto(); }
  if (touch.on && state === 'play') drawTouch();
}
function renderSub() { // commandes, options, placement des boutons
  out.fillStyle = 'rgba(5,3,12,0.8)'; out.fillRect(OX, OY, W * S, H * S);
  if (state === 'btns') return drawBtnEdit();
  txt(state === 'opt' ? 'OPTIONS' : 'COMMANDES', W / 2, 30, 14, '#fff', 'center', '#4ff0ff');
  if (state === 'help') controlsHelp(62);
  drawMenu();
}
// ---------------------------------------------------------------- tutoriel, mini-carte, options
const TUTO = [ // de la tuile x0 à x1 du secteur 1 ; ok() valide l'étape
  { x0: 0, x1: 9, k: 'Flèches ou A / D : avancer', t: 'Glissez à gauche de l\'écran : avancer', ok: () => P.x > 8 * T },
  { x0: 8, x1: 20, k: 'Espace : sauter (maintenir = plus haut)', t: 'SAUT : sauter (maintenir = plus haut)', ok: () => P.x > 14 * T && P.y < 35 * T },
  { x0: 17, x1: 32, k: 'X ou clic gauche : tirer. La souris vise partout', t: 'TIR : tirer. Le stick donne la direction', ok: () => pbul.length > 0 },
  { x0: 31, x1: 45, k: 'Tirez sur les capsules flottantes : elles contiennent des bonus', t: 'Tirez sur les capsules flottantes : bonus !', ok: () => P.x > 43 * T },
  { x0: 43, x1: 57, k: 'C ou clic droit (maintenir) : arc électrique', t: 'ARC (maintenir) : rayon électrique', ok: () => P.arc },
  { x0: 60, x1: 95, k: 'Bas + Espace : descendre à travers une plateforme', t: 'Stick bas + SAUT : traverser une plateforme', ok: () => P.drop > 0, when: () => P.onGround && tget(Math.floor((P.x + 6) / T), Math.floor((P.y + P.h + 1) / T)) === ONEWAY },
  { x0: 130, x1: 141, k: 'Maj : mode boule, pour passer dans les tunnels', t: 'GYRO : mode boule, pour passer dans les tunnels', ok: () => P.rolled, y: 30 },
  { x0: 184, x1: 226, k: 'V : bombe Nova, elle nettoie tout l\'écran', t: 'NOVA : elle nettoie tout l\'écran', ok: () => novaFx > 0 },
];
let tip = null, tipA = 0;
function updateTuto(dt) {
  let cur = null;
  if (save.tuto && sector === 0 && !bossLocked && !P.dead) TUTO.forEach((q, i) => {
    if (save.tut >> i & 1) return; const x = P.x / T;
    if (q.ok()) { if (x >= q.x0 - 1 || i > 1) { save.tut |= 1 << i; writeSave(); } return; }
    if (!cur && x >= q.x0 && x <= q.x1 && (!q.y || P.y > q.y * T) && (!q.when || q.when())) cur = q;
  });
  if (cur) tip = cur; tipA = clamp(tipA + (cur ? 4 : -4) * dt, 0, 1); if (!tipA) tip = null;
}
function drawTuto() {
  if (!tip || banner) return; const s = touch.on ? tip.t : tip.k; out.font = `bold ${Math.round(7 * S)}px "Trebuchet MS", "Segoe UI", sans-serif`; const w = out.measureText(s).width / S + 22, y = 40;
  out.globalAlpha = tipA; out.fillStyle = 'rgba(10,6,24,0.82)'; out.fillRect(OX + (W / 2 - w / 2) * S, OY + (y - 8) * S, w * S, 16 * S); out.fillStyle = '#4ff0ff'; out.fillRect(OX + (W / 2 - w / 2) * S, OY + (y - 8) * S, 2 * S, 16 * S); txt(s, W / 2 + 1, y, 7, '#ffffff', 'center'); out.globalAlpha = 1;
}
// mini-carte : ne montre que les zones déjà explorées
const mapCvs = mkc(1, 1); let mapSeen = null, mapC = null, mapLast = -1;
function resetMap() { mapCvs.width = LW; mapCvs.height = LH; mapC = mapCvs.getContext('2d'); mapSeen = new Uint8Array(LW * LH); mapLast = -1; }
function updateMap() {
  const px = Math.floor((P.x + 6) / T), py = Math.floor((P.y + 8) / T), k = py * LW + px; if (k === mapLast) return; mapLast = k;
  for (let y = Math.max(0, py - 9); y <= Math.min(LH - 1, py + 9); y++) for (let x = Math.max(0, px - 14); x <= Math.min(LW - 1, px + 14); x++) {
    const i = y * LW + x; if (mapSeen[i]) continue; mapSeen[i] = 1; const t = map[i];
    mapC.fillStyle = t === ONEWAY ? '#8fa0c4' : isHazard(t) ? '#ff4f8b' : t === BREAK ? '#ffb43d' : isSolid(t) ? (isSolid(tget(x, y - 1)) ? 'rgba(90,70,130,0.9)' : '#3fe0c5') : 'rgba(20,14,40,0.75)'; mapC.fillRect(x, y, 1, 1);
  }
}
function drawMap() {
  if (!save.map || bossLocked) return; const w = 72, h = 32, x0 = W - w - 8, y0 = 27, sx = clamp(P.x / T - w / 2, 0, LW - w), sy = clamp(P.y / T - h / 2, 0, LH - h), at = (X, Y) => [OX + (x0 + X - sx) * S, OY + (y0 + Y - sy) * S];
  out.fillStyle = 'rgba(8,5,20,0.5)'; out.fillRect(OX + x0 * S, OY + y0 * S, w * S, h * S); out.imageSmoothingEnabled = false; out.globalAlpha = 0.85; out.drawImage(mapCvs, sx, sy, w, h, OX + x0 * S, OY + y0 * S, w * S, h * S);
  const dot = (X, Y, r, c) => { if (X < sx || X > sx + w || Y < sy || Y > sy + h) return; const [a, b] = at(X, Y); out.fillStyle = c; out.fillRect(a - r * S / 2, b - r * S / 2, r * S, r * S); };
  for (const e of ents) if (e.type === 'check') dot(e.x / T, e.y / T + 1, 2, e.on ? '#4ff0ff' : '#7a6aa8'); else if (e.type === 'pod' && mapSeen[Math.floor(e.y / T) * LW + Math.floor(e.x / T)]) dot(e.x / T + 0.5, e.y / T, 1.6, '#ffd36b');
  dot(ARENA + 12, 32, 4, '#ff3d6a'); if (Math.floor(clock * 4) % 4) dot(P.x / T + 0.4, P.y / T + 0.6, 2.6, '#ffffff');
  out.globalAlpha = 1; out.strokeStyle = 'rgba(160,180,255,0.4)'; out.lineWidth = Math.max(1, S * 0.4); out.strokeRect(OX + x0 * S, OY + y0 * S, w * S, h * S);
}
const QN = ['AUTO', 'HAUTE', 'ÉCO'], BS = [0.8, 1, 1.2, 1.4], BA = [0.12, 0.25, 0.5], onoff = v => v ? 'OUI' : 'NON', gauge = v => '■'.repeat(v) + '□'.repeat(10 - v);
function setOpt(k, v) { save[k] = v; writeSave(); applyOpts(); }
function applyOpts() { AU.setVol(save.mus / 10, save.sfx / 10); lowQ = save.q === 2; slowT = 0; }
function optDef() {
  const cyc = (k, n) => d => setOpt(k, (save[k] + d + n) % n), it = (label, k, n) => ({ label, act: () => cyc(k, n)(1), adj: cyc(k, n) }), vol = (label, k) => { const f = d => setOpt(k, clamp(save[k] + d, 0, 10)); return { label: `${label} ${gauge(save[k])}`, act: () => setOpt(k, (save[k] + 1) % 11), adj: f }; };
  const items = [vol('MUSIQUE', 'mus'), vol('EFFETS', 'sfx'), it(`LUMIÈRE ET REFLETS : ${QN[save.q]}`, 'q', 3), it(`AIDE SI ÉCHECS RÉPÉTÉS : ${onoff(save.assist)}`, 'assist', 2), it(`MINI-CARTE : ${onoff(save.map)}`, 'map', 2),
    { label: `CONSEILS DU DÉBUT : ${onoff(save.tuto)}`, act: () => tutoAdj(), adj: () => tutoAdj() }];
  if (touch.on) items.push(it(`TAILLE DES BOUTONS : ${['PETITE', 'NORMALE', 'GRANDE', 'TRÈS GRANDE'][save.bs]}`, 'bs', 4), it(`BOUTONS : ${['DISCRETS', 'NORMAUX', 'BIEN VISIBLES'][save.ba]}`, 'ba', 3), { label: 'DÉPLACER LES BOUTONS', act: () => { state = 'btns'; } });
  items.push({ label: 'RETOUR', act: closeHelp }); return { y: 62, items };
}
function tutoAdj() { save.tut = 0; setOpt('tuto', save.tuto ? 0 : 1); }
// boutons tactiles : position personnalisable
const btnPos = b => { const q = save.btn[b.id]; return q ? { x: q[0] * cvs.width, y: q[1] * cvs.height } : { x: b.rx * cvs.width, y: b.ry * cvs.height }; };
const btnR = b => b.r * BS[save.bs] * Math.min(cvs.width, cvs.height);
let dragB = null;
function editTouch(e) {
  if (e.type === 'touchstart') { const t = e.changedTouches[0], id = btnAt(t.clientX * DPR, t.clientY * DPR); dragB = id ? { id, t: t.identifier } : null; }
  for (const t of e.touches) if (dragB && t.identifier === dragB.t) save.btn[dragB.id] = [clamp(t.clientX * DPR / cvs.width, 0.03, 0.97), clamp(t.clientY * DPR / cvs.height, 0.05, 0.95)];
  if (e.type === 'touchend' && dragB) { dragB = null; writeSave(); }
}
function drawBtnEdit() {
  out.fillStyle = 'rgba(5,3,12,0.88)'; out.fillRect(OX, OY, W * S, H * S); txt('PLACEZ LES BOUTONS', W / 2, 24, 12, '#fff', 'center', '#4ff0ff'); txt('Faites glisser chaque bouton. Le stick apparaît sous le doigt, dans la moitié gauche.', W / 2, 40, 5.5, '#d9e3f0', 'center'); drawMenu(); drawTouch();
}

function controlsHelp(y0) {
  if (touch.on) {
    const L = [
      ['Stick (moitié gauche)', 'bouger · viser haut / bas · accroupi'],
      ['SAUT', 'sauter (stick bas + SAUT : traverser)'],
      ['TIR · ARC', 'tirer · arc électrique (maintenir)'],
      ['GYRO', 'boule, puis TIR pour poser des mines'],
      ['NOVA · ARME', 'smart bomb · changer d\'arme'],
      ['Manette Bluetooth', 'A saut · X/RT tir · LB arc · B gyro · Y nova · stick droit = visée'],
    ];
    L.forEach(([a, b], i) => { txt(a, W / 2 - 8, y0 + i * 12, 6, '#ffd36b', 'right'); txt(b, W / 2 + 8, y0 + i * 12, 6, '#d9e3f0', 'left'); });
    return;
  }
  const L = [
    ['Bouger / viser', 'Flèches ou WASD · souris'],
    ['Sauter', 'Espace / Z  (Bas+Saut : traverser)'],
    ['Tirer', 'X / J / clic gauche'],
    ['Arc électrique (maintenir)', 'C / K / clic droit'],
    ['Gyro (boule) · mines', 'Maj / L  puis Tirer'],
    ['Nova (smart bomb)', 'V / N'],
    ['Changer d\'arme', 'Q / Tab'],
    ['Pause · Son · Plein écran', 'Entrée · M · F'],
  ];
  L.forEach(([a, b], i) => { txt(a, W / 2 - 8, y0 + i * 11, 6, '#ffd36b', 'right'); txt(b, W / 2 + 8, y0 + i * 11, 6, '#d9e3f0', 'left'); });
  txt('Manette : A saut · X/RT tir · LB/LT arc · B gyro · Y nova · RB arme · stick droit = visée 360°', W / 2, y0 + L.length * 11 + 4, 5, '#9fb0d0', 'center');
}
function drawTouch() {
  const m = Math.min(cvs.width, cvs.height);
  out.lineWidth = 2;
  for (const b of TBTN) {
    const { x, y } = btnPos(b), r = btnR(b);
    out.globalAlpha = touch.btn[b.id] || (dragB && dragB.id === b.id) ? 0.7 : BA[save.ba];
    out.fillStyle = '#1a1129'; out.beginPath(); out.arc(x, y, r, 0, 7); out.fill();
    out.strokeStyle = '#4ff0ff'; out.stroke();
    out.globalAlpha = 0.8; out.fillStyle = '#fff'; out.font = `bold ${Math.round(r * 0.45)}px sans-serif`; out.textAlign = 'center'; out.textBaseline = 'middle'; out.fillText(b.label, x, y);
  }
  const st = touch.stick;
  if (st) {
    out.globalAlpha = 0.3; out.strokeStyle = '#4ff0ff'; out.beginPath(); out.arc(st.ox, st.oy, m * 0.08, 0, 7); out.stroke();
    out.fillStyle = '#4ff0ff'; out.beginPath(); out.arc(st.x, st.y, m * 0.035, 0, 7); out.fill();
  }
  out.globalAlpha = 1;
}
function renderTitle() {
  // décor animé
  cam = cam || { x: 0, y: 0 };
  const cx = (stateT * 20) % 3000;
  drawBackground(cx, 200);
  out.setTransform(1, 0, 0, 1, 0, 0);
  out.fillStyle = '#05030c'; out.fillRect(0, 0, cvs.width, cvs.height);
  out.imageSmoothingEnabled = false; out.drawImage(buf, OX, OY, W * S, H * S);
  out.drawImage(vignette, 0, 0);
  out.fillStyle = 'rgba(5,3,12,0.5)'; out.fillRect(OX, OY, W * S, H * S);
  if (isSub()) return renderSub();
  txt('ARCFALL', W / 2, 42, 34, '#ffffff', 'center', '#ff8a3d');
  if (state === 'bye') {
    txt('À bientôt !', W / 2, 88, 14, '#ffd36b', 'center', '#ff8a3d');
    txt('Vous pouvez fermer cet onglet.', W / 2, 112, 7, '#d9e3f0', 'center');
    drawMenu(); return;
  }
  txt(`— ${LEVELS.length} secteurs à libérer —`, W / 2, 66, 7, '#ffd36b', 'center');
  const dots = LEVELS.map((l, i) => i <= save.unlocked ? '◆' : '◇').join(' ');
  txt(dots, W / 2, 80, 7, '#7ff6ff', 'center');
  drawMenu();
  txt(touch.on ? 'Touchez une option · ◀ ▶ pour changer' : '↑↓ choisir · ←→ changer · Entrée / Espace valider', W / 2, H - 22, 5, '#9fb0d0', 'center');
  if (best) txt(`Record : ${best}`, W / 2, H - 10, 6, '#9fb0d0', 'center');
}
function renderOver() {
  out.fillStyle = 'rgba(5,3,12,0.75)'; out.fillRect(OX, OY, W * S, H * S);
  txt('MISSION ÉCHOUÉE', W / 2, 72, 18, '#ff3d6a', 'center', '#ff3d6a');
  txt(`Score : ${score}`, W / 2, 100, 8, '#fff', 'center');
  drawMenu();
}
function renderWin() {
  out.fillStyle = 'rgba(5,3,12,0.7)'; out.fillRect(OX, OY, W * S, H * S);
  const last = sector === LEVELS.length - 1;
  txt(last ? 'ARCFALL EST LIBÉRÉ !' : `SECTEUR ${sector + 1} LIBÉRÉ !`, W / 2, 40, last ? 18 : 20, '#ffffff', 'center', '#ff8a3d');
  const lines = [
    ['Temps', last ? `${fmtTime(time)} (total ${fmtTime(runTime)})` : fmtTime(time)], ['Éclats', `${shards} / ${shardsTotal}`], ['Secrets', `${secretsFound} / ${SECRETS.length}`],
    ['Bonus', `${P.bonus || 0}`], ['Score', `${score}`],
  ];
  lines.forEach(([a, b], i) => { txt(a, W / 2 - 6, 70 + i * 14, 8, '#ffd36b', 'right'); txt(b, W / 2 + 6, 70 + i * 14, 8, '#fff', 'left'); });
  if (P.record) txt('NOUVEAU RECORD !', W / 2, 150, 9, '#4ff0ff', 'center', '#4ff0ff');
  if (last) txt('Merci d\'avoir joué !', W / 2, 162, 7, '#ffd36b', 'center');
  drawMenu();
}

// ---------------------------------------------------------------- boucle
state = 'title'; stateT = 0; cam = { x: 0, y: 0 }; time = 0;
let clock = 0;
let last = performance.now(), acc = 0;
const STEP = 1 / 60;
function frame(now) {
  if (state === 'play' && save.q === 0 && !lowQ && !document.hidden) { slowT = Math.max(0, slowT + (now - last > 24 ? 1 : -0.5)); if (slowT > 150) lowQ = true; } // appareil lent : on allège la lumière
  acc += Math.min(0.1, (now - last) / 1000); clock += Math.min(0.1, (now - last) / 1000); last = now;
  while (acc >= STEP) { readInput(); update(STEP); acc -= STEP; }
  render();
  requestAnimationFrame(frame);
}
applyOpts(); Music.play('title');
requestAnimationFrame(frame);

// accès pour les tests automatisés
window.__arcfall = {
  get state() { return state; }, get P() { return P; }, get cam() { return cam; }, get boss() { return boss; }, get score() { return score; },
  start(n = 0) { startGame(n); },
  get sector() { return sector; }, get route() { return ROUTE.slice(); }, get arena() { return ARENA; }, get LW() { return LW; },
  get menu() { const m = menuDef(); return m && { y: m.y, sel: menuSel, items: m.items.map(i => i.label) }; },
  get save() { return { ...save }; },
  tile: (x, y) => tget(x, y),
  warp(tx, ty) { P.x = tx * T; P.y = ty * T - P.h; snapCam(); },
  god() { P.maxhp = P.hp = 99999; P.inv = 1e9; },
  keys, get lowQ() { return lowQ; }, get fails() { return fails; }, set hp(v) { P.hp = v; P.inv = 0; }, hurt(d) { P.inv = 0; hurtPlayer(d, P.x); },
  perf(n = 60) { const t = performance.now(); for (let i = 0; i < n; i++) render(); out.getImageData(0, 0, 1, 1); return (performance.now() - t) / n; },
};
})();
