// ROLLZERK — musique composée par le code (aucun fichier, aucun droit d'auteur) : une boucle par univers, calculée une fois puis jouée en continu.
// ton : note de base (MIDI) ; acc : suite d'accords en demi-tons ; bat : style de batterie ; lead : timbre
export const AMBIANCES = {
  menu:   { bpm: 100, ton: 45, acc: [[0, 3, 7, 10], [-4, 0, 3, 7], [3, 7, 10, 14], [-2, 2, 5, 9]], bat: 'doux', arp: [0, 2, 1, 3, 2, 1, 3, 2], lead: 'triangle', nappe: .8 },
  f1:     { bpm: 128, ton: 41, acc: [[0, 3, 7, 10], [0, 3, 7, 10], [-4, 0, 3, 7], [-2, 2, 5, 10]], bat: 'droit', arp: [0, 1, 2, 3, 2, 1, 3, 2], lead: 'sawtooth', nappe: .5 },
  stade:  { bpm: 132, ton: 43, acc: [[0, 3, 7, 12], [-4, 0, 3, 8], [-9, -2, 3, 7], [-2, 2, 5, 10]], bat: 'droit', arp: [0, 0, 2, 0, 3, 0, 2, 1], lead: 'square', nappe: .6 },
  espace: { bpm: 112, ton: 38, acc: [[0, 7, 10, 14], [-4, 3, 7, 12], [-7, 0, 5, 9], [-5, 2, 7, 10]], bat: 'casse', arp: [0, 2, 3, 1, 3, 2, 0, 3], lead: 'triangle', nappe: 1 },
  sable:  { bpm: 118, ton: 40, acc: [[0, 4, 7, 10], [1, 5, 8, 12], [0, 4, 7, 10], [-2, 1, 5, 8]], bat: 'tribal', arp: [0, 1, 3, 1, 2, 1, 0, 2], lead: 'sawtooth', nappe: .5 },
  neige:  { bpm: 122, ton: 45, acc: [[0, 3, 7, 14], [-4, 3, 7, 12], [-2, 2, 5, 14], [3, 7, 10, 14]], bat: 'casse', arp: [3, 2, 1, 2, 3, 1, 0, 1], lead: 'triangle', nappe: .9 },
  foret:  { bpm: 120, ton: 43, acc: [[0, 3, 7, 10], [5, 9, 12, 15], [-2, 2, 5, 9], [0, 3, 7, 12]], bat: 'tribal', arp: [0, 2, 1, 2, 3, 2, 1, 2], lead: 'square', nappe: .6 }
};
const hz = m => 440 * 2 ** ((m - 69) / 12);
export async function compose(nom, sr = 32000) {
  const A = AMBIANCES[nom] || AMBIANCES.f1, T = 60 / A.bpm, P = T / 4, MES = 16, D = MES * 4 * T, N = Math.round(D * sr), Q = 2.5; // Q : queue de réverbération, repliée au début pour une boucle sans couture
  const O = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new O(2, N + Math.round(Q * sr), sr), sortie = c.createGain(); sortie.gain.value = .5; sortie.connect(c.destination);
  let g0 = 7; const al = () => (g0 = g0 * 16807 % 2147483647) / 2147483647, bruit = c.createBuffer(1, sr, sr), bd = bruit.getChannelData(0); for (let i = 0; i < sr; i++) bd[i] = al() * 2 - 1;
  // écho en triolets pointés
  const echo = c.createDelay(1), re = c.createGain(), ec = c.createBiquadFilter(), env = c.createGain(); echo.delayTime.value = P * 3; re.gain.value = .38; ec.type = 'lowpass'; ec.frequency.value = 2600; env.connect(echo); echo.connect(ec).connect(re).connect(echo); ec.connect(sortie);
  // tout sauf la grosse caisse « respire » avec elle
  const pompe = c.createGain(); pompe.connect(sortie);
  const note = (t, f, d, type, v, coupe, dest, o = {}) => { const s = c.createOscillator(), g = c.createGain(), F = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : null; s.type = type; s.frequency.value = f; s.detune.value = o.d || 0; F.type = 'lowpass'; F.Q.value = o.q || 1; F.frequency.setValueAtTime(coupe * (o.ouvre || 1), t); if (o.ouvre) F.frequency.exponentialRampToValueAtTime(coupe, t + d * .8); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + (o.a || .005)); g.gain.setValueAtTime(v, t + Math.max(o.a || .005, d * (o.tenue || .3))); g.gain.exponentialRampToValueAtTime(.0004, t + d); s.connect(F).connect(g); if (p) { p.pan.value = o.pan || 0; g.connect(p).connect(dest); if (o.e) { const h = c.createGain(); h.gain.value = o.e; p.connect(h).connect(env); } } else g.connect(dest); s.start(t); s.stop(t + d + .02); };
  const souffle = (t, d, v, type, f, q = .8, dest = sortie) => { const s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = bruit; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0005, t + d); s.connect(F).connect(g).connect(dest); s.start(t, al() * .8); s.stop(t + d + .02); };
  const caisse = (t, v = .95) => { const s = c.createOscillator(), g = c.createGain(); s.frequency.setValueAtTime(155, t); s.frequency.exponentialRampToValueAtTime(46, t + .11); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .34); s.connect(g).connect(sortie); s.start(t); s.stop(t + .36); pompe.gain.setValueAtTime(.42, t); pompe.gain.linearRampToValueAtTime(1, t + T * .72); };
  const claire = (t, v = .34) => { souffle(t, .19, v, 'highpass', 1500); note(t, 190, .11, 'triangle', v * .8, 900, sortie); }, charley = (t, v, d = .045) => souffle(t, d, v, 'highpass', 8200), tom = (t, f, v) => { const s = c.createOscillator(), g = c.createGain(); s.frequency.setValueAtTime(f * 1.5, t); s.frequency.exponentialRampToValueAtTime(f, t + .09); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .26); s.connect(g).connect(sortie); s.start(t); s.stop(t + .28); };
  const doux = A.bat === 'doux';
  for (let m = 0; m < MES; m++) {
    const t0 = m * 4 * T, ch = A.acc[m % 4], bloc = m >> 2, plein = bloc !== 2, fin = m % 4 === 3; // 4 parties : pose, monte, respire, explose
    // nappe
    ch.forEach((n, i) => { for (const d of [-7, 7]) note(t0, hz(A.ton + 12 + n), 4 * T * 1.04, 'sawtooth', .1 * A.nappe, bloc === 2 ? 1500 : 850, pompe, { d, a: .35, tenue: .85, pan: (i - 1.5) * .35 * Math.sign(d) }); });
    // basse
    const basse = doux ? [0, 6, 8, 14] : [0, 2, 3, 6, 8, 10, 11, 14]; if (plein) basse.forEach((k, i) => { const n0 = A.ton - 12 + ch[0], f = hz((n0 < 28 ? n0 + 12 : n0) + (i % 4 === 3 ? 12 : 0)); note(t0 + k * P, f, P * 1.7, 'sawtooth', .3, 340, pompe, { ouvre: bloc === 3 ? 5 : 3.2, q: 6, tenue: .4 }); note(t0 + k * P, f / 2 < 30 ? f : f / 2, P * 1.7, 'sine', .22, 400, pompe, { tenue: .5 }); });
    // arpège
    if (bloc || doux) for (let k = 0; k < 16; k++) { if (doux && k % 2) continue; const n = ch[A.arp[(k + (fin ? 3 : 0)) % 8]], oct = bloc === 3 && k % 8 > 3 ? 36 : 24; note(t0 + k * P, hz(A.ton + oct + n), P * 1.5, A.lead, (A.lead === 'triangle' ? .34 : .13) * (k % 4 ? .75 : 1), bloc === 2 ? 1300 + m % 4 * 700 : 2600, pompe, { pan: Math.sin(k * 1.7) * .5, e: .45, q: 3 }); }
    // mélodie sur la dernière partie
    if (bloc === 3 && !doux) [[0, 3, 3], [3, 2, 3], [6, 1, 4], [10, 2, 2], [12, 3, 4]].forEach(([k, i, l]) => { for (const d of [-9, 9]) note(t0 + k * P, hz(A.ton + 24 + ch[i]), l * P, 'sawtooth', .12, 3200, pompe, { d, e: .5, a: .012, tenue: .6, pan: d / 30 }); });
    // batterie
    for (let k = 0; k < 16; k++) { const t = t0 + k * P;
      if (doux) { if (k % 8 === 0 && m > 1) caisse(t, .5); if (k % 4 === 2) charley(t, .05); if (k % 8 === 4 && m > 3) claire(t, .1); continue; }
      if (!plein) { if (k % 4 === 2) charley(t, .08, .1); if (m % 4 > 1 && k % 8 === 0) caisse(t, .7); if (fin && k >= 8) claire(t, .06 + (k - 8) * .03); continue; }
      if (A.bat === 'casse' ? [0, 6, 10].includes(k) : A.bat === 'tribal' ? [0, 3, 8, 11].includes(k) : k % 4 === 0) caisse(t, .8); if (k === 4 || k === 12) claire(t); charley(t, k % 4 === 2 ? .15 : .055, k % 4 === 2 ? .1 : .035);
      if (A.bat === 'tribal' && [2, 6, 7, 13, 14].includes(k)) tom(t, [150, 120, 98, 150, 110][[2, 6, 7, 13, 14].indexOf(k)], .3); if (fin && bloc === 1 && k > 11) tom(t, 190 - (k - 12) * 30, .34);
    }
    if (m === 0 || m === 12) souffle(t0, 1.9, .16, 'highpass', 5200, .5); if (m === 11 && !doux) { const s = c.createBufferSource(), F = c.createBiquadFilter(), g = c.createGain(); s.buffer = bruit; s.loop = true; F.type = 'bandpass'; F.Q.value = 1.5; F.frequency.setValueAtTime(400, t0); F.frequency.exponentialRampToValueAtTime(7000, t0 + 4 * T); g.gain.setValueAtTime(.001, t0); g.gain.exponentialRampToValueAtTime(.16, t0 + 4 * T); s.connect(F).connect(g).connect(sortie); s.start(t0); s.stop(t0 + 4 * T); }
  }
  const b = await new Promise((ok, ko) => { c.oncomplete = e => ok(e.renderedBuffer); const p = c.startRendering(); p?.then?.(ok, ko); });
  // replie la queue et met tout le monde au même niveau
  let e = 0, pic = 0; const v = [0, 1].map(k => { const x = b.getChannelData(k), o = x.slice(0, N); for (let i = N; i < x.length; i++) o[i - N] += x[i]; for (let i = 0; i < N; i++) { e += o[i] * o[i]; pic = Math.max(pic, Math.abs(o[i])); } return o; });
  const gain = Math.min(.16 / Math.sqrt(e / (2 * N)), 1.6 / pic); for (const o of v) for (let i = 0; i < N; i++) { const x = o[i] * gain; o[i] = Math.abs(x) < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((Math.abs(x) - .7) / .28)); }
  return { v, sr, N };
}
