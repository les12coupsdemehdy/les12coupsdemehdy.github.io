// ROLLZERK — moteur physique : billes rigides, roulement réel (rotation + frottement), chocs, gravité.
import { hyp, sin, cos } from './dmath.js';
import { R, FILLET, WALL, LID, rng } from './track.js';
const DT = 1 / 240, I = .4 * R * R, clamp = (x, a, b) => x < a ? a : x > b ? b : x;
export const STEP = DT;
const SV = [0, 0, 0];

export class Sim {
  constructor(track, list, { laps = 1, seed = 1, bots = true } = {}) {
    this.tr = track; this.laps = track.closed ? laps : 1; this.time = 0; this.started = false; this.bots = bots; this.rand = rng(seed); this.hits = []; this.finished = 0; this.news = [];
    this.goal = track.closed ? this.laps * track.L : track.endS - track.lineS;
    const n = list.length, order = list.map((_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    this.m = list.map((e, i) => {
      const slot = order[i], row = slot >> 2, col = slot % 4, s = track.lineS - 1.6 - row * 1.25, k = track.idx(s), q = track.S[k], x = (col - 1.5) * 1.3 + (row % 2 ? .22 : -.22);
      const m = { ...e, id: i, i: k, px: 0, py: 0, pz: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0, x, y: R, prog: s - track.lineS, lastS: s, lap: 0, lapT: 0, bestLap: 0, done: 0, rank: slot + 1, air: 0, out: 0, stuck: 0, maxP: -99, top: 0,
        boost: 1, ctl: { st: 0, bo: 0, br: 0 }, skill: .75 + this.rand() * .25, line: (this.rand() - .5) * 2, ph: this.rand() * 9, nb: 3 + this.rand() * 6, bt: 0, contact: 0, falls: 0, tb: 0, te: 0, vt: 0, bo: 0, ghost: 0, hold: 0, rankT: 0 };
      this.place(m, q, x, R); return m;
    });
    this.rankAll();
  }
  place(m, q, x, y) { m.px = q.x + q.b[0]*x + q.n[0]*y; m.py = q.y + q.b[1]*x + q.n[1]*y; m.pz = q.z + q.b[2]*x + q.n[2]*y; }
  respawn(m) {
    const { S, M, closed } = this.tr; let i = m.i, g = 0;
    do { i = closed ? (i + 1) % M : Math.min(i + 1, M - 1); g++; } while (g < 200 && (S[i].gap || S[i].lid || S[i].kind === 'aimant' || g < 6));
    m.i = i; const q = S[i]; this.place(m, q, (this.rand() - .5) * 2, R + .5); m.vx = q.t[0]*4; m.vy = q.t[1]*4; m.vz = q.t[2]*4; m.wx = m.wy = m.wz = 0; m.out = 0; m.stuck = 0; m.falls++; m.ghost = 1;
  }
  step() {
    if (!this.started) return; const { S, M, closed, L, world, near } = this.tr, g = world.g, mu = world.mu, ms = this.m; this.time += DT; const t = this.time;
    for (const m of ms) {
      if (m.ghost > 0) m.ghost -= DT;
      if (m.hold > 0) { m.hold -= DT; if (m.hold <= 0) this.respawn(m); continue; }
      // --- position sur la piste
      let i = m.i, q, d, c = 0;
      for (;;) { q = S[i]; d = (m.px-q.x)*q.t[0] + (m.py-q.y)*q.t[1] + (m.pz-q.z)*q.t[2]; if (d >= q.l && c++ < 8) { if (i + 1 >= M) { if (!closed) break; i = 0; } else i++; } else if (d < 0 && c++ < 8) { if (i === 0) { if (!closed) break; i = M - 1; } else i--; } else break; }
      m.i = i; const f = clamp(d / q.l, 0, 1), r = S[closed ? (i+1) % M : Math.min(i+1, M-1)];
      const cx = q.x+(r.x-q.x)*f, cy = q.y+(r.y-q.y)*f, cz = q.z+(r.z-q.z)*f;
      let nx = q.n[0]+(r.n[0]-q.n[0])*f, ny = q.n[1]+(r.n[1]-q.n[1])*f, nz = q.n[2]+(r.n[2]-q.n[2])*f, l = 1/hyp(nx,ny,nz); nx*=l; ny*=l; nz*=l;
      let tx = q.t[0]+(r.t[0]-q.t[0])*f, ty = q.t[1]+(r.t[1]-q.t[1])*f, tz = q.t[2]+(r.t[2]-q.t[2])*f; l = 1/hyp(tx,ty,tz); tx*=l; ty*=l; tz*=l;
      const bx = ty*nz-tz*ny, by = tz*nx-tx*nz, bz = tx*ny-ty*nx, dx = m.px-cx, dy = m.py-cy, dz = m.pz-cz;
      let x = dx*bx+dy*by+dz*bz, y = dx*nx+dy*ny+dz*nz; const w = q.w+(r.w-q.w)*f; m.x = x; m.y = y;
      const sNow = q.s + clamp(d, 0, q.l); let ds = sNow - m.lastS; if (closed) { if (ds < -L/2) ds += L; else if (ds > L/2) ds -= L; } m.lastS = sNow; m.prog += ds;
      const vt = m.vx*tx + m.vy*ty + m.vz*tz; m.vt = vt; if (vt > m.top) m.top = vt;
      // --- forces
      const con = m.contact; m.vy -= g*DT; const k = m.ctl;
      if (!m.done) { if (this.bots && m.bot) this.drive(m, w, vt, sNow); } else { k.st = 0; k.bo = 0; k.br = 0; }
      if (k.st) { const a = k.st * (con ? 9.5 : 3) * DT; m.vx += bx*a; m.vy += by*a; m.vz += bz*a; }
      if (k.bo && m.boost > 0 && !m.done) { const a = 8.5*DT; m.vx += tx*a; m.vy += ty*a; m.vz += tz*a; m.boost -= DT/2.2; m.bo = 1; } else { m.boost = Math.min(1, m.boost + DT/9); m.bo = 0; }
      if (k.br && con && vt > 1.5) { const a = 11*DT; m.vx -= tx*a; m.vy -= ty*a; m.vz -= tz*a; }
      if (m.stuck > .9 && !m.done && vt < 3) { const a = 5.5*DT, b = 7*sin(t*2.6+m.ph)*DT; m.vx += tx*a+bx*b; m.vy += ty*a+by*b; m.vz += tz*a+bz*b; } // coup de pouce si une bille reste coincée
      if (q.dv && vt < q.dv && y < 1.3) { const a = Math.min(q.da*DT, q.dv - vt); m.vx += tx*a; m.vy += ty*a; m.vz += tz*a; }
      const sp = hyp(m.vx,m.vy,m.vz), drag = .0062*sp*DT + (con ? .12*DT/(sp+.3) : 0) + (m.done && !closed ? 1.6*DT : 0), kd = Math.max(0, 1-drag); m.vx*=kd; m.vy*=kd; m.vz*=kd;
      m.px += m.vx*DT; m.py += m.vy*DT; m.pz += m.vz*DT;
      x += (m.vx*bx+m.vy*by+m.vz*bz)*DT; y += (m.vx*nx+m.vy*ny+m.vz*nz)*DT; m.contact = 0;
      // --- contacts avec la piste
      const ax = Math.abs(x), sx = x < 0 ? -1 : 1, open = q.gap || r.gap;
      if (!open && y > -.35 && ax < w + .15) {
        const ex = ax-(w-FILLET), ey = y-FILLET;
        if (ex > 0 && ey < 0) { const e = hyp(ex, ey), pen = e-(FILLET-R); if (pen > 0) { const a = -sx*ex/e, b = -ey/e; this.hit(m, bx*a+nx*b, by*a+ny*b, bz*a+nz*b, pen, mu); } }
        else { if (y < R) this.hit(m, nx, ny, nz, R-y, mu); if (ax > w-R && y < WALL+.1) this.hit(m, -sx*bx, -sx*by, -sx*bz, ax-w+R, mu*.5); }
        if (q.lid) { if (y > LID-R) this.hit(m, -nx, -ny, -nz, y-LID+R, mu*.4); if (ax > w-R) this.hit(m, -sx*bx, -sx*by, -sx*bz, ax-w+R, mu*.4); }
      }
      if (!closed && i >= M-2 && d > 0) this.hit(m, -tx, -ty, -tz, .02, .2);
      // --- obstacles
      const pr = near[i]; if (pr !== null) for (let p = 0; p < pr.length; p++) this.obstacle(m, pr[p], S[pr[p].i], t);
      // --- sorties de piste
      if (y < -1.4 || (ax > w+.5 && y < WALL) || y > 14) { m.out += DT; if (m.out > .9) { m.hold = .5; this.news.push({ k: 'chute', m }); } } else m.out = 0;
      if (m.prog > m.maxP + .8) { m.maxP = m.prog; m.stuck = 0; } else if (!m.done) { m.stuck += DT; if (m.stuck > 4.5) { this.respawn(m); m.maxP = m.prog; } }
      this.laplog(m);
    }
    // --- chocs entre billes
    const D = 2*R, n = ms.length;
    for (let a = 0; a < n; a++) { const A = ms[a]; if (A.hold > 0) continue; for (let b = a+1; b < n; b++) { const B = ms[b]; if (B.hold > 0) continue; let dx = B.px-A.px; if (dx > D || dx < -D) continue; let dy = B.py-A.py, dz = B.pz-A.pz; const d2 = dx*dx+dy*dy+dz*dz; if (d2 >= D*D || d2 < 1e-9) continue;
      const d = Math.sqrt(d2), p = (D-d)/2; dx/=d; dy/=d; dz/=d; const fa = 1, fb = 1;
      A.px-=dx*p*fa; A.py-=dy*p*fa; A.pz-=dz*p*fa; B.px+=dx*p*fb; B.py+=dy*p*fb; B.pz+=dz*p*fb;
      // vitesse relative au point de contact (translation + rotation)
      let rx = B.vx-A.vx, ry = B.vy-A.vy, rz = B.vz-A.vz; const vn = rx*dx+ry*dy+rz*dz; if (vn >= 0) continue;
      const e = vn < -.6 ? .82 : 0, j = -(1+e)*vn/2; const sx = A.wx+B.wx, sy = A.wy+B.wy, sz = A.wz+B.wz;
      rx -= R*(sy*dz-sz*dy); ry -= R*(sz*dx-sx*dz); rz -= R*(sx*dy-sy*dx); const rn = rx*dx+ry*dy+rz*dz; rx-=rn*dx; ry-=rn*dy; rz-=rn*dz; const rt = hyp(rx,ry,rz); let jt = Math.min(.12*j, rt/7); if (rt > 1e-6) { rx/=rt; ry/=rt; rz/=rt; } else jt = 0;
      const ix = j*dx-jt*rx, iy = j*dy-jt*ry, iz = j*dz-jt*rz; A.vx-=ix*fa; A.vy-=iy*fa; A.vz-=iz*fa; B.vx+=ix*fb; B.vy+=iy*fb; B.vz+=iz*fb;
      const c = R*jt/I, ux = c*(dy*rz-dz*ry), uy = c*(dz*rx-dx*rz), uz = c*(dx*ry-dy*rx); A.wx+=ux*fa; A.wy+=uy*fa; A.wz+=uz*fa; B.wx+=ux*fb; B.wy+=uy*fb; B.wz+=uz*fb;
      if (vn < -1.2 && this.hits.length < 12) this.hits.push({ v: -vn, m: A, o: B });
    } }
    if ((this.tick = (this.tick||0)+1) % 24 === 0) this.rankAll();
  }
  // choc + frottement de Coulomb contre une surface immobile
  hit(m, nx, ny, nz, pen, mu, sv) {
    m.px += nx*pen; m.py += ny*pen; m.pz += nz*pen; m.contact = 1;
    let vx = m.vx, vy = m.vy, vz = m.vz; if (sv) { vx -= sv[0]; vy -= sv[1]; vz -= sv[2]; }
    const vn = vx*nx+vy*ny+vz*nz; let j = 0; if (vn < 0) { const e = vn < -1.6 ? .42 : 0; j = -(1+e)*vn; if (vn < -3 && this.hits.length < 12) this.hits.push({ v: -vn*.5, m }); }
    let cx = vx-vn*nx, cy = vy-vn*ny, cz = vz-vn*nz; cx -= R*(m.wy*nz-m.wz*ny); cy -= R*(m.wz*nx-m.wx*nz); cz -= R*(m.wx*ny-m.wy*nx);
    const s = hyp(cx,cy,cz); m.vx += j*nx; m.vy += j*ny; m.vz += j*nz;
    if (s > 1e-6) { const jt = Math.min(mu*Math.max(j, .02), s*2/7); cx*=jt/s; cy*=jt/s; cz*=jt/s; m.vx-=cx; m.vy-=cy; m.vz-=cz; const c = R/I; m.wx += c*(ny*cz-nz*cy); m.wy += c*(nz*cx-nx*cz); m.wz += c*(nx*cy-ny*cx); }
  }
  obstacle(m, o, q, t) {
    const dx = m.px-q.x, dy = m.py-q.y, dz = m.pz-q.z, u = dx*q.t[0]+dy*q.t[1]+dz*q.t[2]; if (u > o.reach || u < -o.reach) return; const v = dx*q.b[0]+dy*q.b[1]+dz*q.b[2], h = dx*q.n[0]+dy*q.n[1]+dz*q.n[2];
    if (o.k === 't' || o.k === 'z') { // zones au sol : turbo ou boue
      if (u < 0 || u > o.len || h > 1.1 || v-o.x > o.hw || o.x-v > o.hw || m.done) return; const V = m.vx*q.t[0]+m.vy*q.t[1]+m.vz*q.t[2];
      if (o.k === 't') { m.tb = t; if (V < 17) { const a = Math.min(34*DT, 17-V); m.vx += q.t[0]*a; m.vy += q.t[1]*a; m.vz += q.t[2]*a; } } else if (V > 4.5) { const a = 1-1.9*DT; m.vx *= a; m.vy *= a; m.vz *= a; } return; }
    const push = (a, b, c, pen, su, sb) => { const l = hyp(a,b,c) || 1; a/=l; b/=l; c/=l; if (su !== undefined) { SV[0] = q.t[0]*su+q.b[0]*sb; SV[1] = q.t[1]*su+q.b[1]*sb; SV[2] = q.t[2]*su+q.b[2]*sb; } this.hit(m, q.t[0]*a+q.b[0]*b+q.n[0]*c, q.t[1]*a+q.b[1]*b+q.n[1]*c, q.t[2]*a+q.b[2]*b+q.n[2]*c, pen, .2, su !== undefined ? SV : undefined); };
    if (o.k === 'q') { if (h > 1.5) return; const a = u, b = v-o.x, d = hyp(a,b), p = o.r+R-d; if (p > 0) push(a, b, 0, p); }
    else if (o.k === 'b') { if (h > 1.4) return; const a = u, b = v-o.x, d = hyp(a,b), p = o.r+R-d; if (p > 0) { push(a, b, 0, p); const k = 3.6/(d || 1), ka = a*k*(a < 0 ? .12 : 1), kb = b*k; m.vx += q.t[0]*ka+q.b[0]*kb; m.vy += q.t[1]*ka+q.b[1]*kb; m.vz += q.t[2]*ka+q.b[2]*kb; o.fl = t; if (this.hits.length < 12) this.hits.push({ v: 6, m, b: 1 }); } }
    else if (o.k === 'm') { if (h > 1.2) return; const an = o.ph+o.w*t, c = cos(an), s = sin(an), vv = v-o.x, l = clamp(u*c+vv*s, -o.len, o.len), a = u-l*c, b = vv-l*s, d = hyp(a,b), p = o.r+R-d; if (p > 0) push(a, b, 0, p, -s*l*o.w, c*l*o.w); }
    else { const x = o.amp*sin(o.ph+o.w*t), vx = o.amp*o.w*cos(o.ph+o.w*t), a = u, b = v-x, c = h-.75, d = hyp(a,b,c), p = o.r+R-d; if (p > 0) push(a, b, Math.max(0, c), p, 0, vx); }
  }
  drive(m, w, vt, s) { // pilote automatique : trajectoire + évitement
    if ((m.bt -= DT) > 0) return; m.bt = .06; const { S, M, closed, idx, L } = this.tr; let a = s + 4 + vt*.35; if (closed) a %= L; const q = S[Math.min(idx(a), M-1)];
    let goal = clamp(q.k*9, -.62, .62)*(w-R)*m.skill + m.line*.8 + sin(this.time*.7+m.ph)*.5;
    // les bons bots visent les turbos et évitent la boue
    if (m.skill > .84) { const pr = this.tr.near[(m.i + 12) % M]; if (pr) for (const o of pr) { const e = o.i-m.i; if (e < 1 || e > 24) continue; if (o.k === 't') goal = o.x; else if (o.k === 'z' && Math.abs(o.x-goal) < o.hw+.3) goal = o.x > 0 ? o.x-1.5 : o.x+1.5; else if (o.fixe) goal = o.x > 0 ? -.9 : .9; } }
    for (const o of this.m) if (o !== m) { const d = o.prog-m.prog; if (d > 0 && d < 2.6 && Math.abs(o.x-m.x) < .95) goal += m.x >= o.x ? 1.3 : -1.3; }
    const vx = m.vx*S[m.i].b[0]+m.vy*S[m.i].b[1]+m.vz*S[m.i].b[2]; m.ctl.st = clamp(((clamp(goal, -(w-.7), w-.7)-m.x)*1.3 - vx*.75), -1, 1)*m.skill;
    m.nb -= .06; if (m.nb < 0 && Math.abs(q.k) < .03) { m.ctl.bo = 1; if (m.boost < .15) { m.ctl.bo = 0; m.nb = 5+this.rand()*8; } } else m.ctl.bo = 0;
  }
  laplog(m) {
    if (m.done) return; const L = this.tr.L, t = this.time;
    if (this.tr.closed) { const l = Math.floor(m.prog/L + 1e-9); if (l > m.lap) { m.lap = l; const lt = t-m.lapT; m.lapT = t; if (!m.bestLap || lt < m.bestLap) m.bestLap = lt; this.news.push({ k: 'tour', m, t: lt }); } }
    if (m.prog >= this.goal && !m.soft) { m.done = t; this.finished++; m.rank = this.finished; this.news.push({ k: 'fini', m }); if (this.finished === 1) this.firstDone = t; }
  }
  // état reçu d'un autre joueur : on corrige en douceur, la physique locale continue
  sync(m, a, late) {
    const [i, px, py, pz, vx, vy, vz, prog, done] = a, S = this.tr.S; if (!(i >= 0 && i < this.tr.M) || ![px, py, pz, vx, vy, vz, prog, done].every(Number.isFinite)) return;
    const ex = px+vx*late-m.px, ey = py+vy*late-m.py, ez = pz+vz*late-m.pz, e = hyp(ex, ey, ez), k = e > 7 || m.hold > 0 ? 1 : .3; if (k === 1) { m.i = i|0; m.hold = 0; }
    m.px += ex*k; m.py += ey*k; m.pz += ez*k; const v = k === 1 ? 1 : .7, lim = x => clamp(x, -60, 60); m.vx += (lim(vx)-m.vx)*v; m.vy += (lim(vy)-m.vy)*v; m.vz += (lim(vz)-m.vz)*v;
    m.prog = prog; const q = S[m.i]; m.lastS = q.s + clamp((m.px-q.x)*q.t[0]+(m.py-q.y)*q.t[1]+(m.pz-q.z)*q.t[2], 0, q.l); m.lap = Math.max(m.lap, this.tr.closed ? Math.floor(prog/this.tr.L) : 0);
    if (done > 0 && !m.done) { m.done = done; this.finished++; if (!this.firstDone) this.firstDone = this.time; this.rankAll(); m.rank = this.order.indexOf(m)+1; this.news.push({ k: 'fini', m }); }
  }
  rankAll() { const l = [...this.m].sort((a, b) => (a.done||1e9)-(b.done||1e9) || b.prog-a.prog); l.forEach((m, i) => m.rank = i+1); this.order = l; }
  get over() { return this.finished >= this.m.length || (this.firstDone && this.time > this.firstDone + 40) || this.time > 60 + 75*this.laps; }
}
