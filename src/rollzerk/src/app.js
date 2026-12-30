// ROLLZERK — menus, écurie, championnats, salons, classement
import { Engine } from './engine.js';
import { LOOK } from './world.js';
import { WORLDS, WORLD_KEYS, trackId, validTrack, rng, NB } from './track.js';
import { CONTOURS } from './contours.js';
import { PATTERNS, FINISH, cleanDesign, drawTexture } from './marble.js';
import * as snd from './audio.js';
import { compresse, defiValide, MAXT } from './defi.js';
import * as net from './net.js';
import * as monde from './monde.js';

const $ = s => document.querySelector(s), ui = $('#ui'), hud = $('#hud'), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('rz.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('rz.' + k, JSON.stringify(v)); } catch { /* navigation privée */ } } };
const fmt = t => !t ? '—' : `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, '0')}`, pick = a => a[Math.floor(Math.random() * a.length)], clampI = (x, a, b, d) => Number.isInteger(x) ? Math.max(a, Math.min(b, x)) : d;
const POINTS = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], D = (n, p, f, a, b, c, k = 0) => ({ n, p, f, a, b, c, k });
const BOTS = [
  ['Les Comètes', D('Halley', 'galaxie', 'verre', '#1b1464', '#8f5bff', '#4fe7ff', 11), D('Astra', 'spirale', 'perle', '#5b2be0', '#ffffff', '#ffd23f', 12)],
  ['Vipères', D('Venin', 'spirale', 'neon', '#0e3b1c', '#38ff5e', '#c8ff3f', 21), D('Croc', 'rayures', 'acier', '#1f8a3a', '#0c2b14', '#e6ff70', 22)],
  ['Lava Club', D('Magma', 'lave', 'neon', '#2a0806', '#ff4a12', '#ffc53a', 31), D('Braise', 'marbre', 'verre', '#7a130b', '#ff7a2a', '#ffe08a', 32)],
  ['Banquise', D('Givre', 'marbre', 'verre', '#bfe9ff', '#ffffff', '#4aa8e8', 41), D('Iceberg', 'oeil', 'verre', '#2a8ad8', '#ffffff', '#0b3f78', 42)],
  ['Boulons', D('Rivet', 'uni', 'acier', '#d8dde6', '#8a93a6', '#ffffff', 51), D('Vis Folle', 'damier', 'acier', '#c98a3c', '#6b4a1e', '#ffffff', 52)],
  ['Berlingot', D('Mimosa', 'rayures', 'perle', '#ffd84a', '#ffffff', '#ff8fb3', 61), D('Praline', 'pois', 'perle', '#ff8fb3', '#ffffff', '#ff3f7a', 62)],
  ['Foudre', D('Volt', 'eclair', 'neon', '#141a4a', '#ffe14a', '#ffffff', 71), D('Tonnerre', 'eclair', 'verre', '#3a1f8a', '#b9a0ff', '#ffffff', 72)],
  ['Safari', D('Zébulon', 'spirale', 'mat', '#ffffff', '#15131a', '#15131a', 81), D('Léo', 'pois', 'mat', '#e8a33c', '#5a3212', '#8a5420', 82)],
  ['Corsaires', D('Sabre', 'rayures', 'verre', '#14181f', '#e0202a', '#ffffff', 91), D('Boussole', 'oeil', 'verre', '#0f6b6b', '#ffd23f', '#ffffff', 92)],
  ['Guimauve', D('Nuage', 'marbre', 'perle', '#ffffff', '#ffc4dc', '#b8e4ff', 5), D('Câline', 'galaxie', 'perle', '#ffb0d0', '#ffffff', '#b8a0ff', 6)]
];
const newTeam = n => ({ n, m: [D('Zerk', 'spirale', 'verre', '#0a2f9e', '#3f9dff', '#dfeaff', 1), D('Rubis', 'marbre', 'verre', '#8f0f12', '#1a0608', '#ff5a4a', 2), D('Jade', 'spirale', 'verre', '#0c5a24', '#07140b', '#5dff7a', 3), D('Bolide', 'damier', 'acier', '#c9d0da', '#0d1118', '#ffffff', 4)] });
const cleanTeam = t => ({ n: String(t?.n || 'Mon équipe').slice(0, 18), m: [0, 1, 2, 3].map(i => cleanDesign(t?.m?.[i] || newTeam('').m[i])) });
const S = { // état sauvegardé sur l'appareil
  nick: String(store.get('nick', '')).slice(0, 16), teams: (store.get('teams', null) || [newTeam('Rollers FC')]).slice(0, 8).map(cleanTeam), team: 0,
  cfg: { world: 'f1', format: 'circuit', style: 'spectacle', variant: 0 }, laps: 3, count: 12, mine: 1, mode: 'pilote', bots: true, q: store.get('q', 'moyenne'), vol: { bruit: .8, musique: .6, ...(store.get('snd', true) ? {} : { bruit: 0, musique: 0 }), ...store.get('vol', {}) }, champ: store.get('champ', null),
  stats: { races: 0, wins: 0, podiums: 0, best: {}, ...store.get('stats', {}) }
};
Object.assign(S, store.get('last', {})); if (!validTrack(S.cfg)) S.cfg = { world: 'f1', format: 'circuit', style: 'spectacle', variant: 0 };
S.team = Math.min(store.get('team', 0), S.teams.length - 1); const team = () => S.teams[S.team], keep = () => { store.set('teams', S.teams); store.set('team', S.team); store.set('nick', S.nick); store.set('last', { cfg: S.cfg, laps: S.laps, count: S.count, mine: S.mine, mode: S.mode, bots: S.bots }); store.set('champ', S.champ); store.set('stats', S.stats); };
const label = c => `${WORLDS[c.world].nom} · ${c.format === 'circuit' ? 'Circuit' : 'Rallye'} ${c.style === 'classique' ? 'classique' : 'spectaculaire'} ${'ABCDEFGH'[c.variant]}`;
const thumbs = new Map(), ball = d => { const k = JSON.stringify(d); if (thumbs.size > 300) thumbs.clear(); if (!thumbs.has(k)) thumbs.set(k, drawTexture(d, 128).toDataURL()); return `<span class="ball" style="background-image:url(${thumbs.get(k)})"></span>`; };
let toastT; const toast = m => { const t = $('#toast'); t.textContent = m; t.className = 'on'; clearTimeout(toastT); toastT = setTimeout(() => t.className = '', 2600); };
const X = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M4 4l12 12M16 4L4 16"/></svg>';

let E; try { E = new Engine($('#cv'), S.q); } catch (e) { $('#boot').textContent = 'Ton navigateur ne peut pas afficher la 3D (WebGL désactivé).'; throw e; }
if (location.hostname === 'localhost') window.__rz = { E, S }; snd.setVolume(S.vol.bruit, S.vol.musique);
if (location.hostname === 'localhost') window.__snd = snd;
let screen = '', lobby = null, race = null, acts = {};
const wide = () => innerWidth >= 800;
function show(name, html, a = {}, tall = false) { screen = name; if (name !== 'pause' && name !== 'res') { snd.joue('menu'); snd.allure(1); } acts = a; hud.hidden = true; const keepScroll = ui.dataset.s === name && ui.querySelector('.body')?.scrollTop; ui.innerHTML = html; ui.dataset.s = name; if (keepScroll) { ui.querySelector('.body').scrollTop = keepScroll; ui.firstElementChild.style.animation = 'none'; } if (name === 'home') E.setShift(0, 0); else if (wide()) E.setShift(-.17, 0); else E.setShift(0, tall ? .4 : .3); }
const panel = (title, body, foot = '', tall = false, back = 'home') => `<section class="panel${tall ? ' tall' : ''}"><div class="head"><h2>${title}</h2><button class="x" data-a="${back}" aria-label="Fermer">${X}</button></div><div class="body">${body}</div>${foot && `<div class="foot">${foot}</div>`}</section>`;
const seg = (key, opts, val) => `<div class="seg">${opts.map(([v, t]) => `<button data-a="set" data-k="${key}" data-v="${v}" aria-pressed="${String(v) === String(val)}">${t}</button>`).join('')}</div>`;
const stepper = (key, val, lab) => `<div><p class="lab">${lab}</p><div class="step"><button data-a="inc" data-k="${key}" data-v="-1" aria-label="Moins">−</button><b>${val}</b><button data-a="inc" data-k="${key}" data-v="1" aria-label="Plus">+</button></div></div>`;
const ROLES = [['pilote', 'Je pilote'], ['regarde', 'Je regarde']], role = (v, k = 'mode') => `<div><p class="lab">Ton rôle <small>modifiable pendant la course</small></p>${seg(k, ROLES, v)}</div>`;
const curseurs = () => [['musique', 'Musique'], ['bruit', 'Bruitages']].map(([k, n]) => `<label class="vol"><span>${n}</span><input type="range" min="0" max="100" step="5" data-vol="${k}" value="${Math.round(S.vol[k] * 100)}" aria-label="Volume ${n.toLowerCase()}"><b>${Math.round(S.vol[k] * 100)}</b></label>`).join('');
addEventListener('input', e => { const k = e.target.dataset?.vol; if (!k) return; snd.initAudio(); S.vol[k] = +e.target.value / 100; e.target.nextElementSibling.textContent = e.target.value; snd.setVolume(S.vol.bruit, S.vol.musique); store.set('vol', S.vol); if (k === 'bruit') snd.click(6); });
const mini = (c, v) => { const p = CONTOURS[[c.world, c.format, c.style].join('-')]?.[v]; return p ? `<svg viewBox="-2 -2 40 40" aria-hidden="true"><path d="${p}"/></svg>` : ''; };
const LIM = { laps: [1, 20], count: [2, 20], mine: [1, 4] };
const trackForm = c => `<div><p class="lab">Univers</p><div class="worlds">${WORLD_KEYS.map(k => `<button class="w" data-a="set" data-k="world" data-v="${k}" aria-pressed="${c.world === k}" style="background:linear-gradient(${LOOK[k].top},${LOOK[k].hor} 62%,${LOOK[k].gnd} 63%)">${WORLDS[k].nom}</button>`).join('')}</div></div>
 <div><p class="lab">Format</p>${seg('format', [['circuit', 'Circuit à tours'], ['rallye', 'Rallye A → B']], c.format)}</div>
 <div><p class="lab">Style</p>${seg('style', [['classique', 'Classique'], ['spectacle', 'Spectaculaire']], c.style)}</div>
 <div><p class="lab">Tracé</p><div class="pistes">${Array.from({ length: NB }, (_, v) => `<button data-a="set" data-k="variant" data-v="${v}" aria-pressed="${c.variant === v}" aria-label="Tracé ${'ABCDEFGH'[v]}">${mini(c, v)}<b>${'ABCDEFGH'[v]}</b></button>`).join('')}</div></div>`;

// --- actions communes
let loadT; const preview = () => { clearTimeout(loadT); loadT = setTimeout(() => { E.load({ ...S.cfg }); E.sim = null; E.clearMarbles(); E.view = 'survol'; E.snapCam = true; }, 60); };
let redraw = () => {};
const common = {
  set(b) { const { k, v } = b.dataset; if (['world', 'format', 'style'].includes(k)) S.cfg = { ...S.cfg, [k]: v }; else if (k === 'variant') S.cfg = { ...S.cfg, variant: +v }; else if (k === 'bots') S.bots = v === 'true'; else if (k === 'mode') S.mode = v; keep(); if (k in S.cfg) preview(); redraw(); },
  inc(b) { const { k, v } = b.dataset; S[k] = Math.max(LIM[k][0], Math.min(LIM[k][1], S[k] + +v)); if (S.mine > S.count) S.mine = S.count; keep(); redraw(); },
  site: () => { location.href = 'jeux.html'; }, defi: () => defiEcran(), jour: () => jourEcran(), compte: () => compte(), home: () => home(), quick: () => quick(), garage: () => garage(), champ: () => champ(), online: () => online(), board: () => board(), opts: () => opts()
};
ui.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; snd.initAudio(); (acts[b.dataset.a] || common[b.dataset.a])?.(b); });

// --- accueil
function home() {
  if (lobby) { lobby.leave(); lobby = null; } race = null; E.paused = false;
  show('home', `<section class="home"><header><h1 class="logo">ROLLZERK</h1><p>La course de billes qui part en vrille.</p></header><nav class="menu"><button class="btn go wide" data-a="${defi ? 'defi' : 'jour'}">Défi du jour</button><button class="btn yel wide" data-a="quick">Course rapide</button><button class="btn yel" data-a="champ">Championnat</button><button class="btn yel" data-a="online">En ligne</button><button class="btn" data-a="garage">Mon écurie</button><button class="btn" data-a="board">Classement</button><button class="btn sm" data-a="opts">Réglages</button><button class="btn sm" data-a="site">Tous les jeux</button></nav></section>`);
  const c = { ...S.cfg }; setTimeout(() => { if (screen !== 'home') return; E.load(c); E.setup(roster(12, 2, Math.random() * 1e9 | 0), { laps: 99, seed: Math.random() * 1e9 | 0, demo: true }); E.view = 'tv'; }, 30);
}
// --- défi du jour : la page qui contient le jeu (même domaine) envoie le défi et reçoit la partie à vérifier
let defi = null; const parle = x => { if (parent !== window) parent.postMessage(x, location.origin); };
addEventListener('message', e => { if (e.source !== parent || parent === window || e.origin !== location.origin || !e.data) return; const m = e.data;
  if (m.type === 'rollzerk:defi' && defiValide(m.defi)) { defi = { id: String(m.defi.id).slice(0, 80), titre: String(m.defi.titre || 'Défi du jour').slice(0, 40), piste: { world: m.defi.piste.world, format: m.defi.piste.format, style: m.defi.piste.style, variant: m.defi.piste.variant }, tours: m.defi.tours, graine: m.defi.graine, billes: m.defi.billes }; if (screen === 'home') home(); }
  if (m.type === 'rollzerk:statut') { const p = $('#statut'); if (race?.kind === 'defi') race.txt = String(m.texte || '').slice(0, 160); if (p) p.textContent = String(m.texte || '').slice(0, 160); else toast(String(m.texte || '').slice(0, 80)); } });
function defiEcran() { const d = defi; if (!d) return home(); S.cfg = { ...d.piste }; show('defi', panel(esc(d.titre), `<div style="background:var(--yel);border-radius:16px;padding:14px"><b>${label(d.piste)}</b><p style="margin:2px 0 0">${d.piste.format === 'circuit' ? d.tours + (d.tours > 1 ? ' tours' : ' tour') + ' · ' : ''}${d.billes} billes</p></div><p class="note">Même piste, même grille et mêmes adversaires pour tout le monde. Seul ton pilotage fait la différence.</p>`, '<button class="btn go" data-a="go">Départ</button>'), { go() { parle({ type: 'rollzerk:depart', id: d.id }); start({ cfg: d.piste, laps: d.tours, count: d.billes, mine: 1, seed: d.graine, mode: 'pilote', bots: true, kind: 'defi', did: d.id }); } }); preview(); }
function opts() {
  redraw = opts; show('opts', panel('Réglages', `<div><p class="lab">Qualité graphique</p>${seg('q', [['legere', 'Légère'], ['moyenne', 'Belle'], ['haute', 'Ultra']], S.q)}<p class="note" style="margin-top:8px">Si ton téléphone chauffe ou saccade, passe en Légère.</p></div><div><p class="lab">Son</p>${curseurs()}<p class="note" style="margin-top:8px">Tu n’entends rien ? Vérifie que ton téléphone n’est pas en mode silencieux.</p></div>`), { set(b) { const { k, v } = b.dataset; if (k === 'q') { S.q = v; store.set('q', v); E.setQuality(v); } opts(); } });
}

// --- grille de départ
function roster(count, mine, seed, humans = null) {
  const out = [], r = rng(seed); if (humans) for (const h of humans) out.push(h); else for (let i = 0; i < mine; i++) out.push({ d: team().m[i], tn: team().n, bot: true, mine: true });
  const b = BOTS.map((x, i) => [r(), i]).sort((p, q) => p[0] - q[0]).map(x => x[1]), flat = [...b.map(i => [i, 1]), ...b.map(i => [i, 2])]; for (let i = 0; out.length < count && i < flat.length; i++) { const [t, j] = flat[i]; out.push({ d: BOTS[t][j], tn: BOTS[t][0], bot: true }); } return out.slice(0, count);
}

// --- classement mondial : le serveur donne la grille, on lui renvoie les touches, il recalcule la course
const statut = (r, t) => { r.txt = t; const p = $('#statut'); if (race === r && p) p.textContent = t; };
const compteAuClassement = o => o.mode === 'pilote' && o.bots && (o.list?.length ?? o.count) >= 8 && (o.list?.length ?? o.count) <= 12 && (o.cfg.format === 'rallye' || o.laps <= 3);
async function lance(o) {
  if (o.mode !== 'pilote') return start(o); if (!compteAuClassement(o)) return start({ ...o, txt: 'Hors classement mondial : il faut 8 à 12 billes, 3 tours maximum et des bots qui pilotent.' });
  if (!monde.jeton()) return start({ ...o, txt: '', co: 1 }); ui.querySelectorAll('.btn').forEach(b => b.disabled = true); const la = screen, laps = o.cfg.format === 'rallye' ? 1 : o.laps;
  const r = await monde.depart({ p_piste: trackId(o.cfg), p_tours: laps, p_billes: o.list?.length ?? o.count }); if (screen !== la) return;
  if (r.id) return start({ ...o, laps, seed: r.graine, rz: r.id, co: 0, txt: 'Vérification de ta course…' }); start({ ...o, txt: monde.dit(r.erreur), co: r.erreur === 'session' || r.erreur === 'compte' ? 1 : 0 });
}
async function envoie(r) {
  if (r.parti) return; r.parti = 1; const log = E.opt.defi.log; if (log.length > MAXT * 60) return statut(r, `Course trop longue pour le classement (${MAXT} s maximum).`);
  const id = r.rz, touches = compresse(log); let x = await monde.envoie(id, touches); if (x.erreur === 'reseau') { await new Promise(f => setTimeout(f, 2500)); x = await monde.envoie(id, touches); }
  statut(r, x.ok ? `Validé. Tu es ${x.rang === 1 ? '1er' : x.rang + 'e'} sur ${x.sur} ${x.defi ? 'au défi du jour' : 'sur ce tracé'} dans le monde.` : monde.dit(x.erreur));
}
const rangs = (l, f) => `<ol class="list">${l.map(r => `<li class="${r.moi ? 'me' : ''}"><span class="r">${r.rang}</span><span class="nm">${esc(r.nom)}</span><span class="v">${f(+r.v)}</span></li>`).join('')}</ol>`;
let jourD = null;
async function jourEcran() {
  E.sim = null; E.clearMarbles(); let l = null, er = ''; const titre = 'Défi du jour';
  const draw = () => { const d = jourD, co = !monde.jeton(); show('jour', panel(titre, d ? `<div class="hot"><b>${label(d.piste)}</b><p style="margin:2px 0 0">${d.piste.format === 'circuit' ? d.tours + (d.tours > 1 ? ' tours' : ' tour') + ' · ' : ''}${d.billes} billes</p></div><p class="note">Même piste, même grille et mêmes adversaires pour tout le monde. Seul ton pilotage fait la différence. Nouveau défi chaque jour.</p>${role(S.mode)}${l ? (l.length ? rangs(l.slice(0, 20), fmt) : '<p class="stat">Personne n’a encore de temps aujourd’hui. À toi de poser le premier.</p>') : '<p class="note">Chargement du classement…</p>'}` : `<p class="note">${esc(er || 'Chargement…')}</p>`, d ? (co && S.mode === 'pilote' ? '<button class="btn go" data-a="co">Me connecter pour jouer</button>' : '<button class="btn go" data-a="go">Départ</button>') : er ? '<button class="btn go" data-a="jour">Réessayer</button>' : '', true), { co: () => compte(jourEcran), async go(b) { if (S.mode !== 'pilote') return start({ cfg: d.piste, laps: d.tours, count: d.billes, mine: 1, mode: 'regarde', bots: true, kind: 'jour', txt: 'Tu as regardé cette course, elle ne compte pas au classement.' }); b.disabled = true; const r = await monde.depart({ p_defi: true }); if (screen !== 'jour') return; if (!r.id) { if (['session', 'compte'].includes(r.erreur)) return compte(jourEcran); b.disabled = false; return toast(monde.dit(r.erreur)); } start({ cfg: piste(r.piste), laps: r.tours, count: r.billes, mine: 1, seed: r.graine, mode: 'pilote', bots: true, kind: 'jour', rz: r.id, txt: 'Vérification de ton temps…' }); } }, true); };
  redraw = draw; draw(); const [d, c] = await Promise.all([monde.defi(), monde.liste('defi')]); if (screen !== 'jour') return; if (!d.piste) { jourD = null; er = monde.dit(d.erreur); } else { jourD = { ...d, piste: piste(d.piste) }; S.cfg = { ...jourD.piste }; preview(); } l = c.l || []; draw();
}
const piste = id => { const [world, format, style, v] = String(id).split('-'); return { world, format, style, variant: +v }; };
function compte(suite = () => board()) {
  race = null; show('compte', panel('Ton compte', `<p class="note">Un pseudo et un mot de passe suffisent, pas d’e-mail. Ton compte des 12 coups de Mehdy marche aussi ici.</p><form id="fc" style="display:grid;gap:14px"><label><span class="lab">Pseudo</span><input type="text" id="cp" name="username" maxlength="14" autocomplete="username" autocapitalize="off" value="${esc(S.nick.slice(0, 14))}"></label><label><span class="lab">Mot de passe</span><input type="password" id="cm" name="password" maxlength="72" autocomplete="current-password"></label><p id="cf" role="alert" class="err"></p><button hidden></button></form><p class="note">Garde bien ton mot de passe : sans e-mail, il ne peut pas être renvoyé.</p>`, '<button class="btn" data-a="cree">Créer</button><button class="btn go" data-a="ouvre">Se connecter</button>', true), { ouvre: () => va('ouvre'), cree: () => va('cree') }, true);
  const va = async f => { const p = $('#cp').value.trim(), m = $('#cm').value, d = t => { const e = $('#cf'); if (e) e.textContent = t; }; if (!p || !m) return d('Remplis le pseudo et le mot de passe.'); const bs = ui.querySelectorAll('.foot .btn'); bs.forEach(b => b.disabled = true); d(''); const r = await monde[f](p, m); if (screen !== 'compte') return; bs.forEach(b => b.disabled = false); if (r.erreur) return d(monde.dit(r.erreur)); if (!S.nick) { S.nick = p; keep(); } toast(f === 'cree' ? 'Compte créé' : 'Connecté'); suite(); };
  $('#fc').addEventListener('submit', e => { e.preventDefault(); va('ouvre'); });
}

// --- course rapide
function quick() {
  redraw = quick; const c = S.cfg;
  show('quick', panel('Course rapide', `${role(S.mode)}${trackForm(c)}<div class="two">${stepper('count', S.count, 'Billes en piste')}${stepper('mine', S.mine, 'Dont mon équipe')}</div>${c.format === 'circuit' ? stepper('laps', S.laps, 'Tours') : ''}<div><p class="lab">Les bots</p>${seg('bots', [[true, 'Ils pilotent'], [false, 'Gravité pure']], S.bots)}<p class="note" style="margin-top:8px">Gravité pure : personne ne dirige les bots, seule la physique décide.</p></div>`, `<button class="btn go" data-a="go">Départ</button>`), { go() { lance({ cfg: S.cfg, laps: S.laps, count: S.count, mine: S.mine, mode: S.mode, bots: S.bots, kind: 'quick' }); } });
  preview();
}

// --- lancement + HUD
function start(o) { clearTimeout(loadT);
  E.load({ ...o.cfg }); const seed = o.seed ?? (Math.random() * 1e9 | 0), list = o.list || roster(o.count, o.mine, o.rseed ?? seed); if (o.mode === 'pilote') { const m = list.find(x => x.mine); if (m) m.bot = false; }
  race = { ...o, seed, list }; E.setShift(0, 0); E.view = o.mode === 'pilote' ? 'suivi' : 'tv'; E.setup(list, { laps: o.laps, seed, bots: o.bots, defi: o.kind === 'defi' || o.rz ? { n: 0, log: [], lit: () => (keys.has('l') ? 1 : 0) | (keys.has('r') ? 2 : 0) | (keys.has('u') ? 4 : 0) | (keys.has('b') ? 8 : 0) } : null }); E.onCount = c => { const n = $('#cnt'); if (n) { n.innerHTML = c ? `<b>${c}</b>` : '<b>GO</b>'; if (!c) setTimeout(() => { if (n.isConnected) n.innerHTML = ''; }, 700); } };
  ui.innerHTML = ''; ui.dataset.s = ''; screen = 'race'; snd.joue(o.cfg.world); hudBuild(); drawMapBase();
}
const HP = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.500V5.500L7.500 9.500z" fill="currentColor"/><path class="on" d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/></svg>';
function hudBuild() { const P = race.mode === 'pilote', chev = d => `<svg viewBox="0 0 40 40"><path d="${d}"/></svg>`; keys.clear(); ptr.clear();
  hud.innerHTML = `<div class="tl"><div class="pos" id="pos"></div><p id="lap"></p><p id="tim"></p></div><div class="tr"><button class="ic" data-h="cam" id="camb"></button><button class="ic" data-h="son" aria-label="Régler le son">${HP}</button><button class="ic" data-h="quit" aria-label="Pause">${X}</button></div><canvas id="map" width="300" height="300"></canvas><div class="md">${race.kind === 'defi' ? '' : `<button class="ic" data-h="role">${P ? 'Regarder' : 'Piloter'}</button>`}${!P && race.kind !== 'net' ? '<button class="ic" data-h="speed" id="spd">×1</button>' : ''}</div><div class="rk" id="rk"></div><div class="cnt" id="cnt"></div><div class="sonp" id="sonp" hidden>${curseurs()}</div>${P ? `<div class="pad l"><button data-k="l" aria-label="Gauche">${chev('M25 8L13 20l12 12')}</button><button data-k="r" aria-label="Droite">${chev('M15 8l12 12-12 12')}</button></div><div class="pad r"><button class="br" data-k="b">Frein</button><button class="bo" data-k="u"><i id="bm"></i><span>ÉLAN</span></button></div><p class="keys">← → diriger · Espace élan · ↓ frein · C caméra</p>` : ''}`;
  hud.hidden = false; camLabel(); hudT = 1;
}
// joueur <-> spectateur, à tout moment
function bascule() { const m = E.sim?.m.find(x => x.mine); if (!m || !race) return; const P = race.mode !== 'pilote';
  if (m.done) return toast('Ta bille est déjà arrivée');
  if (!P && race.rz) { const n = performance.now(); if (!(n - race.sur < 4000)) { race.sur = n; return toast('Appuie encore : cette course ne comptera plus'); } race.rz = null; E.opt.defi = null; race.txt = 'Tu es passé en spectateur : cette course ne compte pas au classement.'; }
  race.mode = P ? 'pilote' : 'regarde'; race.mix = 1; m.bot = !P; m.ctl.st = m.ctl.bo = m.ctl.br = 0; E.speed = 1; E.follow = m.id; E.view = P ? 'suivi' : 'tv'; E.snapCam = true; if (race.kind === 'champ') { S.champ.mode = race.mode; keep(); } hudBuild(); toast(P ? 'À toi de piloter !' : 'Tu regardes, ta bille roule toute seule');
}
const CAMS = { suivi: 'Suivi', tv: 'TV', drone: 'Drone' }, camLabel = () => { const b = $('#camb'); if (b) b.textContent = CAMS[E.view]; }, nextCam = () => { const k = Object.keys(CAMS); E.view = k[(k.indexOf(E.view) + 1) % 3]; E.snapCam = true; camLabel(); };
const keys = new Set(), KEY = { ArrowLeft: 'l', KeyA: 'l', KeyQ: 'l', ArrowRight: 'r', KeyD: 'r', ArrowDown: 'b', KeyS: 'b', Space: 'u', ArrowUp: 'u', KeyW: 'u', KeyZ: 'u' };
addEventListener('keydown', e => { if (screen !== 'race' || e.repeat && KEY[e.code]) return; if (KEY[e.code]) { keys.add(KEY[e.code]); e.preventDefault(); } else if (e.code === 'KeyC') nextCam(); else if (e.code === 'Escape') pause(); });
addEventListener('keyup', e => keys.delete(KEY[e.code])); addEventListener('blur', () => keys.clear());
const ptr = new Map(); const padEv = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-k]'), old = ptr.get(e.pointerId), k = b && hud.contains(b) ? b.dataset.k : null; if (old && old !== k) { ptr.delete(e.pointerId); if (![...ptr.values()].includes(old)) { keys.delete(old); hud.querySelector(`[data-k=${old}]`)?.classList.remove('on'); } } if (k) { ptr.set(e.pointerId, k); keys.add(k); b.classList.add('on'); } };
const padUp = e => { const k = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (k && ![...ptr.values()].includes(k)) { keys.delete(k); hud.querySelector(`[data-k=${k}]`)?.classList.remove('on'); } };
hud.addEventListener('pointerdown', e => { snd.initAudio(); if (e.target.closest('.pad')) { e.preventDefault(); e.target.releasePointerCapture?.(e.pointerId); padEv(e); } }); addEventListener('pointermove', e => { if (ptr.has(e.pointerId)) padEv(e); }); addEventListener('pointerup', padUp); addEventListener('pointercancel', padUp); hud.addEventListener('contextmenu', e => e.preventDefault());
hud.addEventListener('click', e => { const b = e.target.closest('[data-h],[data-m]'); if (!b) return; if (b.dataset.m) { E.follow = +b.dataset.m; E.snapCam = true; return; } if (b.dataset.h === 'cam') nextCam(); if (b.dataset.h === 'role') bascule(); if (b.dataset.h === 'son') $('#sonp').hidden = !$('#sonp').hidden; if (b.dataset.h === 'quit') pause(); if (b.dataset.h === 'speed') { E.speed = E.speed === 1 ? 2 : E.speed === 2 ? 4 : 1; b.textContent = '×' + E.speed; } });
function pause() {
  if (race?.kind !== 'net') E.paused = true; const s = race?.kind; keys.clear();
  show('pause', panel(s === 'net' ? 'Course en cours' : 'Pause', `${s === 'champ' ? '<p class="note">Si tu quittes, cette manche sera à refaire.</p>' : s === 'net' ? '<p class="note">La course continue pour les autres.</p>' : ''}<div><p class="lab">Son</p>${curseurs()}</div>`, `<button class="btn" data-a="quit">Quitter</button><button class="btn go" data-a="resume">Reprendre</button>`, false, 'resume'), { resume() { if (E.ended) return results(E.sim); ui.innerHTML = ''; screen = 'race'; hudBuild(); E.setShift(0, 0); E.paused = false; }, quit() { E.paused = false; if (s === 'champ') champ(); else if (s === 'defi') defiEcran(); else if (s === 'jour') jourEcran(); else if (s === 'net') { E.onEnd = null; bindEnd(); lobbyScreen(); } else quick(); } });
}
let mapT, hudT = 0;
function drawMapBase() { const t = E.tr, b = t.box, k = 270 / Math.max(b.x1 - b.x0, b.z1 - b.z0), c = document.createElement('canvas'); c.width = c.height = 300; const g = c.getContext('2d'), mx = (b.x0 + b.x1) / 2, mz = (b.z0 + b.z1) / 2, f = q => [150 + (q.x - mx) * k, 150 + (q.z - mz) * k]; for (const [w, col] of [[15, '#05070cbb'], [7, '#ffffff']]) { g.lineWidth = w; g.strokeStyle = col; g.lineJoin = g.lineCap = 'round'; g.beginPath(); t.S.forEach((q, i) => i % 3 || g.lineTo(...f(q))); if (t.closed) g.closePath(); g.stroke(); } mapT = { c, f }; }
E.onFrame = dt => {
  if (screen !== 'race' && race?.kind !== 'net') return; const s = E.sim; if (!s || !race) return;
  const mine = race.mode === 'pilote' && s.m.find(m => m.mine); if (mine) { const k = mine.ctl; if (!mine.done && !E.opt.defi) { k.st = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0); k.bo = keys.has('u') ? 1 : 0; k.br = keys.has('b') ? 1 : 0; } const bm = $('#bm'); if (bm) bm.style.transform = `scaleY(${mine.boost.toFixed(2)})`; }
  if (race.kind === 'net') netTick(dt); if (screen !== 'race' || (hudT += dt) < .12) return; hudT = 0; const m = E.me; if (!m) return;
  $('#pos').innerHTML = `${m.rank}<small>/${s.m.length}</small>`; $('#lap').textContent = E.tr.closed ? `Tour ${Math.min(s.laps, m.lap + 1)}/${s.laps}` : `${Math.max(0, Math.min(100, m.prog / s.goal * 100)).toFixed(0)} % du parcours`; $('#tim').textContent = `${fmt(m.done || s.time || 1e-9)} · ${Math.round(Math.hypot(m.vx, m.vy, m.vz) * 3.6 / 2)} km/h`;
  const top = s.order.slice(0, wide() ? 10 : 6); if (!top.includes(m)) top[top.length - 1] = m; const h = top.map(x => `<button data-m="${x.id}" class="${x === m ? 'me' : ''}"><i>${x.rank}</i>${ball(x.d)}<span>${esc(x.d.n)}</span></button>`).join(''); const rk = $('#rk'); if (rk._h !== h) { rk._h = h; rk.innerHTML = h; }
  const g = $('#map').getContext('2d'); g.clearRect(0, 0, 300, 300); g.drawImage(mapT.c, 0, 0); for (const x of [...s.order].reverse()) { const [a, b] = mapT.f({ x: x.px, z: x.pz }), me = x === m; g.fillStyle = me ? '#3fa2ff' : x.d.a; g.strokeStyle = me ? '#ffffff' : '#05070c'; g.lineWidth = 3; g.beginPath(); g.arc(a, b, me ? 13 : 8, 0, 7); g.fill(); g.stroke(); }
};
E.onNews = n => { const m = n.m; if (n.k === 'fini' && race?.rz && m === E.sim.m[0]) envoie(race); if (screen !== 'race') return; if (n.k === 'chute' && m === E.me) toast('Sortie de piste !'); if (n.k === 'tour' && m.mine) toast(`Tour ${m.lap} : ${fmt(n.t)}`); if (n.k === 'fini' && m.mine) { toast(`${m.d.n} arrive ${m.rank === 1 ? '1re' : m.rank + 'e'} !`); if (m.rank === 1) snd.fanfare(); if (race.mode === 'pilote' && !m.bot) { E.view = 'tv'; camLabel(); if (race.kind !== 'net') E.speed = 3; } } };
const bindEnd = () => { E.onEnd = s => { if (E.opt.demo) { if (screen === 'home') home(); return; } if (race && !race.done) { race.done = 1; record(s); if (race.kind === 'defi') { const m = s.m[0]; race.txt = m.done ? 'Vérification de ton temps…' : 'Course non terminée, temps non compté.'; if (m.done) parle({ type: 'rollzerk:resultat', id: race.did, temps: Math.round(m.done * 1000) / 1000, touches: compresse(E.opt.defi.log) }); } else if (race.rz && !s.m[0].done) race.txt = 'Course non terminée, elle ne compte pas au classement.'; } setTimeout(() => { if (screen === 'race' && E.sim === s) results(s); }, 1400); }; }; bindEnd();

// --- statistiques (seules les courses pilotées comptent au classement mondial)
function record(s) {
  if (race.mode !== 'pilote' || race.mix) return; const m = s.m.find(x => x.mine && !x.bot) || s.m.find(x => x.mine), st = S.stats; if (!m) return; st.races++; if (m.done && m.rank === 1) st.wins++; if (m.done && m.rank <= 3) st.podiums++;
  const id = '2:' + trackId(race.cfg), t = E.tr.closed ? m.bestLap : m.done; if (t && (!st.best[id] || t < st.best[id])) { st.best[id] = Math.round(t * 1000) / 1000; race.pb = t; } keep();
}
function results(s) {
  s.rankAll(); const o = s.order, pts = race.kind === 'champ', li = o.map((m, i) => `<li class="${m.mine ? 'me' : ''}"><span class="r">${i + 1}</span>${ball(m.d)}<span class="nm">${esc(m.d.n)}<small>${esc(m.tn)}</small></span><span class="v">${pts && POINTS[i] ? `+${POINTS[i]} pts` : m.done ? (i ? '+' + (m.done - o[0].done).toFixed(2) + ' s' : fmt(m.done)) : 'Abandon'}</span></li>`).join('');
  const dl = race.kind === 'defi', jr = race.kind === 'jour'; const pod = [1, 0, 2].filter(i => o[i]).map(i => `<div class="p${i + 1}"><b>${i + 1}</b>${esc(o[i].d.n)}<br>${ball(o[i].d)}</div>`).join(''); if (pts && !race.counted) { race.counted = 1; champScore(o); }
  const foot = pts ? '<button class="btn go" data-a="next">Classement général</button>' : race.kind === 'net' ? '<button class="btn go" data-a="lob">Retour au salon</button>' : dl || jr ? `<button class="btn go" data-a="${dl ? 'defi' : 'jour'}">${dl ? 'Réessayer' : 'Classement du défi'}</button>` : '<button class="btn" data-a="quick">Changer</button><button class="btn go" data-a="again">Rejouer</button>';
  E.view = 'drone'; show('res', panel('Arrivée', `${dl || jr ? `<p class="lab" style="margin:0">Ton temps : ${fmt(s.m[0].done)}</p>` : ''}${race.txt ? `<p id="statut" role="status" class="stat">${esc(race.txt)}</p>` : ''}${race.co ? '<button class="btn yel" data-a="compte">Entrer au classement mondial</button>' : ''}<div class="podium">${pod}</div>${race.pb ? `<p class="lab" style="margin:0">Ton nouveau record : ${fmt(race.pb)}</p>` : ''}<ol class="list">${li}</ol>`, foot, true, race.kind === 'champ' ? 'next' : race.kind === 'net' ? 'lob' : 'home'), { again() { const { seed, list, rz, txt, parti, co, mix, sur, ...r } = race; lance({ ...r, mode: S.mode, done: 0, pb: 0 }); }, next: () => champ(), lob: () => lobbyScreen() }, true);
}

// --- écurie
let gi = 0;
function garage() {
  redraw = garage; const t = team(), d = t.m[gi]; E.sim = null; E.preview(d);
  show('garage', panel('Mon écurie', `<div class="chips">${S.teams.map((x, i) => `<button data-a="team" data-i="${i}" aria-pressed="${i === S.team}">${esc(x.n)}</button>`).join('')}${S.teams.length < 8 ? '<button data-a="add">+ Équipe</button>' : ''}</div>
   <div class="row"><label class="grow"><span class="lab">Nom de l'équipe</span><input type="text" id="tn" maxlength="18" value="${esc(t.n)}"></label>${S.teams.length > 1 ? `<button class="btn sm" data-a="del" style="align-self:flex-end">Supprimer</button>` : ''}</div>
   <div class="balls">${t.m.map((m, i) => `<button data-a="slot" data-i="${i}" aria-pressed="${i === gi}">${ball(m)}<span>${esc(m.n)}</span></button>`).join('')}</div>
   <div class="row"><label class="grow"><span class="lab">Nom de la bille</span><input type="text" id="mn" maxlength="14" value="${esc(d.n)}"></label><label style="width:88px"><span class="lab">Numéro</span><input type="text" inputmode="numeric" id="mk" maxlength="2" value="${d.k || ''}"></label></div>
   <div><p class="lab">Motif</p><div class="chips" id="cp">${Object.entries(PATTERNS).map(([k, v]) => `<button data-a="opt" data-k="p" data-v="${k}" aria-pressed="${d.p === k}">${v}</button>`).join('')}</div></div>
   <div><p class="lab">Matière</p>${seg('f', Object.entries(FINISH), d.f).replaceAll('data-a="set"', 'data-a="opt"')}</div>
   <div><p class="lab">Couleurs</p><div class="row">${['a', 'b', 'c'].map(k => `<input type="color" class="grow" data-c="${k}" value="${d[k]}" aria-label="Couleur ${k.toUpperCase()}">`).join('')}</div></div>`, '<button class="btn" data-a="rand">Au hasard</button><button class="btn go" data-a="home">C’est bon</button>'), {
    team(b) { S.team = +b.dataset.i; gi = 0; keep(); garage(); }, add() { const n = newTeam('Équipe ' + (S.teams.length + 1)); S.teams.push(n); n.m.forEach(randomize); S.team = S.teams.length - 1; gi = 0; keep(); garage(); }, del() { S.teams.splice(S.team, 1); S.team = 0; gi = 0; keep(); garage(); }, slot(b) { gi = +b.dataset.i; garage(); },
    opt(b) { const sc = $('#cp').scrollLeft; d[b.dataset.k] = b.dataset.v; keep(); garage(); $('#cp').scrollLeft = sc; }, rand() { randomize(d); keep(); garage(); }
  });
}
const hsl = (h, s, l) => { const f = n => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); }; return '#' + f(0) + f(8) + f(4); };
function randomize(d) { const h = Math.random() * 360; d.p = pick(Object.keys(PATTERNS)); d.f = pick(Object.keys(FINISH)); d.a = hsl(h, .8, .2 + Math.random() * .35); d.b = hsl((h + 40 + Math.random() * 160) % 360, .9, .6); d.c = Math.random() < .6 ? '#ffffff' : hsl((h + 200) % 360, .9, .75); }
ui.addEventListener('input', e => {
  const i = e.target; if (i.id === 'nick') { S.nick = i.value.trim().slice(0, 16); keep(); return; } if (screen !== 'garage') return; const t = team(), d = t.m[gi];
  if (i.id === 'tn') { t.n = i.value.slice(0, 18); ui.querySelector('.chips [aria-pressed=true]').textContent = t.n; } if (i.id === 'mn') { d.n = i.value.slice(0, 14); ui.querySelector('.balls [aria-pressed=true] span:last-child').textContent = d.n; } if (i.id === 'mk') { d.k = Math.max(0, Math.min(99, parseInt(i.value) || 0)); }
  if (i.dataset.c) d[i.dataset.c] = i.value; if (i.dataset.c || i.id === 'mk') { E.preview(d); ui.querySelector('.balls [aria-pressed=true] .ball').outerHTML = ball(d); } keep();
});

// --- championnat
const pas = (a, i, v) => `<span class="pas"><button data-a="${a}" data-i="${i}" data-v="-1" aria-label="Un tour de moins">−</button>${v === '' ? '' : `<b>${v}</b>`}<button data-a="${a}" data-i="${i}" data-v="1" aria-label="Un tour de plus">+</button></span>`, tourne = (r, d) => { if (r?.cfg.format === 'circuit') { r.laps = Math.max(LIM.laps[0], Math.min(LIM.laps[1], r.laps + d)); keep(); } };
function champ() {
  redraw = champ; E.sim = null; E.clearMarbles(); const c = S.champ; if (!c) { S.champ = { n: 'Coupe Rollzerk', races: WORLD_KEYS.map((w, i) => ({ cfg: { world: w, format: i % 2 ? 'rallye' : 'circuit', style: i % 3 ? 'spectacle' : 'classique', variant: (i * 3 + 1) % NB }, laps: 2 })), i: 0, pts: {}, on: false }; keep(); return champ(); }
  if (c.on) return champLive();
  show('champ', panel('Championnat', `<label><span class="lab">Nom</span><input type="text" id="cn" maxlength="24" value="${esc(c.n)}"></label><div><p class="lab">Manches <small>${c.races.length} au programme</small></p>${c.races.some(r => r.cfg.format === 'circuit') ? `<div class="row" style="margin-bottom:8px"><span class="grow">Tours, pour tous les circuits</span>${pas('tous', '', '')}</div>` : ''}<ol class="list">${c.races.map((r, i) => `<li style="background:var(--soft)"><span class="r">${i + 1}</span><span class="nm">${WORLDS[r.cfg.world].nom} ${'ABCDEFGH'[r.cfg.variant]}<small>${r.cfg.format === 'circuit' ? 'Circuit' : 'Rallye'} ${r.cfg.style === 'classique' ? 'classique' : 'spectaculaire'}</small></span>${r.cfg.format === 'circuit' ? pas('tour', i, r.laps) : ''}<button class="x" data-a="rm" data-i="${i}" aria-label="Retirer">${X}</button></li>`).join('')}</ol><button class="btn sm" data-a="addr" style="width:100%;margin-top:8px" ${c.races.length >= 20 ? 'disabled' : ''}>+ Ajouter une course</button></div>
   <div class="two">${stepper('count', S.count, 'Billes en piste')}${stepper('mine', S.mine, 'Dont mon équipe')}</div>${role(S.mode)}`, `<button class="btn go" data-a="go" ${c.races.length ? '' : 'disabled'}>Lancer</button>`), {
    rm(b) { c.races.splice(+b.dataset.i, 1); keep(); champ(); }, tour(b) { tourne(c.races[+b.dataset.i], +b.dataset.v); champ(); }, tous(b) { c.races.forEach(r => tourne(r, +b.dataset.v)); champ(); }, addr: () => addRace(), go() { Object.assign(c, { on: true, fete: 0, i: 0, pts: {}, count: S.count, mine: S.mine, mode: S.mode, seed: Math.random() * 1e9 | 0, tm: structuredClone(team()) }); keep(); champ(); } });
  ui.querySelector('#cn').oninput = e => { c.n = e.target.value.slice(0, 24); keep(); }; preview();
}
function addRace() { redraw = addRace; show('addr', panel('Ajouter une course', trackForm(S.cfg) + (S.cfg.format === 'circuit' ? stepper('laps', S.laps, 'Tours') : ''), '<button class="btn go" data-a="ok">Ajouter au programme</button>', false, 'champ'), { ok() { S.champ.races.push({ cfg: { ...S.cfg }, laps: S.laps }); keep(); champ(); } }); preview(); }
function champLive() {
  const c = S.champ, end = c.i >= c.races.length, rows = Object.values(c.pts).sort((a, b) => b.p - a.p || b.w - a.w), tm = {}; for (const r of rows) (tm[r.tn] ||= { tn: r.tn, p: 0, me: r.me }).p += r.p; const T = Object.values(tm).sort((a, b) => b.p - a.p), nx = c.races[c.i];
  const li = (r, i, n, s) => `<li class="${r.me ? 'me' : ''}"><span class="r">${i + 1}</span>${r.d ? ball(cleanDesign(r.d)) : ''}<span class="nm">${esc(n)}${s ? `<small>${esc(s)}</small>` : ''}</span><span class="v">${r.p} pts</span></li>`;
  if (end && !c.fete) { c.fete = 1; snd.fanfare(); } show('champl', panel(esc(c.n) || 'Championnat', `${end ? `<p class="big" style="font-size:22px">Champion : ${esc(rows[0]?.d.n)}, ${esc(rows[0]?.tn)}</p>` : `<div style="background:var(--yel);border-radius:16px;padding:14px"><b>Manche ${c.i + 1} sur ${c.races.length}</b><p style="margin:2px 0 0">${label(nx.cfg)}</p></div>${nx.cfg.format === 'circuit' ? `<div class="row"><span class="grow lab" style="margin:0">Tours de cette manche</span>${pas('tour', c.i, nx.laps)}</div>` : ''}${role(c.mode, 'cmode')}`}${rows.length ? `<div><h3 style="margin-bottom:6px">Billes</h3><ol class="list">${rows.map((r, i) => li(r, i, r.d.n, r.tn)).join('')}</ol></div><div><h3 style="margin-bottom:6px">Équipes</h3><ol class="list">${T.map((r, i) => li(r, i, r.tn)).join('')}</ol></div>` : '<p class="note">Barème : 25, 18, 15, 12, 10, 8, 6, 4, 2 et 1 points pour les dix premiers.</p>'}`, end ? '<button class="btn go" data-a="stop">Nouveau championnat</button>' : '<button class="btn" data-a="stop">Abandonner</button><button class="btn go" data-a="go">Départ</button>'), {
    tour(b) { tourne(nx, +b.dataset.v); champ(); }, set(b) { c.mode = b.dataset.v; keep(); champ(); }, stop() { c.on = false; c.i = 0; c.pts = {}; keep(); champ(); }, go() { const list = roster(c.count, 0, c.seed), mt = cleanTeam(c.tm); for (let i = 0; i < c.mine; i++) { list.pop(); } list.unshift(...mt.m.slice(0, c.mine).map(d => ({ d, tn: mt.n, bot: true, mine: true }))); lance({ cfg: nx.cfg, laps: nx.laps, list, mode: c.mode, bots: true, kind: 'champ' }); } });
  if (nx) { S.cfg = { ...nx.cfg }; preview(); }
}
function champScore(o) { const c = S.champ; o.forEach((m, i) => { const k = (m.mine ? 'me' : '') + m.tn + '/' + m.d.n + m.d.k, r = c.pts[k] ||= { d: m.d, tn: m.tn, p: 0, w: 0, me: !!m.mine }; r.p += m.done ? POINTS[i] || 0 : 0; if (!i) r.w++; }); c.i++; keep(); }

// --- en ligne
let invite = '';
function online() {
  redraw = online; E.sim = null; E.clearMarbles(); show('online', panel('En ligne', `<label><span class="lab">Ton pseudo</span><input type="text" id="nick" maxlength="16" placeholder="Ex. Shadow" value="${esc(S.nick)}"></label><div><button class="btn go" data-a="priv" style="width:100%">Créer un salon</button><div class="row" style="margin-top:14px"><input type="text" id="code" maxlength="5" value="${esc(invite.toUpperCase())}" placeholder="CODE" autocapitalize="characters" style="text-transform:uppercase"><button class="btn${invite ? ' yel' : ''}" style="flex:none" data-a="joinc">Rejoindre</button></div></div><p class="note">Jusqu'à ${net.MAXP} joueurs par salon, les bots complètent la grille. Vos téléphones se parlent directement : joue avec des gens que tu connais.</p>`), {
    priv: () => enter(() => net.join('rz-' + Array.from({ length: 5 }, () => pick([...'bcdfghjkmnpqrstvwxz'])).join(''), true)), joinc() { const c = $('#code').value.trim().toLowerCase(); if (!/^[a-z]{5}$/.test(c)) return toast('Le code fait 5 lettres'); enter(() => net.join('rz-' + c)); } }); preview();
}
async function enter(f) {
  if (!S.nick) { toast('Choisis d’abord un pseudo'); $('#nick')?.focus(); return; } ui.querySelectorAll('.btn').forEach(b => b.disabled = true); toast('Connexion…');
  try { lobby = await f(); if (screen !== 'online') { lobby.leave(); lobby = null; return; } lobby.on(onLobby); lobby.seen = null; await lobby.set({ n: S.nick, tn: team().n, d: team().m[0], cfg: null, go: null, s: null }); invite = ''; lobbyScreen(); } catch (e) { lobby = null; if (screen === 'online') { online(); toast({ introuvable: 'Aucun salon avec ce code', 'peer-unavailable': 'Aucun salon avec ce code', plein: 'Ce salon est complet' }[e.message] || 'Connexion impossible, réessaie (ou change de réseau)'); } }
}
const host = () => lobby?.peers()[0], nm = p => String(p?.p.n || 'Joueur').slice(0, 16);
function lobbyScreen() {
  if (!lobby) return online(); race = null; E.sim = null; E.clearMarbles(); redraw = () => { pushCfg(); lobbyScreen(); };
  const ps = lobby.peers(), h = host(), me = !!h?.me, priv = !lobby.name.startsWith('rz-public'), hc = h?.p.cfg; if (!me && hc && validTrack(hc.c)) { S.cfg = { ...hc.c }; }
  show('lobby', panel(priv ? 'Salon privé' : 'Salon public', `${priv ? `<div><div class="code">${esc(lobby.name.slice(3).toUpperCase())}</div><p class="note" style="margin-top:8px">Tes amis entrent ce code, ou ouvrent directement ton lien.</p><button class="btn yel" data-a="share" style="width:100%;margin-top:10px">Envoyer l'invitation</button></div>` : ''}<div><p class="lab">Joueurs <small>${ps.length}/${net.MAXP}</small></p><ol class="list">${ps.map((p, i) => `<li class="${p.me ? 'me' : ''}">${ball(cleanDesign(p.p.d))}<span class="nm">${esc(nm(p))}<small>${esc(String(p.p.tn || '').slice(0, 18))}</small></span><span class="v">${i ? '' : 'Hôte'}</span></li>`).join('')}</ol></div>${me ? trackForm(S.cfg) + `<div class="two">${stepper('count', S.count, 'Billes en piste')}${S.cfg.format === 'circuit' ? stepper('laps', S.laps, 'Tours') : ''}</div>` : `<p class="note">${esc(nm(h))} choisit la course${hc && validTrack(hc.c) ? ' : ' + label(hc.c) : ''}. Départ dès qu'il lance.</p>`}${role(S.mode)}`, me ? '<button class="btn go" data-a="go">Lancer la course</button>' : '', false, 'leave'), { async share() { const url = location.origin + location.pathname + '#' + lobby.name.slice(3).toUpperCase(); try { if (navigator.share) await navigator.share({ title: 'ROLLZERK', text: 'Rejoins ma course de billes', url }); else { await navigator.clipboard.writeText(url); toast('Lien copié'); } } catch (e) { if (e.name !== 'AbortError') toast(url); } }, leave() { lobby?.leave(); lobby = null; online(); }, go() { const pl = lobby.peers().slice(0, net.MAXP).map(p => p.id); lobby.set({ go: { id: Date.now(), seed: Math.random() * 1e9 | 0, c: { ...S.cfg }, l: S.laps, k: Math.max(S.count, pl.length), pl } }); } });
  if (me && !h.p.cfg) pushCfg(); preview();
}
const pushCfg = () => lobby?.set({ cfg: { c: { ...S.cfg }, l: S.laps, k: S.count } });
function onLobby(err) {
  if (!lobby) return; if (err === 'fin') { lobby = null; if (race?.kind === 'net' && E.sim) for (const m of E.sim.m) if (!m.mine) { m.soft = false; m.bot = true; } if (screen === 'lobby') online(); toast('Connexion perdue'); return; }
  const h = host(), g = h?.p.go; if (g && g.id !== lobby.seen && Number.isFinite(g.id)) { const first = lobby.seen === null && !h.me && Date.now() - g.id > 6000; lobby.seen = g.id; if (!first && validTrack(g.c) && Array.isArray(g.pl)) return netStart(g, h); }
  if (screen === 'lobby') { const sig = JSON.stringify(lobby.peers().map(p => [p.id, p.p.n, p.p.tn, p.p.d, p.p.cfg])); if (sig !== lobby.sig) { lobby.sig = sig; lobbyScreen(); } }
  if (race?.kind === 'net') for (const p of lobby.peers()) if (!p.me && p.p.s !== race.last[p.id]) { race.last[p.id] = p.p.s; const s = p.p.s; if (!Array.isArray(s) || s[0] !== race.gid || !Array.isArray(s[1])) continue; for (const a of s[1].slice(0, 20)) { if (!Array.isArray(a)) continue; const m = E.sim?.m[a[0]]; if (m && m.owner === p.id && E.sim.started) E.sim.sync(m, a.slice(1), .05); } }
}
function netStart(g, h) {
  const ps = lobby.peers(), me = ps.find(p => p.me), pl = g.pl.slice(0, net.MAXP); if (!pl.includes(me?.id)) { toast('Course en cours, tu joues la prochaine'); return; }
  const humans = pl.map(id => { const p = ps.find(x => x.id === id); return { d: { ...cleanDesign(p?.p.d), n: nm(p) }, tn: String(p?.p.tn || '').slice(0, 18), owner: id, mine: id === me.id, soft: id !== me.id, bot: id === me.id && S.mode !== 'pilote' }; }); const k = clampI(g.k, pl.length, 20, 8), list = roster(k, 0, g.seed >>> 0, humans).map(m => m.owner ? m : { ...m, owner: h.id, soft: !h.me, bot: h.me });
  start({ cfg: { world: g.c.world, format: g.c.format, style: g.c.style, variant: g.c.variant }, laps: clampI(g.l, 1, 20, 3), list, seed: g.seed >>> 0, mode: S.mode, bots: true, kind: 'net' }); race.gid = g.id; race.last = {}; race.host = h.id;
}
let netT = 0; const r2 = x => Math.round(x * 100) / 100;
function netTick(dt) {
  if (!lobby || !E.sim?.started || (netT += dt) < .09) return; netT = 0; const ps = lobby.peers(), here = new Set(ps.map(p => p.id)), me = ps.find(p => p.me); if (!me) return;
  // si l'hôte part, le joueur suivant reprend les bots et les billes abandonnées
  if (ps[0]?.me) for (const m of E.sim.m) if (m.owner !== me.id && !here.has(m.owner)) { m.owner = me.id; m.soft = false; m.bot = true; }
  if (!ps[0]?.me) for (const m of E.sim.m) if (!here.has(m.owner)) m.owner = ps[0].id;
  lobby.set({ s: [race.gid, E.sim.m.filter(m => m.owner === me.id).map(m => [m.id, m.i, r2(m.px), r2(m.py), r2(m.pz), r2(m.vx), r2(m.vy), r2(m.vz), r2(m.prog), m.done ? r2(m.done) : 0])] });
}

// --- écran du classement
let bk = 'victoires';
async function board() {
  let l, er = ''; E.sim = null; E.clearMarbles(); let n = 0;
  const draw = () => { const p = monde.profil, id = '2:' + trackId(S.cfg), st = S.stats, moi = { victoires: st.wins, podiums: st.podiums, courses: st.races, chronos: st.best[id] }[bk];
    show('board', panel('Classement mondial', `${seg('bk', [['victoires', 'Victoires'], ['podiums', 'Podiums'], ['courses', 'Courses'], ['chronos', 'Chronos']], bk)}${bk === 'chronos' ? `<p class="lab" style="margin:0">${label(S.cfg)} <small>${S.cfg.format === 'circuit' ? 'meilleur tour' : 'meilleur temps'}</small></p>` : ''}${l ? (l.length ? rangs(l, bk === 'chronos' ? fmt : x => x) : `<p class="stat">${bk === 'chronos' ? 'Aucun chrono ici. À toi de poser le premier.' : 'Personne au classement pour l’instant. La place de numéro 1 est libre.'}</p>`) : `<p class="note">${esc(er || 'Chargement…')}</p>`}${bk === 'chronos' ? trackForm(S.cfg) : ''}<p class="note">Sur ce téléphone, tu en es à : ${bk === 'chronos' ? fmt(moi) : moi}. Comptent au classement mondial les courses que tu pilotes, avec 8 à 12 billes et 3 tours maximum.</p>${p ? `<div class="row"><p class="grow" style="margin:0">Connecté : <b>${esc(p.pseudo)}</b></p><button class="btn sm" data-a="sors">Me déconnecter</button></div>` : ''}`, p ? '' : '<button class="btn go" data-a="compte">Entrer au classement</button>', true), { set(b) { if (b.dataset.k === 'bk') { bk = b.dataset.v; charge(); } else { common.set(b); charge(); } }, sors() { monde.sors(); charge(); } }, true); };
  const charge = async () => { const k = ++n; l = null; er = ''; draw(); const r = await monde.liste(bk, bk === 'chronos' ? trackId(S.cfg) : null); if (screen !== 'board' || k !== n) return; if (r.l) l = r.l; else er = monde.dit(r.erreur); draw(); };
  redraw = () => {}; preview(); const q = monde.qui(); await charge(); await q; if (screen === 'board') draw();
}
await Promise.race([Promise.all([document.fonts.load('italic 800 20px Saira'), document.fonts.load('900 20px Figtree')]).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);
const openInvite = () => { const c = location.hash.slice(1).toLowerCase(); if (!/^[a-z]{5}$/.test(c)) return false; history.replaceState(null, '', location.pathname); invite = c; online(); if (S.nick) enter(() => net.join('rz-' + c)); else { toast('Choisis un pseudo, puis Rejoindre'); $('#nick').focus(); } return true; };
addEventListener('hashchange', () => { if (!race && !lobby) openInvite(); });
if (!openInvite()) home();
parle({ type: 'rollzerk:pret' });
monde.qui().then(p => { if (p && !S.nick) { S.nick = String(p.pseudo).slice(0, 16); keep(); } });
