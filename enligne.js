// Jouer en ligne : qui est connecté, invitations et parties ouvertes à tous.
const EnLigne=h=>{
  let d={n:0,visible:false,l:[],o:[],i:null},dernier=0,occupe=false,vues=new Set(),sig='';
  const $=s=>document.querySelector(s);
  const mode=m=>m=='mur'?'Seul contre tous':m=='trappe'?'La Trappe':'Les 12 coups';
  const texte=n=>n?n+(n>1?' joueurs connectés':' joueur connecté'):'Voir qui est connecté';
  async function lis(montre){
    if(occupe&&montre==null)return;occupe=true;dernier=Date.now();
    const a={p_jeton:h.jeton()};if(montre!=null)a.p_montre=montre;
    const r=await Reseau.appel('enligne_liste',a);occupe=false;if(r.erreur)return;d=r;affiche();invitation()}
  // une seule boucle : rapide sur la page en ligne, tranquille sur l'accueil, rien pendant une partie lancée
  setInterval(()=>{if(document.hidden)return;const liste=$('#enl')||$('#inviteurs'),jeu=h.code();if(jeu&&!liste)return;if(Date.now()-dernier>(liste||d.visible?4000:20000))lis()},1000);
  function affiche(){
    const b=$('#nligne');if(b)b.textContent=texte(d.n);
    const z=$('#enl');if(z){const s=JSON.stringify([d.l,d.o]);if(z.dataset.s!=s){z.dataset.s=s;z.innerHTML=
      (d.o.length?`<h2>Parties ouvertes</h2><ul class="gens">${d.o.map(p=>`<li>${h.tete(p.p)}<span>Partie de ${h.esc(p.nom)}<small>${mode(p.mode)}, ${p.n} joueur${p.n>1?'s':''}</small></span><button class="btn petit" data-code="${h.esc(p.code)}">Rejoindre</button></li>`).join('')}</ul>`:'')+
      `<h2>Connectés</h2>${gens()}`}}
    const f=$('#inviteurs');if(f){const s=JSON.stringify(d.l);if(f.dataset.s!=s){f.dataset.s=s;f.innerHTML=gens()}}}
  const gens=()=>d.l.length?`<ul class="gens">${d.l.map(j=>`<li>${h.tete(j.p)}<span>${h.esc(j.nom)}<small class="${j.jeu?'':'dispo'}">${j.jeu?'En pleine partie':j.v?`Disponible, ${j.v} victoire${j.v>1?'s':''}`:'Disponible'}</small></span>${j.jeu?'':`<button class="btn sec petit" data-inv="${h.esc(j.id)}" ${j.inv?'disabled':''}>${j.inv=='attend'?'Invité…':j.inv=='non'?'Pas dispo':j.inv=='oui'?'Accepté':'Inviter'}</button>`}</li>`).join('')}</ul>`:
    '<p class="seulici">Personne d\'autre pour l\'instant. Ouvre une partie à tous, ou envoie le lien du jeu à tes amis.</p>';
  function page(){
    d.visible=true;
    h.page(`<section class="ligne"><div class="tete">${h.ico('retour','Retour','ret')}<h1>Jouer en ligne</h1></div>
      <button class="btn" id="ouvrir">Ouvrir une partie à tous</button><div id="enl"><div class="squel"></div><div class="squel"></div></div>
      <p class="credits">Les autres voient ton pseudo et ton personnage quand le jeu est ouvert. En ligne, le chat n'a que des messages tout prêts.</p><button class="lien" id="cache">Ne plus apparaître en ligne</button></section>`);
    $('#ret').onclick=h.accueil;
    $('#ouvrir').onclick=e=>h.occupe(e.currentTarget,()=>cree({ouverte:true}));
    $('#cache').onclick=async()=>{await lis(false);h.toast('Tu n\'apparais plus en ligne.');h.accueil()};
    $('#enl').onclick=e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.code)h.occupe(b,()=>h.entre(b.dataset.code));
      else if(b.dataset.inv)h.occupe(b,async()=>{if(await cree({enligne:true}))await invite(b.dataset.inv)})};
    lis(true)}
  async function cree(o){const r=await Reseau.appel('partie_creer',{p_jeton:h.jeton(),p_mode:'coups',p_options:{temps:20,rythme:'classique',piece:false,...o}});if(h.erreur(r))return false;h.demarre(r);return true}
  async function invite(id){const r=await Reseau.appel('enligne_inviter',{p_jeton:h.jeton(),p_id:id,p_code:h.code()});if(!h.erreur(r))h.toast('Invitation envoyée !');lis()}
  // depuis le salon : inviter des joueurs connectés dans ma partie
  function fenetre(){
    h.fenetre(`<h2>Inviter un joueur en ligne</h2><p>Les autres joueurs te voient en ligne aussi, et le chat passe aux messages tout prêts.</p><div id="inviteurs"><div class="squel"></div></div><button class="lien" id="ok">Fermer</button>`);$('#ok').onclick=h.ferme;
    $('#inviteurs').onclick=e=>{const b=e.target.closest('[data-inv]');if(b)h.occupe(b,()=>invite(b.dataset.inv))};lis(true)}
  function invitation(){
    const i=d.i;if(!i||vues.has(i.id)||h.code()||!$('#voile').hidden||$('.createur'))return;vues.add(i.id);
    Son.bruit('valide');h.vibre([60,40,60]);
    h.fenetre(`<div class="carte"><div>${h.tete(i.p)}</div><div><h2>${h.esc(i.nom)} t'invite</h2><p>${mode(i.mode)}</p></div></div><button class="btn" id="oui">Jouer</button><button class="btn sec petit" id="non">Pas maintenant</button>`);
    const rep=ok=>Reseau.appel('enligne_repondre',{p_jeton:h.jeton(),p_id:i.id,p_ok:ok});
    $('#non').onclick=()=>{h.ferme();rep(false)};$('#oui').onclick=()=>{Son.demarre();Son.prechauffe();h.ferme();rep(true);h.entre(i.code)}}
  return{page,fenetre,lis,bouton:()=>`<button class="btn vert ligneb" id="enligne">Jouer en ligne<small id="nligne">${texte(d.n)}</small></button>`};
};
