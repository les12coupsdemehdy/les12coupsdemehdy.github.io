// ROLLZERK — parties privées en direct entre joueurs (WebRTC). Le créateur du salon relaie les autres, aucun serveur à payer.
import { Peer } from 'peerjs';
export const MAXP = 8;
const OPT = window.__peer || {}, KEYS = new Set(['n', 'tn', 'd', 'cfg', 'go', 's']), wait = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(r, ms, new Error('délai')))]);
const ok = m => m && typeof m === 'object' && JSON.stringify(m).length < 5000;
const pick = p => { const o = {}; if (p && typeof p === 'object') for (const k of Object.keys(p)) if (KEYS.has(k)) o[k] = p[k]; return o; };
const merge = (q, p) => { q.p = { ...q.p }; for (const k in p) p[k] === null ? delete q.p[k] : q.p[k] = p[k]; };
export async function join(name, create = false) {
  const ps = new Map(), cbs = new Set(), links = new Map(); let me = null, bye = false, send, end, dirty = null, tm; const fire = x => cbs.forEach(f => f(x));
  const peer = create ? new Peer('rollzerk2-' + name, OPT) : new Peer(OPT); let fail; const err = new Promise((_, r) => { fail = r; }); err.catch(() => {}); peer.on('error', e => fail(new Error(e.type === 'peer-unavailable' ? 'introuvable' : e.type || 'connexion')));
  const api = () => ({ name, peers: () => [...ps.values()].sort((a, b) => a.t - b.t || (a.id < b.id ? -1 : 1)), set: x => { merge(ps.get(me), x); dirty = { ...dirty, ...x }; tm ||= setTimeout(() => { tm = 0; const d = dirty; dirty = null; send(d); }, 20); fire(); return Promise.resolve(); }, on: f => (cbs.add(f), () => cbs.delete(f)), leave: () => { bye = true; cbs.clear(); clearInterval(hb); peer.destroy(); return Promise.resolve(); } });
  let hb;
  try {
    await wait(Promise.race([new Promise(r => peer.on('open', r)), err]), 20000); me = peer.id;
    if (create) {
      ps.set(me, { id: me, me: true, t: Date.now(), p: {} }); const cast = (x, no) => { for (const [k, l] of links) if (k !== no && l.ready) l.c.send(x); }; send = p => cast({ u: me, p });
      const drop = id => { const l = links.get(id); if (!l) return; links.delete(id); l.c.close(); if (ps.delete(id)) { cast({ l: id }); fire(); } };
      peer.on('connection', c => { const id = c.peer; if (links.has(id)) return c.close(); const l = { c, seen: Date.now(), ready: false, n: 0, w: 0 }; links.set(id, l);
        c.on('open', () => { if (ps.size >= MAXP) { c.send({ full: 1 }); setTimeout(() => drop(id), 500); return; } const t = Date.now(); ps.set(id, { id, me: false, t, p: {} }); c.send({ y: id, ps: [...ps.values()].map(p => ({ id: p.id, t: p.t, p: p.p })) }); l.ready = true; cast({ j: { id, t, p: {} } }, id); fire(); });
        c.on('data', m => { const now = Date.now(); if (now - l.w > 1000) { l.w = now; l.n = 0; } if (++l.n > 60 || !ok(m)) return drop(id); l.seen = now; if (!m.p || !ps.has(id)) return; const p = pick(m.p); merge(ps.get(id), p); cast({ u: id, p }, id); fire(); });
        c.on('close', () => drop(id)); c.on('error', () => drop(id)); });
      peer.on('disconnected', () => { if (!bye) peer.reconnect(); }); hb = setInterval(() => { cast({ h: 1 }); for (const [k, l] of links) if (Date.now() - l.seen > 30000) drop(k); }, 4000);
    } else {
      const c = peer.connect('rollzerk2-' + name, { reliable: true, serialization: 'json' }); let seen = Date.now(); const fin = () => { if (me && !bye) { bye = true; clearInterval(hb); peer.destroy(); fire('fin'); } };
      await wait(Promise.race([err, new Promise((r, x) => c.on('data', m => { seen = Date.now(); if (!ok(m) && !m?.y) return; if (m.full) return x(new Error('plein')); if (m.y) { for (const p of m.ps.slice(0, MAXP)) ps.set(p.id, { id: p.id, me: p.id === me, t: +p.t || 0, p: pick(p.p) }); return r(); }
        if (m.j) ps.set(m.j.id, { id: m.j.id, me: false, t: +m.j.t || 0, p: {} }); else if (m.u) { const q = ps.get(m.u); if (!q || q.me) return; merge(q, pick(m.p)); } else if (m.l) ps.delete(m.l); else return; fire(); }))]), 20000);
      send = p => c.open && c.send({ p }); c.on('close', fin); hb = setInterval(() => { if (c.open) c.send({ h: 1 }); if (Date.now() - seen > 30000) fin(); }, 4000);
    }
    return api();
  } catch (e) { peer.destroy(); throw e; }
}
