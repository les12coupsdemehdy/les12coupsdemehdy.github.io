// ROLLZERK — génération des pistes (aucune dépendance, testable hors navigateur)
import { hyp, sin, cos, atan2, PI } from './dmath.js';
import { GRAINES } from './graines.js';
export const WORLDS = {
  sable:  { nom: 'Désert',      g: 25, mu: .5 },
  neige:  { nom: 'Glacier',     g: 25, mu: .2 },
  stade:  { nom: 'Stade',       g: 25, mu: .5 },
  f1:     { nom: 'Grand Prix',  g: 25, mu: .55 },
  espace: { nom: 'Espace',      g: 19, mu: .45 },
  foret:  { nom: 'Forêt',       g: 25, mu: .5 }
};
export const WORLD_KEYS = Object.keys(WORLDS);
export const R = .42;               // rayon d'une bille
export const FILLET = .9, WALL = 1.45, LID = 2.5;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const LAYOUTS = [
  [[0,0],[20,0],[40,0],[56,6],[62,22],[54,38],[36,40],[22,32],[6,34],[-6,48],[-26,54],[-46,48],[-58,32],[-60,14],[-54,3],[-42,0],[-28,0],[-14,0]],
  [[0,0],[25,0],[50,0],[66,8],[66,24],[50,30],[30,28],[16,36],[22,50],[40,56],[44,70],[28,78],[4,74],[-10,60],[-8,40],[-20,28],[-40,30],[-56,22],[-56,6],[-44,0],[-30,0],[-15,0]],
  [[0,0],[30,0],[60,0],[80,10],[84,30],[72,46],[50,48],[34,56],[16,50],[0,56],[-20,50],[-44,52],[-66,44],[-74,24],[-64,6],[-46,0],[-30,0],[-15,0]]
];
const DS = .4;
export const NB = 8;                // tracés par univers, format et style
// formes des tracés D à H : chaque univers en pioche cinq, légèrement déformées
const FORMES = [
  [[0,0],[25,0],[50,0],[64,8],[60,22],[40,24],[10,22],[-6,31],[0,42],[30,44],[56,46],[66,58],[54,70],[20,70],[-20,68],[-48,62],[-62,44],[-64,20],[-56,4],[-42,0],[-28,0],[-14,0]], // serpent
  [[0,0],[25,0],[48,0],[66,8],[70,26],[54,40],[32,34],[18,14],[8,-10],[-6,-28],[-28,-38],[-52,-32],[-66,-16],[-57,-2],[-42,0],[-28,0],[-14,0]], // huit
  [[0,0],[25,0],[48,0],[62,10],[56,24],[38,28],[32,40],[44,54],[40,70],[20,74],[6,60],[4,42],[-9,32],[-22,44],[-24,64],[-42,72],[-56,58],[-50,40],[-54,24],[-66,12],[-57,1],[-42,0],[-28,0],[-14,0]], // trèfle
  [[0,0],[30,0],[60,0],[88,0],[106,10],[104,26],[84,34],[50,30],[20,38],[-10,30],[-40,38],[-70,34],[-84,20],[-76,5],[-60,0],[-42,0],[-28,0],[-14,0]], // vitesse
  [[0,0],[22,0],[42,0],[57,10],[59,40],[49,60],[38,54],[34,30],[24,19],[14,30],[11,60],[0,72],[-11,60],[-14,32],[-25,21],[-36,32],[-39,56],[-51,62],[-62,46],[-65,18],[-57,3],[-42,0],[-28,0],[-14,0]], // épingles
  [[0,0],[28,0],[56,0],[76,14],[80,44],[62,70],[24,78],[-14,70],[-28,47],[-14,27],[12,24],[26,40],[14,54],[-10,51],[-42,44],[-63,30],[-67,12],[-57,1],[-42,0],[-28,0],[-14,0]], // escargot
  [[0,0],[26,0],[52,0],[70,6],[74,20],[56,40],[34,58],[12,78],[-6,84],[-18,70],[-14,50],[-28,36],[-50,30],[-66,18],[-60,4],[-42,0],[-28,0],[-14,0]], // flèche
  [[0,0],[24,0],[48,0],[62,8],[58,22],[70,34],[62,50],[44,46],[34,60],[16,56],[8,72],[-12,74],[-20,58],[-38,60],[-50,46],[-44,30],[-60,20],[-62,6],[-52,0],[-42,0],[-28,0],[-14,0]] // montagne
];
const dessin = (rand, k) => FORMES[k % 8].map(([x, z]) => z === 0 ? [x, z] : [x + (rand() - .5) * 7, z + (rand() - .5) * 7]);
function closedPath(pts, k, flip) {
  const P = pts.map(p => [p[0] * k, p[1] * k * (flip ? -1 : 1)]), n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n];
    const t0 = 0, t1 = t0 + Math.sqrt(hyp(b[0]-a[0], b[1]-a[1])), t2 = t1 + Math.sqrt(hyp(c[0]-b[0], c[1]-b[1])), t3 = t2 + Math.sqrt(hyp(d[0]-c[0], d[1]-c[1]));
    for (let j = 0; j < 60; j++) {
      const t = t1 + (t2 - t1) * j / 60, q = [];
      for (let m = 0; m < 2; m++) {
        const A1 = (t1-t)/(t1-t0)*a[m] + (t-t0)/(t1-t0)*b[m], A2 = (t2-t)/(t2-t1)*b[m] + (t-t1)/(t2-t1)*c[m], A3 = (t3-t)/(t3-t2)*c[m] + (t-t2)/(t3-t2)*d[m];
        const B1 = (t2-t)/(t2-t0)*A1 + (t-t0)/(t2-t0)*A2, B2 = (t3-t)/(t3-t1)*A2 + (t-t1)/(t3-t1)*A3;
        q[m] = (t2-t)/(t2-t1)*B1 + (t-t1)/(t2-t1)*B2;
      }
      out.push(q);
    }
  }
  return out;
}
function turtle(rand, spec) {
  let x = 0, z = 0, a = 0; const out = [[0, 0]];
  const go = (len, k) => { const n = Math.ceil(len / .2); for (let i = 0; i < n; i++) { a += k * len / n; x += cos(a) * len / n; z += sin(a) * len / n; out.push([x, z]); } };
  const turn = (deg, r, s) => { const L = deg * PI / 180 * r, e = Math.min(5, L / 3); for (let i = 0; i < 5; i++) go(e / 5, s / r * (i + .5) / 5); go(L - e, s / r); for (let i = 4; i >= 0; i--) go(e / 5, s / r * (i + .5) / 5); };
  go(34, 0);
  let side = rand() < .5 ? 1 : -1; const n = spec ? 5 : 8;
  let helix = 0;
  for (let i = 0; i < n; i++) {
    const p = rand();
    if (!helix && i > 1 && p < .3) { turn(400 + rand() * 60, 12, side); helix = 1; }
    else if (p < .55) { turn(50 + rand() * 40, 10 + rand() * 6, side); go(5, 0); turn(50 + rand() * 40, 10 + rand() * 6, -side); }
    else turn(70 + rand() * 90, 10 + rand() * 9, side);
    go(spec ? 30 + rand() * 12 : 10 + rand() * 14, 0);
    side *= rand() < .75 ? -1 : 1;
  }
  go(16, 0);
  return out;
}
function resample(pts, closed) {
  const src = closed ? [...pts, pts[0]] : pts, cum = [0];
  for (let i = 1; i < src.length; i++) cum.push(cum[i-1] + hyp(src[i][0]-src[i-1][0], src[i][1]-src[i-1][1]));
  const L = cum.at(-1), n = Math.round(L / DS), out = []; let j = 0;
  for (let i = 0; i < n; i++) { const s = L * i / (closed ? n : n - 1); while (j < cum.length - 2 && cum[j+1] < s) j++; const t = (s - cum[j]) / (cum[j+1] - cum[j] || 1); out.push([src[j][0] + (src[j+1][0]-src[j][0])*t, src[j][1] + (src[j+1][1]-src[j][1])*t]); }
  return { p: out, ds: L / (closed ? n : n - 1) };
}
function blur(a, w, closed) {
  const n = a.length, o = new Array(n);
  for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -w; k <= w; k++) { let j = i + k; if (closed) j = (j + n) % n; else if (j < 0 || j >= n) j = clamp(j, 0, n - 1); s += a[j]; c++; } o[i] = s / c; }
  return o;
}

export const trackId = c => [c.world, c.format, c.style, c.variant].join('-');
export function validTrack(c) { return !!c && Object.hasOwn(WORLDS, c.world) && ['circuit','rallye'].includes(c.format) && ['classique','spectacle'].includes(c.style) && Number.isInteger(c.variant) && c.variant >= 0 && c.variant < NB; }

export function buildTrack(cfg) {
  const g = GRAINES[[cfg.world, cfg.format, cfg.style].join('-')]?.[cfg.variant]; if (g !== undefined) return tryBuild(cfg, g);
  let seed = hash(trackId(cfg));
  for (let k = 0; k < 400; k++) { const t = tryBuild(cfg, seed + k * 7919); if (t.ok || k === 399) return t; }
}

export function tryBuild(cfg, seed) {
  const rand = rng(seed), closed = cfg.format === 'circuit', spec = cfg.style === 'spectacle', wi = WORLD_KEYS.indexOf(cfg.world);
  const raw = closed ? (cfg.variant < 3 ? closedPath(LAYOUTS[(cfg.variant + wi) % 3], spec ? 1.3 : 1.12, wi % 2) : closedPath(dessin(rand, cfg.variant - 3 + wi * 3 + (spec ? 5 : 0)), (spec ? 1.14 : 1) + rand() * .22, rand() < .5)) : turtle(rand, spec);
  const { p, ds } = resample(raw, closed), n = p.length, W = spec ? 3 : 3.3;
  const at = i => closed ? (i % n + n) % n : clamp(i, 0, n - 1), m = d => Math.round(d / ds);
  // courbure
  const ang = []; for (let i = 0; i < n; i++) { const a = p[at(i-1)], b = p[at(i+1)]; ang.push(atan2(b[1]-a[1], b[0]-a[0])); }
  let kap = ang.map((_, i) => { let d = ang[at(i+1)] - ang[at(i-1)]; while (d > PI) d -= 2*PI; while (d < -PI) d += 2*PI; return d / (2*ds); });
  kap = blur(kap, m(1.2), closed);
  const slope = new Array(n).fill(-(spec ? .07 : .06)), width = new Array(n).fill(W), gap = new Array(n).fill(0), lid = new Array(n).fill(0), dv = new Array(n).fill(0), da = new Array(n).fill(0), lat = new Array(n).fill(0), kind = new Array(n).fill('');
  const loops = [], obs = [], feats = [];
  const liftLen = closed ? (spec ? 40 : 34) : 0, liftA = n - m(liftLen) - m(3), liftB = n - m(3);
  const GRID = 16, END = closed ? n - m(liftLen + 9) : n - m(24);
  // lignes droites -> éléments spectaculaires
  if (spec) {
    const spans = []; let s0 = -1;
    for (let i = m(GRID + 4); i <= END; i++) { const st = i < END && Math.abs(kap[i]) < .022; if (st && s0 < 0) s0 = i; if (!st && s0 >= 0) { if ((i - s0) * ds > 10) spans.push([s0, i]); s0 = -1; } }
    let nl = 0, nj = 0;
    for (let [a, b] of spans) { if (a * ds < 30 && (b - a) * ds < 25) a = Math.min(b, m(42));
      let len = (b - a) * ds;
      if (len >= 25 && nl < 2 && (nl === 0 || nj > 0 || len < 21)) {
        const c = a + m(14); loops.push(c); nl++; feats.push('looping');
        for (let i = a - m(3); i < c + m(10); i++) { const j = at(i), d = (i - c) * ds; width[j] = 1.9; slope[j] = -.03; if (d < 0) { dv[j] = 21.5; da[j] = 34; kind[j] = 'aimant'; } lat[j] = d < 0 ? -.5 * smooth((d + 11) / 9) : .5 * (1 - smooth(d / 9)); }
        a = c + m(12); len = (b - a) * ds;
      } else if (len >= 21 && nj < (closed ? 1 : 2)) {
        const c = a + m(9), g = 4.6; nj++; feats.push('saut');
        for (let i = a; i < c; i++) { dv[i] = 13.5; da[i] = 26; kind[i] = 'aimant'; slope[i] = -.02; }
        for (let i = c; i < c + m(g); i++) { gap[i] = 1; slope[i] = -.5; }
        for (let i = c + m(g); i < c + m(g + 7); i++) slope[i] = -.14;
        a = c + m(g + 8); len = (b - a) * ds;
      }
    }
  }
  // --- obstacles et zones : il y en a tout le long, pour que rien ne soit joué avant l'arrivée
  {
    const occ = i => { for (let k = -m(3); k <= m(5); k++) { const j = at(i + k); if (kind[j] || gap[j] || width[j] < W - .01 || slope[j] < -.12) return true; } return false; };
    const put = (k, i, x, o = {}) => obs.push({ k, i: at(i), x, ...o }), F = W - FILLET, sg = () => rand() < .5 ? -1 : 1;
    let sac = [], prec = ''; const DROIT = ['quilles', 'moulin', 'pendule', 'turbos', 'bumpers', 'chicane', 'porte', 'boue', 'tourniquets', 'turbos'], tire = () => { for (;;) { if (!sac.length) { sac = [...DROIT]; for (let i = sac.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [sac[i], sac[j]] = [sac[j], sac[i]]; } } const k = sac.pop(); if (k !== prec) return prec = k; } };
    let i = m(closed ? GRID + 11 : 34), fin = END - m(closed ? 3 : 6);
    while (i < fin) {
      if (occ(i)) { i += m(2); continue; }
      const kp = kap[at(i + m(1.5))], ak = Math.abs(kp);
      if (ak < .032) { const k = tire(); feats.push(k);
        if (k === 'quilles') for (let r = 0; r < 3; r++) for (let q = -2; q <= 2; q++) { const x = (q + (r % 2 ? .5 : 0)) * 1.9; if (Math.abs(x) < W - .7) put('q', i + m((r - 1) * 2.1), x, { r: .16 }); }
        if (k === 'moulin') put('m', i, 0, { len: W - 1.15, r: .17, w: sg() * 1.7, ph: rand() * 6 });
        if (k === 'tourniquets') for (const s of [-1, 1]) put('m', i, s * F * .62, { len: .62, r: .15, w: s * 3.1, ph: rand() * 6 });
        if (k === 'pendule') put('p', i, 0, { len: 5, r: .62, amp: W - .5, w: 2.1, ph: rand() * 6 });
        if (k === 'bumpers') { const s = sg(); put('b', i, s * F * .55, { r: .42 }); put('b', i + m(2.6), -s * F * .5, { r: .42 }); }
        if (k === 'chicane') { const s = sg(); put('m', i, s * (W - 1.05), { len: .95, r: .15, w: 0, ph: s * -.95, fixe: 1 }); put('m', i + m(5), -s * (W - 1.05), { len: .95, r: .15, w: 0, ph: s * .95, fixe: 1 }); }
        if (k === 'porte') { for (const x of [-.75, .75]) put('q', i, x * 1.25, { r: .2 }); put('t', i + m(.6), 0, { len: 3, hw: .7 }); }
        if (k === 'turbos') { const s = sg(); put('t', i, s * F * .55, { len: 3.4, hw: .8 }); put('z', i, -s * F * .55, { len: 3.4, hw: .8 }); }
        if (k === 'boue') { const s = sg(); put('z', i, 0, { len: 3.6, hw: 1 }); put('t', i + m(4.6), s * F * .7, { len: 3, hw: .75 }); }
      } else if (ak < .11) { const o = kp > 0 ? 1 : -1, u = rand(); // virage : l'intérieur n'est pas toujours le bon choix
        if (u < .42) { put('t', i, -o * F * .6, { len: 3.2, hw: .8 }); feats.push('turbo'); } else if (u < .75) { put('z', i, o * F * .6, { len: 3.4, hw: .85 }); feats.push('boue'); } else { put('b', i, o * F * .35, { r: .38 }); feats.push('bumper'); }
      } else { i += m(2); continue; }
      i += m(17 + rand() * 7);
    }
  }
  if (closed) { // remontée mécanique
    let drop = 0; for (let i = 0; i < n; i++) if (i < liftA || i >= liftB) drop -= slope[i] * ds;
    for (let i = liftA; i < liftB; i++) { slope[i] = drop / ((liftB - liftA) * ds); dv[i] = 9; da[i] = 70; kind[i] = 'tapis'; }
  } else for (let i = n - m(15); i < n; i++) slope[i] = 0;
  let sl = blur(slope, m(1.4), closed); const wd = blur(width, m(2.2), closed), bankK = blur(kap, m(2.6), closed);
  // hauteur
  const y = [0]; for (let i = 1; i < n; i++) y.push(y[i-1] + sl[i-1] * ds);
  if (closed) { const err = y[n-1] + sl[n-1] * ds; for (let i = 0; i < n; i++) y[i] -= err * i / n; }
  const mn = Math.min(...y); for (let i = 0; i < n; i++) y[i] += 2.4 - mn;
  // points 3D + loopings
  const S = [], OFF = 2 * 1.9 + .9, LR = 4.6, mapI = [];
  for (let i = 0; i < n; i++) {
    const c = cos(ang[i]), s = sin(ang[i]), ox = -s, oz = c, o = lat[i] * OFF;
    const base = { x: p[i][0] + ox * o, y: y[i], z: p[i][1] + oz * o, bank: clamp(bankK[i] * 5.2, -.62, .62), w: wd[i], gap: gap[i], lid: 0, dv: dv[i], da: da[i], kind: kind[i], k: bankK[i], up: null };
    if (loops.includes(i)) {
      const N = Math.round(2 * PI * LR / DS), bx = p[i][0], bz = p[i][1];
      for (let j = 0; j < N; j++) {
        const th = 2 * PI * j / N, l = OFF * (th / (2 * PI) - .5), f = LR * sin(th), h = LR * (1 - cos(th));
        S.push({ x: bx + c * f + ox * l, y: y[i] + h, z: bz + s * f + oz * l, bank: 0, w: 1.9, gap: 0, lid: 1, dv: 12.5, da: 40, kind: 'loop', k: 0, up: [-c * sin(th), cos(th), -s * sin(th)] });
      }
      mapI.push(S.length); continue;
    }
    mapI.push(S.length); S.push(base);
  }
  const M = S.length, nx = i => closed ? (i + M) % M : clamp(i, 0, M - 1);
  // repères T, N, B
  let cum = 0;
  for (let i = 0; i < M; i++) {
    const a = S[nx(i-1)], b = S[nx(i+1)], q = S[i]; let tx = b.x-a.x, ty = b.y-a.y, tz = b.z-a.z, l = hyp(tx,ty,tz); q.t = [tx/l, ty/l, tz/l];
    const u = q.up || [0,1,0]; let d = u[0]*q.t[0]+u[1]*q.t[1]+u[2]*q.t[2], N = [u[0]-d*q.t[0], u[1]-d*q.t[1], u[2]-d*q.t[2]]; l = hyp(N[0], N[1], N[2]); N = N.map(v => v/l);
    const T = q.t, B = [T[1]*N[2]-T[2]*N[1], T[2]*N[0]-T[0]*N[2], T[0]*N[1]-T[1]*N[0]], cb = cos(q.bank), sb = sin(q.bank);
    q.n = [N[0]*cb+B[0]*sb, N[1]*cb+B[1]*sb, N[2]*cb+B[2]*sb]; q.b = [B[0]*cb-N[0]*sb, B[1]*cb-N[1]*sb, B[2]*cb-N[2]*sb];
  }
  for (let i = 0; i < M; i++) { const q = S[i], b = S[nx(i+1)]; q.s = cum; q.l = (closed || i < M-1) ? hyp(b.x-q.x, b.y-q.y, b.z-q.z) : DS; cum += q.l; }
  const L = closed ? cum : S[M-1].s;
  for (const o of obs) o.i = mapI[o.i];
  const near = new Array(M).fill(null); for (const o of obs) o.reach = o.k === 'm' ? o.len + o.r + R + .01 : o.k === 't' || o.k === 'z' ? o.len + .01 : o.r + R + .01;
  for (const o of obs) for (let d = -14; d <= 14; d++) { const i = o.i + d; if (i >= 0 && i < M) (near[i] ||= []).push(o); }
  for (const l of loops) feats.loop = 1;
  const idx = s => { let a = 0, b = M - 1; while (a < b) { const c = (a + b + 1) >> 1; if (S[c].s <= s) a = c; else b = c - 1; } return a; };
  const lineS = GRID, endS = closed ? L : L - 14;
  // vérifie que la piste ne se traverse pas elle-même
  let ok = true;
  for (let i = 0; i < M && ok; i += 4) for (let j = i + 40; j < M; j += 4) {
    if (closed && i + M - j < 40) continue; const a = S[i], b = S[j], h = hyp(a.x-b.x, a.z-b.z);
    if (h < a.w + b.w + (j - i < 140 ? .5 : 1.6) && Math.abs(a.y-b.y) < 4.3) { if (a.up && b.up && j - i < 90) continue; if ((a.up || b.up) && j - i < 90) continue; ok = false; break; }
  }
  if (spec && !loops.length) ok = false;
  let x0=1e9,x1=-1e9,z0=1e9,z1=-1e9,y1=0; for (const q of S) { x0=Math.min(x0,q.x);x1=Math.max(x1,q.x);z0=Math.min(z0,q.z);z1=Math.max(z1,q.z);y1=Math.max(y1,q.y); }
  return { cfg, S, M, L, closed, spec, obs, near, kmax: Math.max(...kap.map(Math.abs)), feats, lineS, endS, idx, ok, W, box: { x0, x1, z0, z1, y1 }, world: WORLDS[cfg.world] };
}
