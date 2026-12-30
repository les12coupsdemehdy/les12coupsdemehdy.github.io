// ROLLZERK — classement mondial. La clé ci-dessous est la clé publique de Supabase, prévue pour être visible :
// elle n'ouvre aucune table. Les temps sont recalculés par le serveur, le jeu ne peut pas en inventer.
const LOCAL = location.hostname === 'localhost', BASE = LOCAL ? location.origin : 'https://zblduxtmgeryuvjlaxho.supabase.co';
// version des pistes : à augmenter si la physique ou les tracés changent, sinon les temps ne sont plus comparables
export const V = 2;
const CLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpibGR1eHRtZ2VyeXV2amxheGhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxNTEwOTEsImV4cCI6MjExMzcyNzA5MX0.uCvp7FIp_hQIgkkR6R8pFiSMVHaaQsF_2aTm3roemcs';
const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } } };
// Même compte que le quiz : sa session est lue, jamais modifiée. « non » = déconnecté ici volontairement.
let mien = ls.get('rz.jeton'); export const jeton = () => mien === 'non' ? null : mien || ls.get('12c-jeton'); export let profil = null;
async function poste(chemin, a, ms = 12000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms);
  try { const r = await fetch(BASE + chemin, { method: 'POST', signal: c.signal, headers: { 'Content-Type': 'application/json', apikey: CLE, Authorization: 'Bearer ' + CLE }, body: JSON.stringify(a) }), j = await r.json(); return r.ok || j?.erreur ? j : { erreur: 'Petit souci technique. Réessaie.' }; } catch { return { erreur: 'reseau' }; } finally { clearTimeout(t); }
}
const rpc = (f, a = {}, ms) => poste('/rest/v1/rpc/' + f, a, ms);
export const dit = e => ({ reseau: 'Pas de connexion au classement mondial. Réessaie.', session: 'Reconnecte-toi pour entrer au classement.', compte: 'Crée un compte pour entrer au classement.', reglages: 'Cette course ne compte pas pour le classement.' })[e] || e;
export async function qui() { if (!jeton()) return profil = null; const r = await rpc('profil_lire', { p_jeton: jeton() }); if (r.profil) profil = r.profil.compte ? r.profil : null; else if (r.erreur === 'session') { profil = null; if (mien && mien !== 'non') { mien = null; ls.set('rz.jeton', null); } } return profil; }
const garde = r => { if (r.jeton) { mien = r.jeton; ls.set('rz.jeton', mien); profil = r.profil; } return r; };
export const ouvre = async (p, m) => garde(await rpc('compte_ouvrir', { p_pseudo: p, p_passe: m })), cree = async (p, m) => garde(await rpc('compte_creer', { p_pseudo: p, p_passe: m }));
export function sors() { if (mien && mien !== 'non') rpc('compte_fermer', { p_jeton: mien }); mien = 'non'; ls.set('rz.jeton', mien); profil = null; }
export const defi = () => rpc('rz_defi', { p_v: V }), liste = (quoi, piste = null) => rpc('rz_classement', { p_quoi: quoi, p_piste: piste, p_jeton: jeton(), p_v: V });
export const depart = o => rpc('rz_depart', { p_jeton: jeton(), p_v: V, ...o }, 6000), envoie = (id, touches) => poste('/functions/v1/rollzerk-score2', { jeton: jeton(), id, touches }, 25000);
