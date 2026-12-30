// ROLLZERK — défi : même piste, même grille, mêmes bots pour tout le monde. Le serveur rejoue la course à partir des touches.
import { buildTrack, validTrack } from './track.js';
import { Sim } from './physics.js';
export const PAS = 4, MAXT = 240;           // touches lues 60 fois par seconde ; durée maximale classée, en secondes
export const applique = (m, c) => { const k = m.ctl; if (m.done) return; k.st = (c & 2 ? 1 : 0) - (c & 1 ? 1 : 0); k.bo = c & 4 ? 1 : 0; k.br = c & 8 ? 1 : 0; };
export const compresse = a => { let o = '', i = 0; while (i < a.length) { let n = 1; while (i + n < a.length && a[i + n] === a[i]) n++; o += (o && ',') + a[i].toString(16) + n.toString(36); i += n; } return o; };
export function decompresse(s) { if (typeof s !== 'string' || s.length > 60000 || !/^[0-9a-f][0-9a-z]{1,4}(,[0-9a-f][0-9a-z]{1,4})*$/.test(s)) return null; const o = []; for (const x of s.split(',')) { const c = parseInt(x[0], 16), n = parseInt(x.slice(1), 36); if (!(n > 0) || o.length + n > MAXT * 60) return null; for (let i = 0; i < n; i++) o.push(c); } return o; }
export function defiValide(d) { return !!d && validTrack(d.piste) && Number.isInteger(d.tours) && d.tours >= 1 && d.tours <= 5 && Number.isInteger(d.graine) && d.graine >= 0 && d.graine < 4294967296 && Number.isInteger(d.billes) && d.billes >= 2 && d.billes <= 12; }
export function rejoue(d, touches) { // renvoie le résultat calculé, jamais celui annoncé par le joueur
  if (!defiValide(d)) return { ok: false, raison: 'défi invalide' }; const a = decompresse(touches); if (!a) return { ok: false, raison: 'touches illisibles' };
  const s = new Sim(buildTrack(d.piste), Array.from({ length: d.billes }, (_, i) => ({ bot: i > 0 })), { laps: d.tours, seed: d.graine, bots: true }), m = s.m[0]; s.started = true;
  for (let n = 0; n < a.length * PAS && !m.done; n++) { if (n % PAS === 0) applique(m, a[n / PAS]); s.step(); s.hits.length = s.news.length = 0; }
  if (!m.done) return { ok: false, raison: 'course non terminée' }; return { ok: true, temps: Math.round(m.done * 1000) / 1000, meilleurTour: m.bestLap ? Math.round(m.bestLap * 1000) / 1000 : null, place: 1 + s.m.filter(x => x !== m && x.done && x.done < m.done).length, billes: d.billes };
}
