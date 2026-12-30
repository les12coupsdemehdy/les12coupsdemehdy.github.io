// ROLLZERK — sons synthétisés (aucun fichier, aucune licence)
import { compose } from './musique.js';
let ac, rg, rf, mg, mus, cg, vol = { bruit: .8, musique: .6 };
// courbe douce : à mi-course, on entend bien « moitié moins fort »
const courbe = x => x * x;
export function setVolume(b, m) { vol = { bruit: b, musique: m }; if (!ac) return; const t = ac.currentTime; mg.gain.setTargetAtTime(courbe(b), t, .03); mus.gain.setTargetAtTime(courbe(m) * .9, t, .05); if (m > 0) joue(voulu); }
export function initAudio() {
  if (ac) { if (ac.state !== 'running') ac.resume?.(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); mg = ac.createGain(); mg.gain.value = courbe(vol.bruit); mg.connect(ac.destination); mus = ac.createGain(); mus.gain.value = courbe(vol.musique) * .9; mus.connect(ac.destination); ac.resume?.();
  const b = ac.createBuffer(1, ac.sampleRate*3, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l*.96 + (Math.random()*2-1)*.2; d[i] = l; }
  const loop = (f, q, t) => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; const F = ac.createBiquadFilter(); F.type = t; F.frequency.value = f; F.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(F).connect(g).connect(mg); s.start(); return [F, g]; };
  [rf, rg] = loop(300, .8, 'bandpass'); [, cg] = loop(900, .5, 'bandpass'); joue(voulu);
}
// --- musique : une boucle à la fois, en fondu ; les deux dernières restent en mémoire
let voulu = 'menu', actuel = null, calcul = null; const prets = new Map();
export function joue(nom) {
  voulu = nom; if (!ac || !(vol.musique > 0) || actuel?.nom === nom) return; const b = prets.get(nom); if (b) return lanceBoucle(nom, b); if (calcul) return;
  calcul = nom; compose(nom).then(({ v, sr, N }) => { const x = ac.createBuffer(2, N, sr); v.forEach((o, k) => x.copyToChannel(o, k)); prets.set(nom, x); for (const k of prets.keys()) if (prets.size > 2 && k !== nom && k !== actuel?.nom) prets.delete(k); }).catch(() => { prets.set(nom, null); }).finally(() => { calcul = null; if (voulu === nom) { if (prets.get(nom)) lanceBoucle(nom, prets.get(nom)); } else joue(voulu); });
}
function lanceBoucle(nom, b) { const t = ac.currentTime; if (actuel) { const a = actuel; a.g.gain.cancelScheduledValues(t); a.g.gain.setTargetAtTime(0, t, .35); a.s.stop(t + 2); } const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .9); s.connect(g).connect(mus); s.start(); actuel = { nom, s, g }; }
let dern = 1; export function allure(x) { if (!actuel || x === dern) return; dern = x; actuel.s.playbackRate.setTargetAtTime(x, ac.currentTime, .4); } // dernier tour : ça s'accélère
document.addEventListener('visibilitychange', () => { if (!ac) return; if (document.hidden) ac.suspend?.(); else ac.resume?.(); });
export function rolling(v, contact, crowd) { if (!ac) return; const t = ac.currentTime; rg.gain.setTargetAtTime(contact ? Math.min(.9, v*.045) : 0, t, .06); rf.frequency.setTargetAtTime(160 + v*42, t, .08); cg.gain.setTargetAtTime(crowd, t, .5); }
export function click(v) { if (!ac || !vol.bruit) return; const t = ac.currentTime, a = Math.min(.45, v*.05); for (const [f, k] of [[2300 + Math.random()*900, 1], [4700 + Math.random()*1200, .5]]) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; g.gain.setValueAtTime(a*k, t); g.gain.exponentialRampToValueAtTime(.0005, t + .07); o.connect(g).connect(mg); o.start(t); o.stop(t + .08); } }
const glisse = (f0, f1, d, v, type) => { if (!ac || !vol.bruit) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(mg); o.start(t); o.stop(t + d + .02); };
export const boing = v => glisse(260, 620, .16, .3*v, 'triangle'), turbo = () => glisse(180, 1100, .4, .16, 'sawtooth');
export function beep(f, d = .15, v = .25, type = 'square') { if (!ac || !vol.bruit) return; const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(mg); o.start(t); o.stop(t + d); }
export function fanfare() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => beep(f, .35, .2, 'triangle'), i*130)); }
export const etat = () => ({ voulu, joue: actuel?.nom, ctx: ac?.state, musique: mus?.gain.value, bruit: mg?.gain.value });
