// ROLLZERK — sons synthétisés (aucun fichier, aucune licence)
let ac, roll, rg, rf, mg, cg, on = true;
export const setSound = v => { on = v; if (mg) mg.gain.value = v ? .8 : 0; };
export function initAudio() {
  if (ac) { ac.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); mg = ac.createGain(); mg.gain.value = on ? .8 : 0; mg.connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate*3, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l*.96 + (Math.random()*2-1)*.2; d[i] = l; }
  const loop = (f, q, t) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const F = ac.createBiquadFilter(); F.type = t; F.frequency.value = f; F.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(F).connect(g).connect(mg); s.start(); return [F, g]; };
  [rf, rg] = loop(300, .8, 'bandpass'); [, cg] = loop(900, .5, 'bandpass');
}
export function rolling(v, contact, crowd) { if (!ac) return; const t = ac.currentTime; rg.gain.setTargetAtTime(contact ? Math.min(.9, v*.045) : 0, t, .06); rf.frequency.setTargetAtTime(160 + v*42, t, .08); cg.gain.setTargetAtTime(crowd, t, .5); }
export function click(v) { if (!ac || !on) return; const t = ac.currentTime, a = Math.min(.45, v*.05); for (const [f, k] of [[2300 + Math.random()*900, 1], [4700 + Math.random()*1200, .5]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(a*k, t); g.gain.exponentialRampToValueAtTime(.0005, t + .07); o.connect(g).connect(mg); o.start(t); o.stop(t + .08); } }
export function beep(f, d = .15, v = .25, type = 'square') { if (!ac || !on) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(mg); o.start(t); o.stop(t + d); }
export function fanfare() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .35, .2, 'triangle'), i*130)); }
