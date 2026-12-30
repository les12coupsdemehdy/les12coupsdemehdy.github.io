// ROLLZERK, vérificateur : rejoue la course à partir des touches et calcule lui-même le résultat.
import { rejoue } from '../src/defi.js';
const SITE = 'https://les12coupsdemehdy.github.io', BASE = Deno.env.get('SUPABASE_URL'), CLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const T = { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const dit = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: T }), non = (e, s) => dit({ erreur: e }, s);
const rpc = async (f, a) => { const r = await fetch(`${BASE}/rest/v1/rpc/${f}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: CLE, Authorization: `Bearer ${CLE}` }, body: JSON.stringify(a) }); if (!r.ok) { console.error(f, r.status); throw new Error('base'); } return r.json(); };
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: T }); if (req.method !== 'POST') return non('methode', 405);
  try {
    const brut = await req.text(); if (brut.length > 41000) return non('Course trop longue.', 413); let b; try { b = JSON.parse(brut); } catch { return non('requete', 400); }
    if (typeof b?.jeton !== 'string' || !/^[0-9a-f]{64}$/i.test(b.jeton) || typeof b.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(b.id) || typeof b.touches !== 'string') return non('requete', 400);
    const p = await rpc('rz_prendre', { p_jeton: b.jeton, p_id: b.id, p_v: 2 }); if (p.erreur) return non(p.erreur, 409);
    const [world, format, style, v] = p.piste.split('-'), r = rejoue({ piste: { world, format, style, variant: +v }, tours: p.tours, graine: +p.graine, billes: p.billes }, b.touches);
    if (!r.ok) return non('Course refusée : ' + r.raison + '.', 422); if (p.reel < r.temps || p.reel > 1800) return non('Course refusée : durée incohérente.', 422);
    return dit(await rpc('rz_valider', { p_id: b.id, p_temps: r.temps, p_tour: r.meilleurTour, p_place: r.place }));
  } catch (e) { console.error(String(e)); return non('Service indisponible.', 503); }
});
