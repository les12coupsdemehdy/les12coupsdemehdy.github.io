// ROLLZERK — apparence des billes (textures dessinées à la volée)
import * as THREE from 'three';
import { R, rng } from './track.js';
export const PATTERNS = { spirale: 'Spirale', oeil: 'Œil de chat', marbre: 'Marbre', galaxie: 'Galaxie', lave: 'Lave', rayures: 'Rayures', damier: 'Damier', eclair: 'Éclairs', pois: 'Pois', uni: 'Uni' };
export const FINISH = { verre: 'Verre', acier: 'Acier', perle: 'Nacre', neon: 'Néon', mat: 'Mat' };
const HEX = /^#[0-9a-f]{6}$/i;
export function cleanDesign(d) { // tout ce qui vient d'un autre joueur est filtré ici
  d = d && typeof d === 'object' ? d : {}; const c = (x, f) => HEX.test(x) ? x : f;
  return { n: String(d.n ?? 'Bille').slice(0, 14), p: Object.hasOwn(PATTERNS, d.p) ? d.p : 'uni', f: Object.hasOwn(FINISH, d.f) ? d.f : 'verre', a: c(d.a, '#ff4b2b'), b: c(d.b, '#ffd23f'), c: c(d.c, '#ffffff'), k: Math.max(0, Math.min(99, Math.floor(+d.k || 0))) };
}
export function drawTexture(d, W = 512) {
  const H = W / 2, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), r = rng(7 + d.p.length * 31 + (d.k || 0)), { a, b, c } = d, glass = d.f === 'verre';
  g.fillStyle = a; g.fillRect(0, 0, W, H);
  const wrap = f => { for (const o of [-W, 0, W]) { g.save(); g.translate(o, 0); f(); g.restore(); } };
  if (d.p === 'spirale') for (let k = 0; k < 6; k++) { g.fillStyle = k % 3 === 0 ? b : k % 3 === 1 ? c : a; const x0 = k * W / 6, w = W / (k % 3 === 1 ? 26 : 11); wrap(() => { g.beginPath(); for (let i = 0; i <= 40; i++) g.lineTo(x0 + i / 40 * W * .55 + Math.sin(i * .3 + k) * W * .015, i / 40 * H); for (let i = 40; i >= 0; i--) g.lineTo(x0 + w + i / 40 * W * .55 + Math.sin(i * .3 + k) * W * .015, i / 40 * H); g.fill(); }); }
  if (d.p === 'oeil') { if (glass) { g.clearRect(0, 0, W, H); g.fillStyle = a + '55'; g.fillRect(0, 0, W, H); } for (let k = 0; k < 4; k++) { const x = (k + .5) * W / 4; for (const [w, col] of [[.075, b], [.042, a], [.014, c]]) { g.fillStyle = col; g.beginPath(); g.ellipse(x, H / 2, W * w, H * .47, 0, 0, 7); g.fill(); } } }
  if (d.p === 'marbre' || d.p === 'lave') { for (let k = 0; k < (d.p === 'lave' ? 26 : 34); k++) { let x = r() * W, y = r() * H, an = r() * 7; g.strokeStyle = r() < .65 ? b : c; g.lineWidth = (d.p === 'lave' ? 3 + r() * 9 : 1 + r() * 7) * W / 512; g.globalAlpha = d.p === 'lave' ? .95 : .35 + r() * .6; g.lineJoin = 'round'; const pts = []; for (let i = 0; i < 26; i++) { an += (r() - .5) * 1.1; x += Math.cos(an) * W / 55; y += Math.sin(an) * W / 80; pts.push([x, y]); } wrap(() => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke(); }); } g.globalAlpha = 1; }
  if (d.p === 'galaxie') { for (let k = 0; k < 34; k++) { const x = r() * W, y = r() * H, q = W * (.05 + r() * .13), col = r() < .6 ? b : c; wrap(() => { const G = g.createRadialGradient(x, y, 0, x, y, q); G.addColorStop(0, col + 'aa'); G.addColorStop(1, col + '00'); g.fillStyle = G; g.fillRect(x - q, y - q, 2 * q, 2 * q); }); } g.fillStyle = '#fff'; for (let k = 0; k < 170; k++) { g.beginPath(); g.arc(r() * W, r() * H, r() ** 3 * W / 160 + .4, 0, 7); g.fill(); } }
  if (d.p === 'rayures') [[.3, .4, b], [.46, .54, c], [.6, .7, b]].forEach(([p, q, col]) => { g.fillStyle = col; g.fillRect(0, p * H, W, (q - p) * H); });
  if (d.p === 'damier') for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) if ((i + j) % 2) { g.fillStyle = b; g.fillRect(i * W / 12, j * H / 6, W / 12 + 1, H / 6 + 1); }
  if (d.p === 'eclair') for (let k = 0; k < 5; k++) { const x = k * W / 5; for (const [w, col] of [[.06, b], [.028, c]]) { g.strokeStyle = col; g.lineWidth = W * w; g.lineJoin = 'miter'; wrap(() => { g.beginPath(); [[.02, -.02], [.09, .3], [.03, .36], [.12, .66], [.06, .72], [.14, 1.02]].forEach(p => g.lineTo(x + p[0] * W, p[1] * H)); g.stroke(); }); } }
  if (d.p === 'pois') for (let j = 1; j < 6; j++) { const s = Math.sin(j / 6 * Math.PI), n = Math.max(3, Math.round(10 * s)); for (let i = 0; i < n; i++) { g.fillStyle = (i + j) % 3 ? b : c; const x = (i + (j % 2) / 2) * W / n; wrap(() => { g.beginPath(); g.ellipse(x, j * H / 6, W * .026 / s, W * .026, 0, 0, 7); g.fill(); }); } }
  if (d.k) for (const x of [W * .25, W * .75]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x, H / 2, H * .17, 0, 7); g.fill(); g.fillStyle = '#0a0d13'; g.font = `900 ${H * .22}px Figtree, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.k, x, H / 2 + H * .012); }
  return cv;
}
const G1 = new THREE.SphereGeometry(R, 40, 28);
export function makeMarble(d, hi = true) {
  const t = new THREE.CanvasTexture(drawTexture(d, hi ? 512 : 256)); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
  const o = new THREE.Group(); let m;
  if (d.f === 'acier') m = new THREE.MeshPhysicalMaterial({ map: t, metalness: 1, roughness: .16, envMapIntensity: 1.5 });
  else if (d.f === 'perle') m = new THREE.MeshPhysicalMaterial({ map: t, roughness: .28, clearcoat: 1, clearcoatRoughness: .04, iridescence: 1, iridescenceIOR: 1.7, sheen: .4 });
  else if (d.f === 'neon') m = new THREE.MeshPhysicalMaterial({ map: t, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .95, roughness: .2, clearcoat: 1 });
  else if (d.f === 'mat') m = new THREE.MeshStandardMaterial({ map: t, roughness: .62 });
  else m = new THREE.MeshPhysicalMaterial({ map: t, roughness: .12, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.1, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: .14, transparent: d.p === 'oeil', alphaTest: 0 });
  const core = new THREE.Mesh(G1, m); core.castShadow = true; o.add(core);
  if (d.f === 'verre') { core.scale.setScalar(.88); const sh = new THREE.Mesh(G1, new THREE.MeshPhysicalMaterial({ color: '#000', roughness: 0, metalness: 0, ior: 1.75, envMapIntensity: 1.05, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); sh.renderOrder = 2; o.add(sh); }
  o.userData.free = () => { t.dispose(); o.children.forEach(c => c.material.dispose()); };
  return o;
}
