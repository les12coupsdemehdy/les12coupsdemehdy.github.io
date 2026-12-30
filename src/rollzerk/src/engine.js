// ROLLZERK — scène 3D, caméras, déroulé d'une course
import * as THREE from 'three';
import { buildTrack, R } from './track.js';
import { Sim, STEP } from './physics.js';
import { buildWorld, skyEnv, LOOK } from './world.js';
import { makeMarble } from './marble.js';
import { PAS, applique } from './defi.js';
import * as snd from './audio.js';
const V = () => new THREE.Vector3(), v1 = V(), v2 = V(), v3 = V(), up = V(), qd = new THREE.Quaternion(), clamp = (x, a, b) => x < a ? a : x > b ? b : x;

export class Engine {
  constructor(canvas, quality) {
    this.cv = canvas; const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = .82; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(58, 1, .1, 1800); this.view = 'drone'; this.t = 0; this.speed = 1; this.shift = [0, 0]; this.marbles = []; this.camP = V(); this.camL = V(); this.camU = new THREE.Vector3(0, 1, 0); this.setQuality(quality);
    addEventListener('resize', () => this.size()); this.last = performance.now(); r.setAnimationLoop(n => this.frame(n)); this.fps = 60;
  }
  setQuality(q) { this.quality = q; this.pr = Math.min(devicePixelRatio || 1, q === 'haute' ? 2 : q === 'moyenne' ? 1.6 : 1); this.r.shadowMap.enabled = q !== 'legere'; this.composer = null; if (q === 'haute') this.bloom(); this.size(); }
  async bloom() {
    try { const [a, b, c, d] = await Promise.all([import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'), import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js')]); if (this.quality !== 'haute') return;
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }), k = new a.EffectComposer(this.r, rt); k.addPass(this.rp = new b.RenderPass(this.scene, this.cam)); k.addPass(new c.UnrealBloomPass(new THREE.Vector2(256, 256), .32, .55, .92)); k.addPass(new d.OutputPass()); this.composer = k; this.size(); } catch (e) { this.composer = null; }
  }
  size() { const w = innerWidth, h = innerHeight; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.composer?.setPixelRatio(this.pr); this.composer?.setSize(w, h); this.cam.aspect = w / h; this.applyShift(); }
  // décale l'image pour laisser la place au panneau (fractions de l'écran)
  applyShift() { const w = innerWidth, h = innerHeight, [x, y] = this.shift; if (x || y) this.cam.setViewOffset(w, h, x * w, y * h, w, h); else this.cam.clearViewOffset(); this.cam.updateProjectionMatrix(); }
  setShift(x, y) { this.shift = [x, y]; this.applyShift(); }

  load(cfg) { // charge une piste (si elle a changé)
    const key = JSON.stringify(cfg) + (this.quality === 'haute'); this.prevOff(); if (this.key === key) return; this.key = key;
    if (this.world) { this.scene.remove(this.world.root); this.world.free(); }
    this.clearMarbles(); this.sim = null; this.tr = buildTrack(cfg); const w = this.world = buildWorld(this.tr, this.r, this.quality === 'haute' || innerWidth > 900); this.scene.add(w.root); this.scene.environment = w.env; this.scene.fog = w.fog; this.scene.background = new THREE.Color(w.look.hor);
    this.tv = []; for (let s = 10; s < this.tr.L; s += 34) { const q = this.tr.S[this.tr.idx(s)], sd = q.k > 0 ? 1 : -1, x = q.x + q.b[0]*sd*(q.w+4.5), z = q.z + q.b[2]*sd*(q.w+4.5); let y = q.y + 5.2; if (cfg.world !== 'espace') y = Math.max(y, w.ground(x, z) + 1.6); this.tv.push({ s, p: new THREE.Vector3(x, y, z) }); }
  }
  clearMarbles() { for (const o of this.marbles) { this.scene.remove(o); o.userData.free(); } this.marbles = []; if (this.ring) { this.scene.remove(this.ring); this.ring = null; } }
  setup(roster, opt) {
    this.clearMarbles(); this.opt = opt; this.sim = new Sim(this.tr, roster, opt); const hi = this.quality !== 'legere';
    this.marbles = this.sim.m.map(m => { const o = makeMarble(m.d, hi); this.scene.add(o); return o; });
    this.follow = Math.max(0, this.sim.m.findIndex(m => m.mine)); this.count = opt.demo ? 0 : 3.99; this.sim.started = !!opt.demo; this.acc = 0; this.ended = false; this.speed = 1; this.snapCam = true; this.lastBeep = 9; this.paused = false;
    if (!opt.demo) { const g = new THREE.TorusGeometry(R * 1.5, .045, 8, 40); g.rotateX(Math.PI / 2); this.ring = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#3fa2ff', transparent: true, opacity: .9 })); this.scene.add(this.ring); }
  }
  get me() { return this.sim?.m[this.follow]; }
  // --- aperçu d'une bille (écran Écurie)
  preview(d) {
    if (!this.pv) { const s = new THREE.Scene(), e = skyEnv(this.r, 'f1'); s.environment = e.env.texture; s.background = new THREE.Color('#0a0f18'); const sun = new THREE.DirectionalLight('#fff', 3); sun.position.set(3, 6, 4); sun.castShadow = true; sun.shadow.mapSize.setScalar(1024); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2, bottom: -2 }); const f = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: '#0d131d', roughness: .28, metalness: .5 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; const p = new THREE.Mesh(new THREE.CylinderGeometry(.62, .7, .16, 64), new THREE.MeshPhysicalMaterial({ color: '#2a313c', roughness: .25, metalness: .8, clearcoat: 1 })); p.position.y = .08; p.castShadow = p.receiveShadow = true; s.add(sun, f, p); this.pv = { s, cam: new THREE.PerspectiveCamera(32, 1, .1, 50) }; }
    const p = this.pv; if (p.o) { p.s.remove(p.o); p.o.userData.free(); } p.o = makeMarble(d); p.o.position.y = .16 + R; p.s.add(p.o); p.on = true;
  }
  prevOff() { if (this.pv) this.pv.on = false; }

  frame(now) {
    let dt = Math.min(.1, (now - this.last) / 1000); this.last = now; if (!(dt > 0)) return; this.t += dt; this.fps += (1 / dt - this.fps) * .03;
    // adaptation automatique à la puissance du téléphone
    if ((this.ft = (this.ft || 0) + dt) > 4) { this.ft = 0; if (document.visibilityState === 'visible') { if (this.fps < 38 && this.pr > .8) { this.pr = Math.max(.8, this.pr * .82); this.size(); } } }
    if (this.pv?.on) { const p = this.pv; p.o.rotation.y += dt * .9; p.o.rotation.x = .3; p.cam.aspect = innerWidth / innerHeight; const far = innerWidth < innerHeight ? 4.6 : 3.5; p.cam.position.set(0, 1.25, far); p.cam.lookAt(0, .5, 0); const [x, y] = this.shift; p.cam.setViewOffset(innerWidth, innerHeight, x * innerWidth, y * innerHeight, innerWidth, innerHeight); this.r.render(p.s, p.cam); return; }
    if (!this.world) return; const sim = this.sim;
    if (sim && !this.paused) {
      if (!sim.started) { this.count -= dt; const c = Math.ceil(this.count); if (c !== this.lastBeep && c <= 3 && c >= 1) { this.lastBeep = c; snd.beep(440); this.onCount?.(c); } if (this.count <= 0) { sim.started = true; snd.beep(880, .5); this.onCount?.(0); } }
      else { this.acc = Math.min(this.acc + dt * this.speed, .12 * this.speed); while (this.acc >= STEP) { if (this.opt.defi) { const m = sim.m[0], n = this.opt.defi.n++; if (n % PAS === 0 && !m.done) { const c = this.opt.defi.lit(); this.opt.defi.log.push(c); applique(m, c); } } sim.step(); this.acc -= STEP; } }
      for (const h of sim.hits) { const d = v1.set(h.m.px, h.m.py, h.m.pz).distanceTo(this.cam.position); if (d < 28 && !this.opt.demo) h.b ? snd.boing(1 - d / 28) : snd.click(h.v * (1 - d / 28)); } sim.hits.length = 0;
      for (const n of sim.news) this.onNews?.(n); sim.news.length = 0;
      const mo = this.me; if (mo && mo.tb > mo.te) { if (mo.tb > mo.te + .6 && !this.opt.demo) snd.turbo(); mo.te = mo.tb; }
      if (!this.opt.demo && mo) snd.allure((this.tr.closed ? sim.laps > 1 && mo.lap === sim.laps - 1 : mo.prog > sim.goal * .8) && !mo.done ? 1.045 : 1);
      if (sim.over && !this.ended) { this.ended = true; sim.rankAll(); this.onEnd?.(sim); }
    }
    if (sim) sim.m.forEach((m, i) => { const o = this.marbles[i]; o.visible = !(m.hold > 0); o.position.set(m.px, m.py, m.pz); if (this.paused) return; const w = Math.hypot(m.wx, m.wy, m.wz); if (w > .01 && sim.started) { qd.setFromAxisAngle(v1.set(m.wx / w, m.wy / w, m.wz / w), Math.min(w * dt * this.speed, 1.2)); o.quaternion.premultiply(qd); } });
    if (this.ring && this.me) { const m = this.me, q = this.tr.S[m.i]; this.ring.visible = this.view !== 'suivi' && !(m.hold > 0); this.ring.position.set(m.px - q.n[0]*R*.8, m.py - q.n[1]*R*.8, m.pz - q.n[2]*R*.8); this.ring.quaternion.setFromUnitVectors(v1.set(0, 1, 0), v2.set(...q.n)); }
    const ts = sim ? sim.time : this.t; for (const f of this.world.mov) f(ts); this.camera(dt); for (const f of this.world.anim) f(this.t, this.cam, dt);
    const w = this.world; w.sky.position.copy(this.cam.position); v1.copy(this.focus); w.sun.position.copy(v1).addScaledVector(w.sunDir, 60); w.sun.target.position.copy(v1);
    if (sim && !this.opt.demo && this.me) { const m = this.me; snd.rolling(this.paused ? 0 : Math.hypot(m.vx, m.vy, m.vz), m.contact, ['stade', 'f1'].includes(this.tr.cfg.world) ? .1 : .015); } else snd.rolling(0, 0, 0);
    this.onFrame?.(dt); if (this.composer) this.composer.render(); else this.r.render(this.scene, this.cam);
  }
  camera(dt) {
    const c = this.cam, tr = this.tr, m = this.me, L = tr.L; let fov = 58, k = 6; up.set(0, 1, 0); this.focus = this.focus || V();
    if (this.view === 'survol' || !m) { const b = tr.box, a = this.t * .09, x = (b.x0+b.x1)/2, z = (b.z0+b.z1)/2, d = Math.max(b.x1-b.x0, b.z1-b.z0) * (innerWidth < innerHeight ? .95 : .72); v1.set(x + Math.cos(a)*d, b.y1*.6 + d*.42, z + Math.sin(a)*d); v2.set(x, b.y1*.35, z); this.focus.copy(v2); k = this.snapCam ? 999 : 2; }
    else {
      const q = tr.S[m.i]; this.focus.set(m.px, m.py, m.pz); if (m.hold > 0) return; const sp = Math.max(0, m.vt || 0);
      if (q.lid && this.view === 'tv' && this.tvc) { this.tvc = null; this.snapCam = true; }
      if (this.view === 'suivi' || q.lid && this.view === 'tv') { const lp = q.lid ? 1 : 0, back = 4.3 + sp*.05, h = lp ? 1.55 : 2.15; let j = m.i, s = 0; while (s < back) { j--; if (j < 0) { if (!tr.closed) { j = 0; break; } j = tr.M - 1; } s += tr.S[j].l; } const p = tr.S[j], ex = clamp(m.x || 0, -3, 3)*.62; v1.set(p.x, p.y, p.z); if (s < back) v1.addScaledVector(v3.set(...p.t), s - back); v1.addScaledVector(v3.set(...p.n), h).addScaledVector(v3.set(...p.b), ex); v2.copy(this.focus).addScaledVector(v3.set(...q.t), 2.6).addScaledVector(v3.set(...q.n), .35); up.set(...p.n).lerp(v3.set(0, 1, 0), lp ? 0 : .35).normalize(); fov = 62 + sp*.75; k = 16; }
      else if (this.view === 'tv') { const s = ((m.prog + tr.lineS) % L + L) % L; let b = this.tv[0], d = 1e9; for (const t of this.tv) { let e = Math.abs(t.s - s - 8); if (tr.closed) e = Math.min(e, L - e); if (t === this.tvc) e -= 7; if (e < d) { d = e; b = t; } } if (b !== this.tvc) { this.tvc = b; this.snapCam = true; } v1.copy(b.p); v2.copy(this.focus); fov = clamp(1100 / v1.distanceTo(v2), 26, 62); k = 9; }
      else { v3.set(...q.t).setY(0).normalize(); v1.copy(this.focus).addScaledVector(v3, -11); v1.y += 9.5; v2.copy(this.focus).addScaledVector(v3, 4); fov = 55; k = 3; }
    }
    if (!isFinite(v1.x + v2.x)) return; if (this.snapCam) { this.snapCam = false; k = 1e4; } const a = 1 - Math.exp(-k*dt), b = 1 - Math.exp(-(k*1.2)*dt); this.camP.lerp(v1, a); this.camL.lerp(v2, b); this.camU.lerp(up, Math.min(1, a)).normalize(); c.position.copy(this.camP); c.up.copy(this.camU); c.lookAt(this.camL); if (innerWidth < innerHeight) fov = Math.min(88, fov * 1.18); if (Math.abs(c.fov - fov) > .05) { c.fov += (fov - c.fov) * Math.min(1, 5*dt + (k > 999 ? 1 : 0)); c.updateProjectionMatrix(); }
  }
}
