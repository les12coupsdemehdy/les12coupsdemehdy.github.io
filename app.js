{
(()=>{ const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],app=$('#app'),voile=$('#voile');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const lire=(k,d)=>{try{return JSON.parse(localStorage.getItem('12c-'+k))??d}catch{return d}};
const ecrire=(k,v)=>{try{v==null?localStorage.removeItem('12c-'+k):localStorage.setItem('12c-'+k,JSON.stringify(v))}catch{}};
const IC={menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',retour:'<path d="M15 5l-7 7 7 7"/>',son:'<path d="M4 9v6h4l5 4V5L8 9ZM16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>',muet:'<path d="M4 9v6h4l5 4V5L8 9ZM17 9l5 6M22 9l-5 6"/>',de:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 8.5h.01M15.5 15.5h.01M12 12h.01"/>',oeil:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',oeilnon:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM4 20L20 4"/>',partage:'<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>',coupe:'<path d="M7 4h10v5a5 5 0 0 1-10 0ZM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 14v4M8 20h8"/>',jeux:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',tele:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>'};
const svg=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`,ico=(n,l,id)=>`<button type="button" class="rond" id="${id}" aria-label="${l}">${svg(n)}</button>`;
// les personnages en image : bien plus léger quand il y a 100 joueurs
const vignettes=new Map();
const tete=(p,h='joie')=>{const k=h+JSON.stringify(p);if(!vignettes.has(k))vignettes.set(k,'data:image/svg+xml,'+encodeURIComponent(avatar(p,h).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')));return`<img class="av" alt="" src="${vignettes.get(k)}">`};
let TXT={},THEMES=[],jeton=lire('jeton',null),profil=null,code=null,R=null,moi=null,ecran=false,rendue='',minuteur=0,sonForce=null,boucleT=0,avance=0,sondage=0;
const humeur=h=>{document.body.dataset.h=h||'';window.Scene?.humeur(h||'')};
const page=(h,c='')=>{app.innerHTML=h;app.className=c;scrollTo(0,0);visage.trouve()};
const attend=ms=>new Promise(f=>setTimeout(f,ms));
const vibre=v=>{try{navigator.vibrate?.(v)}catch{}};
{let s='<circle r="470" fill="none" stroke="#f4b73b" stroke-width="10" opacity=".5"/><circle r="380" fill="none" stroke="#f4b73b" stroke-width="4" opacity=".4"/>';for(let i=0;i<60;i++)s+=`<rect x="${i%5?-2:-9}" y="${i%5?-440:-452}" width="${i%5?4:18}" height="${i%5?26:56}" rx="${i%5?2:7}" fill="#f4b73b" opacity="${i%5?.35:.75}" transform="rotate(${i*6})"/>`;$('#cadran').innerHTML=s}

// ---------- visage du présentateur ----------
const visage={img:new Image(),yeux:new Image(),c:null,b:0,cligne:0,prochain:2000,trouve(){this.c=document.querySelector('.montre canvas');this.k=''},
  boucle(t){requestAnimationFrame(x=>visage.boucle(x));const c=visage.c;if(!c||!visage.img.naturalWidth)return;
    const v=Son.bouche();visage.b+=(v-visage.b)*(v>visage.b?.6:.32);if(t>visage.prochain){visage.cligne=t+130;visage.prochain=t+2200+Math.random()*3200}
    const f=Math.min(4,Math.round(visage.b*4.6)),y=t<visage.cligne,k=f+'|'+y+'|'+(visage.b>.05?Math.round(t/40):Math.round(t/80));if(k==visage.k)return;visage.k=k;
    const x=c.getContext('2d'),a=Math.sin(t/900)*.012+visage.b*Math.sin(t/170)*.022;x.save();x.clearRect(0,0,440,440);x.translate(220,300);x.rotate(a);x.scale(1.04,1.04);x.translate(-220,-300-visage.b*4);x.drawImage(visage.img,f*440,0,440,440,0,0,440,440);if(y&&visage.yeux.naturalWidth)x.drawImage(visage.yeux,0,0);x.restore()}};
visage.img.src='img/mehdy.webp';visage.yeux.src='img/yeux.webp';requestAnimationFrame(t=>visage.boucle(t));
const montre=()=>`<div class="montre" role="img" aria-label="Mehdy, le présentateur"><canvas width="440" height="440"></canvas><svg viewBox="-100 -100 200 200" aria-hidden="true"><circle r="90" fill="none" stroke="#0a1236" stroke-width="19"/><circle r="99" fill="none" stroke="#f4b73b" stroke-width="3"/><circle r="81" fill="none" stroke="#f4b73b" stroke-width="2.5"/>${[...Array(12)].map((_,i)=>`<rect class="coup" x="-4.5" y="-97" width="9" height="14" rx="3" transform="rotate(${i*30+30})"/>`).join('')}</svg></div>`;
const hote=(t='')=>`<div class="hote">${montre()}<div class="bulle" id="bulle" aria-live="polite">${esc(t)}</div></div>`;

// ---------- Mehdy parle ----------
function parle(...m){
  let l=[],mots=[];
  for(const x of m){
    if(typeof x=='string'){if(!TXT[x])continue;const i=Math.floor(Math.random()*(x=='bon'?3:TXT[x].length));mots.push(TXT[x][i][0]);l.push(Son.ligne(x,i))}
    else if(x.nom!=null){mots.push(x.nom+(x.fin??' !'));const y=Son.prenom(x.nom);y&&l.push(y)}
    else if(x.q!=null)l.push(Son.question(x.q));
    else if(x.rep!=null){mots.push(x.mot);l.push(Son.question(x.rep,1))}
  }
  const b=$('#bulle');if(b&&mots.length)b.textContent=mots.join(' ');Son.dis(l.filter(Boolean));
}

// ---------- fenêtres ----------
function fenetre(h){voile.hidden=false;voile.innerHTML=`<div class="fenetre" role="dialog" aria-modal="true">${h}</div>`;voile.querySelector('input,button')?.focus({preventScroll:true})}
const ferme=()=>{voile.hidden=true;voile.innerHTML=''};
voile.addEventListener('click',e=>{if(e.target==voile&&!voile.dataset.bloque)ferme()});
addEventListener('keydown',e=>{if(e.key=='Escape'&&!voile.hidden)ferme();if(voile.hidden&&/^[1-4a-d]$/i.test(e.key)&&!/INPUT/.test(document.activeElement.tagName)){const i='1234'.includes(e.key)?e.key-1:'abcd'.indexOf(e.key.toLowerCase());$$('.rep')[i]?.click()}});
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),3200)}
const erreur=r=>{if(!r?.erreur)return false;toast(r.erreur=='reseau'?'Connexion perdue. Vérifie ton réseau.':r.erreur=='session'?'Reconnecte-toi pour continuer.':r.erreur=='fini'?'Cette partie est terminée.':r.erreur);return true};
const curseurs=()=>`<label for="v-voix">Voix de Mehdy<input id="v-voix" type="range" min="0" max="1" step=".05" value="${Son.reg.voix}"></label><label for="v-mus">Musique<input id="v-mus" type="range" min="0" max="1" step=".05" value="${Son.reg.musique}"></label><label for="v-bru">Bruitages<input id="v-bru" type="range" min="0" max="1" step=".05" value="${Son.reg.bruits}"></label>`;
function brancheCurseurs(){$('#v-voix').oninput=e=>Son.regle({voix:+e.target.value});$('#v-mus').oninput=e=>Son.regle({musique:+e.target.value});$('#v-bru').oninput=e=>Son.regle({bruits:+e.target.value})}
const inter=(id,on,t,s)=>`<button type="button" class="junior" id="${id}" aria-pressed="${on}"><i></i><span>${t}<small>${s}</small></span></button>`;
const bascule=b=>{const v=b.getAttribute('aria-pressed')!='true';b.setAttribute('aria-pressed',v);Son.bruit('clic');return v};
const CREDITS='Voix de synthèse (IA) : Piper, corpus UPMC Pierre, licence CC BY-SA 4.0. Génériques et duels : Mehdy, avec Suno. Autres musiques, bruitages et personnages : créés pour ce jeu. Jeu fait maison entre amis, sans lien avec une chaîne ou une émission de télévision.';
function reglageSon(){fenetre(`<h2>Le son</h2>${code?inter('ici',!Son.muet,'Son sur ce téléphone','À couper si vous êtes tous dans la même pièce'):''}${curseurs()}<p>Aucun son sur iPhone ? Désactive le mode silencieux.</p><button class="btn" id="ok">C'est bon</button><p class="credits">${CREDITS}</p>`);brancheCurseurs();$('#ok').onclick=ferme;if(code)$('#ici').onclick=e=>{sonForce=bascule(e.currentTarget);regleSon()}}
function regles(){fenetre(`<h2>Les règles</h2><h3>Les 12 coups</h3><ul><li>Chacun répond à son tour, avec 4 réponses au choix.</li><li>1 erreur : orange. 2 erreurs : rouge. Et qui dit rouge dit duel !</li><li>Le joueur au rouge désigne un adversaire, qui choisit un thème et répond. Bonne réponse : le rouge est éliminé. Erreur : c'est l'adversaire qui sort.</li><li>À deux, le dernier coup : 60 secondes chacun, une erreur coûte 5 secondes.</li></ul><h3>Seul contre tous</h3><ul><li>La roue tire un joueur au sort : il affronte tout le mur.</li><li>Tout le monde répond en même temps. Dans le mur, une erreur et tu tombes.</li><li>Le joueur seul gagne s'il fait tomber tout le mur ou s'il tient 12 bonnes réponses. À sa première erreur, le mur gagne.</li><li>Il a 5 jokers : 50/50, avis du public, appel à un ami, changer de question, deuxième chance.</li><li>Tombé du mur ? Continue à répondre : tu fais partie du public.</li></ul><h3>La Trappe</h3><ul><li>Chacun commence avec 1 000 000 € (pour de faux) et 8 questions : 4 trappes, puis 3, puis 2 pour la dernière.</li><li>Place tout ton argent sur une ou plusieurs réponses. Une trappe doit toujours rester vide.</li><li>Les mauvaises trappes s'ouvrent : ce qui est dessus est perdu, et l'argent pas placé à temps aussi.</li><li>Le plus riche à la fin gagne, ou le dernier qui a encore de l'argent. On peut jouer seul pour battre son record.</li><li>En équipe, vous avez un million pour vous tous : avant chaque question il est partagé, et chacun place sa part.</li></ul><button class="btn" id="ok">Compris</button>`);$('#ok').onclick=ferme}

// ---------- compte ----------
const champPasse=(id,ac)=>`<div class="passe"><input id="${id}" type="password" autocomplete="${ac}" minlength="6" maxlength="72" placeholder="Mot de passe" aria-label="Mot de passe"><button type="button" class="oeilb" aria-label="Afficher le mot de passe">${svg('oeil')}</button></div>`;
document.addEventListener('click',e=>{const b=e.target.closest('.oeilb');if(!b)return;const i=b.previousElementSibling,v=i.type=='password';i.type=v?'text':'password';b.innerHTML=svg(v?'oeilnon':'oeil');b.setAttribute('aria-label',v?'Cacher le mot de passe':'Afficher le mot de passe')});
function garde(r){if(r.jeton){jeton=r.jeton;ecrire('jeton',jeton)}if(r.profil)profil=r.profil}
async function occupe(b,f){if(b.disabled)return;b.disabled=true;b.classList.add('charge');try{return await f()}finally{b.disabled=false;b.classList.remove('charge')}}
function connexion(suite){
  fenetre(`<h2>Content de te revoir</h2><form id="fc"><input id="cp" class="champ" maxlength="14" autocomplete="username" autocapitalize="none" placeholder="Ton pseudo" aria-label="Ton pseudo">${champPasse('cm','current-password')}<p class="faute" id="cf" role="alert"></p><button class="btn" id="cv">Me connecter</button></form><button class="btn sec petit" id="cn">Créer un personnage</button><p class="credits">Mot de passe oublié ? Sans adresse e-mail, il ne peut pas être récupéré.</p>`);
  $('#cn').onclick=()=>{ferme();createur(suite)};
  $('#fc').onsubmit=e=>{e.preventDefault();Son.demarre();occupe($('#cv'),async()=>{const r=await Reseau.appel('compte_ouvrir',{p_pseudo:$('#cp').value,p_passe:$('#cm').value});if(r.erreur){$('#cf').textContent=r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur;return}garde(r);ferme();Son.bruit('bon');(suite||accueil)()})};
}
function monProfil(){
  const p=profil,v=p.victoires+p.victoires_mur;
  fenetre(`<div class="carte"><div>${tete({...p.perso,extra:v&&p.rang==1?'couronne':p.perso.extra})}</div><div><h2>${esc(p.pseudo)}</h2><p>${p.compte?'Compte enregistré':'Invité : crée un mot de passe pour garder ton pseudo'}</p></div></div>
  <div class="stats"><div><b>${p.victoires}</b>12 coups</div><div><b>${p.victoires_mur}</b>Seul contre tous</div><div><b>${p.parties}</b>Parties</div><div><b>${p.reponses?Math.round(p.bonnes/p.reponses*100)+' %':'0'}</b>Bonnes réponses</div>${p.record_trappe?`<div><b>${p.victoires_trappe}</b>La Trappe</div><div><b>${Trap.eur(p.record_trappe)}</b>Record à la Trappe</div>`:''}</div>
  <button class="btn" id="pm">Changer mon personnage</button>${p.compte?'':`<form id="fg"><input type="text" autocomplete="username" value="${esc(p.pseudo)}" hidden>${champPasse('gm','new-password')}<p class="faute" id="gf" role="alert"></p><button class="btn sec" id="gv">Garder mon pseudo</button></form>`}
  <div class="rangee"><button class="lien" id="pd">${p.compte?'Me déconnecter':'J\'ai déjà un compte'}</button><button class="lien" id="ps">Supprimer mes données</button></div><button class="btn sec petit" id="ok">Fermer</button>`);
  $('#ok').onclick=ferme;$('#pm').onclick=()=>{ferme();createur(accueil)};
  if(!p.compte)$('#fg').onsubmit=e=>{e.preventDefault();occupe($('#gv'),async()=>{const r=await Reseau.appel('compte_creer',{p_pseudo:p.pseudo,p_passe:$('#gm').value,p_perso:p.perso,p_jeton:jeton});if(r.erreur){$('#gf').textContent=r.erreur;return}garde(r);ferme();toast('C\'est enregistré. Note bien ton mot de passe !');accueil()})};
  $('#pd').onclick=async()=>{if(p.compte){await Reseau.appel('compte_fermer',{p_jeton:jeton});jeton=profil=null;ecrire('jeton',null);ferme();accueil()}else connexion(accueil)};
  $('#ps').onclick=()=>{fenetre(`<h2>Tout supprimer ?</h2><p>Ton pseudo, ton personnage et tes victoires seront effacés pour de bon.</p><form id="fs">${p.compte?champPasse('sm','current-password'):''}<p class="faute" id="sf" role="alert"></p><button class="btn rouge" id="sv">Supprimer définitivement</button></form><button class="btn sec petit" id="ok">Annuler</button>`);$('#ok').onclick=ferme;
    $('#fs').onsubmit=e=>{e.preventDefault();occupe($('#sv'),async()=>{const r=await Reseau.appel('compte_supprimer',{p_jeton:jeton,p_passe:$('#sm')?.value??null});if(r.erreur){$('#sf').textContent=r.erreur;return}jeton=profil=null;ecrire('jeton',null);ferme();accueil()})}};
}
const seg=(id,v,l)=>`<div class="seg" id="${id}">${l.map(([k,t])=>`<button type="button" data-v="${k}" aria-pressed="${String(k)==String(v)}">${t}</button>`).join('')}</div>`;
function brancheSeg(id,f){const d=$('#'+id);if(d)d.onclick=e=>{const b=e.target.closest('button');if(!b)return;$$(`#${id} button`).forEach(x=>x.setAttribute('aria-pressed',x==b));Son.bruit('clic');f(b.dataset.v)}}

// createur(suite) : mon personnage ; createur(suite,{local}) : quelqu'un qui joue sur ce téléphone
function createur(suite,o={}){
  const loc=o.local,p=loc||!profil?persoHasard():{...profil.perso};if(!COIFFES[p.g]?.some(c=>c[0]==p.coiffe))p.coiffe=COIFFES[p.g][0][0];
  let junior=false,avecCompte=!profil&&!loc;const bloque=profil?.compte&&!loc;
  page(`<section class="createur"><div class="tete">${ico('retour','Retour','ret')}<h1>${loc?'Un joueur de plus':profil?'Ton personnage':'Crée ton personnage'}</h1></div>
   <form id="fp"><div class="miroir"><div class="cadre" id="cadre"></div><div><input id="nom" maxlength="14" autocomplete="${loc?'off':'username'}" autocapitalize="words" enterkeyhint="done" placeholder="${loc?'Son prénom':'Ton pseudo'}" aria-label="Pseudo" value="${loc?'':esc(profil?.pseudo||'')}" ${bloque?'readonly':''}><div class="rangee">${seg('genre',p.g,[['h','Homme'],['f','Femme']])}${ico('de','Personnage au hasard','hasard')}</div></div></div>
   ${avecCompte?`<div class="compte">${inter('gard',true,'Garder mon pseudo et mes victoires','Juste un mot de passe, pas besoin d\'e-mail')}<div id="zp">${champPasse('mdp','new-password')}</div><button type="button" class="lien" id="deja">J'ai déjà un compte</button></div>`:''}
   <p class="faute" id="faute" role="alert"></p><div class="options" id="options"></div><div class="bas"><button class="btn" id="valide">${loc?'Ajouter':'C\'est moi !'}</button></div></form></section>`);
  const dessine=()=>$('#cadre').innerHTML=avatar(p);
  const past=(t,k,l)=>`<div class="bloc"><h2>${t}</h2><div class="pastilles">${l.map((c,n)=>`<button type="button" data-k="${k}" data-v="${n}" aria-pressed="${p[k]==n}" aria-label="${t} ${n+1}" style="background:${c}"></button>`).join('')}</div></div>`;
  const styl=(t,k,l)=>`<div class="bloc"><h2>${t}</h2><div class="styles">${l.map(([v,n])=>`<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${p[k]==v}">${tete({...p,extra:k=='coiffe'?'rien':p.extra,[k]:v})}${n}</button>`).join('')}</div></div>`;
  const options=()=>{$('#options').innerHTML=(loc?inter('junior',junior,'Joueur junior','Questions toujours faciles, parfait pour les enfants'):'')+past('Couleur de peau','peau',PEAUX)+past('Couleur des yeux','yeux',YEUX)+styl('Coiffure','coiffe',COIFFES[p.g])+past('Couleur des cheveux','chev',CHEVEUX)+(p.g=='h'?styl('Barbe','barbe',BARBES):'')+styl('Tenue','habit',HABITS)+past('Couleur de la tenue','tissu',TISSUS)+styl('Accessoire','extra',EXTRAS)};
  dessine();options();
  $('#options').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id=='junior'){junior=bascule(b);return}Son.bruit('clic');const k=b.dataset.k,v=b.dataset.v;p[k]=typeof p[k]=='number'?+v:v;const y=scrollY;dessine();options();scrollTo(0,y)};
  brancheSeg('genre',v=>{p.g=v;p.coiffe=COIFFES[v][0][0];p.barbe='rien';dessine();options()});
  $('#hasard').onclick=()=>{Son.bruit('clic');Object.assign(p,persoHasard(p.g));dessine();options()};
  $('#ret').onclick=()=>loc?suite():accueil();
  if(avecCompte){$('#gard').onclick=e=>{$('#zp').hidden=!bascule(e.currentTarget)};$('#deja').onclick=()=>connexion(suite)}
  $('#fp').onsubmit=e=>{e.preventDefault();Son.demarre();const nom=$('#nom').value.trim(),dit=t=>{$('#faute').textContent=t;$('#faute').scrollIntoView({block:'center',behavior:'smooth'})};if(nom.length<2){dit('Écris un pseudo d\'au moins 2 lettres.');$('#nom').focus();return}
    occupe($('#valide'),async()=>{let r;
      if(loc)r=await Reseau.appel('partie_action',{p_jeton:jeton,p_code:code,p_quoi:'local',p_a:{nom,perso:p,junior}});
      else if(profil)r=await Reseau.appel('profil_maj',{p_jeton:jeton,p_perso:p,p_pseudo:nom});
      else if($('#gard').getAttribute('aria-pressed')=='true')r=await Reseau.appel('compte_creer',{p_pseudo:nom,p_passe:$('#mdp').value,p_perso:p,p_jeton:null});
      else r=await Reseau.appel('invite_creer',{p_pseudo:nom,p_perso:p});
      if(r.erreur){dit(r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur);return}
      Son.bruit('bon');if(!loc)garde(r);else recoit(r,true);(suite||accueil)()})};
}
const avecProfil=f=>()=>{Son.demarre();Son.prechauffe();profil?f():createur(f)};

// ---------- accueil ----------
let maitres=null;
async function accueil(){
  quitteLocal();humeur('');Son.silence(false);Son.musique('salon');const m=maitres?.[0],anc=lire('code',null);
  page(`<section class="accueil"><header class="haut"><button class="puce" id="moi">${profil?`${tete(profil.perso)}<span>${esc(profil.pseudo)}<small>${profil.victoires+profil.victoires_mur} victoire${profil.victoires+profil.victoires_mur>1?'s':''}</small></span>`:'<span>Se connecter</span>'}</button><button class="puce" id="jeux" aria-label="Changer de jeu">${svg('jeux')}Jeux</button>${ico('son','Le son','sons')}</header>
    <div class="logo3d"><img class="logo" src="img/logo.webp" width="900" height="1017" alt="Les 12 coups de Mehdy"></div>
    <div class="actions">${anc?`<button class="btn vert" id="reprendre">Revenir dans la partie ${esc(anc)}</button>`:''}<button class="btn" id="creer">Créer une partie</button><button class="btn sec" id="rejoindre">Rejoindre avec un code</button>${Ligne.bouton()}</div>
    <button class="maitre" id="classement">${m?`<span class="mt">${tete({...m.perso,extra:'couronne'})}</span><span><small>Maître de Mehdy</small>${esc(m.pseudo)}</span><b>${m.victoires+m.victoires_mur}<small>victoire${m.victoires+m.victoires_mur>1?'s':''}</small></b>`:`<span class="mt">${svg('coupe')}</span><span><small>Maître de Mehdy</small>La place est libre</span><b>Voir</b>`}</button>
    <div class="rangee"><button class="lien" id="regles">Les règles</button><button class="lien" id="tele">Afficher sur la télé</button></div></section>`,'acc');
  $('#moi').onclick=()=>{Son.demarre();profil?monProfil():connexion(accueil)};$('#sons').onclick=()=>{Son.demarre();reglageSon()};$('#jeux').onclick=autresJeux;$('#regles').onclick=()=>{Son.demarre();regles()};$('#classement').onclick=()=>{Son.demarre();classement()};
  $('#creer').onclick=avecProfil(choixMode);$('#rejoindre').onclick=()=>{Son.demarre();Son.prechauffe();demandeCode(false)};$('#tele').onclick=()=>{Son.demarre();Son.prechauffe();demandeCode(true)};$('#enligne').onclick=avecProfil(Ligne.page);
  if(anc)$('#reprendre').onclick=()=>{Son.demarre();Son.prechauffe();entre(anc,lire('ecran',false))};
  const r=await Reseau.appel('classement');if(r.joueurs){const avant=JSON.stringify(maitres?.[0]);maitres=r.joueurs;if(profil)profil.rang=maitres.find(x=>x.pseudo==profil.pseudo)?.rang;if($('.accueil .maitre')&&JSON.stringify(maitres[0])!=avant&&voile.hidden)accueil()}
}
addEventListener('pointermove',e=>{const l=$('.logo3d img');if(l){l.style.setProperty('--ry',(e.clientX/innerWidth-.5)*26+'deg');l.style.setProperty('--rx',(.5-e.clientY/innerHeight)*18+'deg')}});
function choixMode(){
  page(`<section class="modes"><div class="tete">${ico('retour','Retour','ret')}<h1>Quel jeu ce soir ?</h1></div>
  <button class="mode" data-m="coups"><span class="illu">${['0','1','2'].map((x,i)=>`<i class="${['v','o','r'][i]}">${tete(persoFixe(i))}</i>`).join('')}</span><h2>Les 12 coups</h2><p>Chacun son tour. Vert, orange, rouge… et qui dit rouge dit duel !</p></button>
  <button class="mode" data-m="mur"><span class="illu grand"><i>${tete(persoFixe(3))}</i><em>${[...Array(12)].map((_,i)=>`<u>${tete(persoFixe(i+4))}</u>`).join('')}</em></span><h2>Seul contre tous</h2><p>La roue désigne un joueur. Il affronte tout le mur, avec 5 jokers. Jusqu'à 100 joueurs.</p></button>
   <button class="mode" data-m="trappe"><span class="illu liasses">${[4,9,6].map(n=>`<span class="tas"><i style="--l:${n}"></i><i style="--l:${n+2}"></i></span>`).join('')}</span><h2>La Trappe</h2><p>1 000 000 € à placer sur les bonnes réponses. Les mauvaises trappes s'ouvrent ! Dès 1 joueur.</p></button></section>`);
  $('#ret').onclick=accueil;$$('.mode').forEach(b=>b.onclick=()=>occupe(b,async()=>{Son.bruit('valide');const r=await Reseau.appel('partie_creer',{p_jeton:jeton,p_mode:b.dataset.m,p_options:{...lire('options',{}),piece:false,ouverte:false,enligne:false}});if(r.erreur=='session'){perdu();return}if(erreur(r))return;demarrePartie(r,false)}));
}
const persoFixe=i=>({g:i%2?'f':'h',peau:[1,2,0,4,1,3,0,5,2][i%9],yeux:i%6,coiffe:COIFFES[i%2?'f':'h'][(i*5)%6][0],chev:i%5,habit:HABITS[(i*3)%4][0],tissu:(i*2)%5,extra:i==2?'bonnet':'rien',barbe:i%4==2?'barbe':'rien'});
function perdu(){jeton=profil=null;ecrire('jeton',null);toast('Reconnecte-toi pour continuer.');accueil()}
function demandeCode(tv,v=''){
  page(`<section class="entree"><div class="tete">${ico('retour','Retour','ret')}<h1>${tv?'Afficher sur la télé':'Rejoindre une partie'}</h1></div><form id="fr"><p>${tv?'Entre le code de la partie : cet écran montrera le plateau et jouera le son, sans joueur.':'Entre le code affiché chez l\'hôte.'}</p><input id="code" class="codeS" maxlength="5" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCDE" aria-label="Code de la partie" value="${esc(v)}"><p class="faute" id="cf" role="alert"></p><button class="btn" id="cv">${tv?'Afficher':'Rejoindre'}</button></form></section>`);
  $('#ret').onclick=accueil;$('#code').oninput=e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'')};if(!v)$('#code').focus();
  $('#fr').onsubmit=e=>{e.preventDefault();const c=$('#code').value;if(c.length!=5){$('#cf').textContent='Le code fait 5 caractères.';return}if(!tv&&!profil){createur(()=>entre(c,false));return}occupe($('#cv'),()=>entre(c,tv,true))};
}
async function entre(c,tv,ici){const r=await Reseau.appel('partie_rejoindre',{p_jeton:jeton,p_code:c,p_ecran:tv});if(r.erreur=='session'){perdu();return}if(r.erreur){if(ici&&$('#cf'))$('#cf').textContent=r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur;else{erreur(r);ecrire('code',null);accueil()}return}demarrePartie(r,tv)}
async function classement(){
  page(`<section class="palmares"><div class="tete">${ico('retour','Retour','ret')}<h1>Les Maîtres de Mehdy</h1></div><div id="pl"><div class="squel"></div><div class="squel"></div><div class="squel"></div></div></section>`);$('#ret').onclick=accueil;
  const r=await Reseau.appel('classement');if(!$('#pl'))return;if(r.erreur){$('#pl').innerHTML='<p>Impossible de charger le classement. Réessaie dans un instant.</p>';return}
  const l=maitres=r.joueurs,n=x=>x.victoires+x.victoires_mur;
  $('#pl').innerHTML=!l.length?`<div class="vide">${tete({...persoFixe(4),extra:'couronne'})}<h2>Personne sur le trône</h2><p>Gagne une partie avec un compte et deviens le premier Maître de Mehdy.</p></div>`:
   `<div class="trone">${[1,0,2].filter(i=>l[i]).map(i=>`<div class="m${i+1}">${tete({...l[i].perso,extra:i?l[i].perso.extra:'couronne'})}<b>${esc(l[i].pseudo)}</b><span>${n(l[i])} victoire${n(l[i])>1?'s':''}</span><i>${i+1}</i></div>`).join('')}</div><ol class="podium">${l.slice(3).map(x=>`<li class="${x.pseudo==profil?.pseudo?'soi':''}"><span>${x.rang}</span>${tete(x.perso)}<span>${esc(x.pseudo)}</span><small>${n(x)} victoire${n(x)>1?'s':''}</small></li>`).join('')}</ol><p class="credits">Une victoire compte quand au moins deux joueurs s'affrontent depuis leurs propres téléphones.</p>`;
}

// ---------- vie de la partie ----------
let verrouEcran=null;const garderAllume=async()=>{try{verrouEcran=await navigator.wakeLock?.request('screen')}catch{}};
addEventListener('visibilitychange',()=>{if(!document.hidden&&code){garderAllume();rafraichit()}});
function demarrePartie(r,tv){app.innerHTML='';code=r.code;ecran=tv;R=null;rendue='';sonForce=null;ecrire('code',code);ecrire('ecran',tv);document.body.classList.toggle('tv',tv);garderAllume();recoit(r);Reseau.ecoute(code,m=>recoit(m),Tchat.recoit);Tchat.debut(code,tv,()=>jeton,()=>moi,()=>R);clearInterval(boucleT);boucleT=setInterval(tic,100);sondage=Date.now()}
function quitteLocal(){if(!code)return;code=null;R=null;moi=null;rendue='';clearInterval(boucleT);Reseau.coupe();Tchat.fin();yeux();Son.tais();document.body.classList.remove('tv');document.body.dataset.h='';window.Scene?.roule(0);try{verrouEcran?.release()}catch{}}
async function rafraichit(){sondage=Date.now();const c=code;if(!c)return;const r=await Reseau.appel('partie_lire',{p_code:c,p_jeton:jeton});if(code!=c)return;if(r.erreur=='fini'){ecrire('code',null);toast('Cette partie est terminée.');accueil();return}if(!r.erreur)recoit(r);horsLigne(r.erreur=='reseau')}
function horsLigne(b){document.body.classList.toggle('hors',b)}
function regleSon(){Son.silence(!(sonForce??(ecran||!R?.e.opt.piece||moi?.hote)))}
const mien=s=>!ecran&&!!moi?.sieges.includes(s),J=s=>R.e.j.find(j=>j.id==s),enVie=()=>R.e.j.filter(j=>j.vivant);
const nomDe=j=>esc(j?.nom);
function recoit(r,force){
  if(!r||r.code!=code)return;if(R&&r.v<R.v&&!force)return;const vieux=R;
  if(r.moi)moi=r.moi;else if(moi?.prive&&/^mur_/.test(r.phase)&&mien(r.e.mur?.solo))setTimeout(rafraichit,30); // les jokers sont privés : on va les chercher
  if(!r.moi&&moi&&vieux?.e.q?.id!=r.e.q?.id)moi.prive=null;
  R=r;if(vieux&&vieux.e.hote!=r.e.hote&&!r.moi)rafraichit();regleSon();
  const e=r.e,cle=[r.phase,e.q?.id,e.nb,e.actif,e.adieu,e.duel?.contre,e.mur?.seconde,r.phase=='salon'?JSON.stringify([e.j.length]):''].join('|');
  if($('.createur')&&r.phase=='salon')return;
  if(r.phase=='salon')salon(vieux?.phase!='salon'||!$('.salon'));
  else if(cle!=rendue){const f=PHASES[r.phase];if($('.createur'))app.innerHTML='';voile.dataset.bloque='';f&&f(Reseau.heure()-r.debut<2200)}
  else if(/^mur_/.test(r.phase))majMur();
  else if(r.phase=='trappe_question')Trap.maj();
  rendue=cle;pause(e.pause);yeux();if(/question|adversaire|theme/.test(r.phase)&&(r.phase=='mur_question'?!!moi?.sieges.length:r.phase=='trappe_question'?enVie().some(j=>mien(j.id)):mien(e.actif)))Tchat.replie(cle);
}
function tic(){
  if(!R)return;const h=Reseau.heure(),rest=R.fin?R.fin-h:null;
  if(rest!=null&&rest<-(moi?.hote||ecran?120:500+(code.charCodeAt(1)*37+(moi?.sieges[0]?.slice(1)||9)*61)%700)&&Date.now()-avance>900){avance=Date.now();const v=R.v;Reseau.appel('partie_avancer',{p_code:code,p_jeton:jeton}).then(r=>{if(r.erreur=='fini')rafraichit();else if(!r.erreur){horsLigne(false);recoit(r)}else horsLigne(true)})}
  if(Date.now()-sondage>(Reseau.direct?10000:R.phase=='salon'?2000:1300))rafraichit();
  chrono(rest);Trap.tic(rest);Tchat.tic();
}
function act(quoi,a={}){return Reseau.appel('partie_action',{p_jeton:jeton,p_code:code,p_quoi:quoi,p_a:a}).then(r=>{if(r.erreur){erreur(r);rafraichit()}else recoit(r,true);return r})}
function pause(b){const d=$('#pause');if(!b){d.hidden=true;return}if(!d.hidden)return;Son.tais();d.hidden=false;d.innerHTML=`<div><h2>Pause</h2><p>${moi?.hote?'La partie attend ton signal.':'L\'hôte a mis la partie en pause.'}</p>${moi?.hote?'<button class="btn" id="repr">Reprendre</button>':''}</div>`;if(moi?.hote)$('#repr').onclick=()=>act('reprise')}
function menu(){fenetre(`<h2>Partie ${esc(code)}</h2>${moi?.hote&&R.phase!='fin'?'<button class="btn" id="mp">Mettre en pause</button>':''}<button class="btn sec" id="ms">Le son</button><button class="btn sec" id="mr">Les règles</button><button class="btn sec" id="mj">${svg('jeux')}Changer de jeu</button><button class="btn rouge" id="mq">Quitter la partie</button><button class="lien" id="ok">Fermer</button>`);$('#ok').onclick=ferme;$('#ms').onclick=reglageSon;$('#mr').onclick=regles;if($('#mp'))$('#mp').onclick=()=>{ferme();act('pause')};
  $('#mj').onclick=autresJeux;
  $('#mq').onclick=async()=>{ferme();const c=code;if(!ecran)Reseau.appel('partie_action',{p_jeton:jeton,p_code:c,p_quoi:'quitter',p_a:{}});ecrire('code',null);accueil()}}

// retour à l'écran où on choisit entre les 12 coups et ROLLZERK ; si une partie est en cours, on la quitte proprement
async function autresJeux(){const c=code;ferme();if(c){ecrire('code',null);if(!ecran)await Promise.race([Reseau.appel('partie_action',{p_jeton:jeton,p_code:c,p_quoi:'quitter',p_a:{}}),attend(1500)])}location.href='jeux.html'}
// l'œil en bas à droite : combien de joueurs éliminés regardent encore
function yeux(){
  let z=$('#yeux');const l=R&&R.e.mode=='coups'&&!/^(salon|generique|versus|finale_intro|fin)$/.test(R.phase)?R.e.j.filter(j=>!j.vivant&&!j.parti&&!(moi?.absents||[]).includes(j.id)):[];
  if(!l.length){z&&z.remove();return}
  if(!z){z=document.createElement('button');z.id='yeux';z.type='button';z.innerHTML=svg('oeil')+'<b></b>';document.body.append(z);z.onclick=()=>toast(z.dataset.t)}
  const n=l.map(j=>j.nom),t=(n.length>5?n.slice(0,5).join(', ')+` et ${n.length-5} de plus`:n.length>1?n.slice(0,-1).join(', ')+' et '+n[n.length-1]:n[0])+(n.length>1?' regardent':' regarde')+' la partie';
  z.dataset.t=t;z.setAttribute('aria-label',t);const b=z.querySelector('b');if(b.textContent!=n.length){b.textContent=n.length;z.classList.remove('hop');void z.offsetWidth;z.classList.add('hop')}
}

// ---------- salon ----------
// La Trappe à deux : même calcul que le serveur (trappe_equipes). Les duos choisis d'abord, puis les autres dans l'ordre d'arrivée.
function duos(l){const g=[],f=new Set();l.forEach(j=>{const a=l.find(x=>x.id==j.avec);if(a&&a.avec==j.id&&!f.has(j.id)&&!f.has(a.id)){f.add(j.id);f.add(a.id);g.push([j,a])}});let s=null;l.forEach(j=>{if(f.has(j.id))return;if(s){s.push(j);s=null}else g.push(s=[j])});return g}
const vueDuos=(e,h)=>e.mode!='trappe'||e.opt.equipe!='duo'?'':`<div class="duos">${duos(e.j).map(d=>{const moiD=d.find(j=>mien(j.id)),ok=!ecran&&e.j.length>2&&(h||moiD);return`<button type="button" ${ok?`data-s="${esc((moiD||d[0]).id)}"`:'disabled'}>${d.map(j=>tete(j.p)).join('')}<b>${d.map(nomDe).join(' et ')}${d.length<2?' en solo':''}</b></button>`}).join('')}</div>${!ecran&&e.j.length>2?'<p class="attente">Touche ton équipe pour choisir avec qui tu joues</p>':''}`;
function brancheDuos(){$$('.duos [data-s]').forEach(b=>b.onclick=()=>{const s=b.dataset.s,j=J(s);fenetre(`<h2>Avec qui joue ${mien(s)&&!j.local?'tu':nomDe(j)} ?</h2><div class="cibles">${R.e.j.filter(x=>x.id!=s).map(x=>`<button data-id="${esc(x.id)}">${tete(x.p)}<b>${nomDe(x)}</b></button>`).join('')}</div><button class="lien" id="ok">Annuler</button>`);if(mien(s)&&!j.local)voile.querySelector('h2').textContent='Avec qui joues-tu ?';$('#ok').onclick=ferme;voile.querySelectorAll('.cibles button').forEach(x=>x.onclick=()=>{ferme();Son.bruit('valide');act('duo',{siege:s,avec:x.dataset.id})})})}
function qr(t){const q=qrcode(0,'M');q.addData(t);q.make();const n=q.getModuleCount();let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x} ${y}h1v1h-1z`;return`<svg class="qr" viewBox="-2 -2 ${n+4} ${n+4}" role="img" aria-label="QR code pour rejoindre"><rect x="-2" y="-2" width="${n+4}" height="${n+4}" rx="2" fill="#fff"/><path d="${d}" fill="#0a1236"/></svg>`}
const lienPartie=()=>location.origin+location.pathname+'?c='+code;
function salon(neuf){
  const e=R.e,h=moi?.hote&&!ecran,chef=J(e.hote);
  if(!ecran&&moi&&!moi.sieges.length&&jeton&&neuf){Reseau.appel('partie_rejoindre',{p_jeton:jeton,p_code:code}).then(r=>{if(!erreur(r))recoit(r,true)})}
  if(neuf){humeur('');window.Scene?.roule(0);Son.tais();Son.musique('salon');
    page(`<section class="salon"><div class="tete">${ico('retour','Quitter','ret')}<h1>Le salon</h1>${Tchat.bouton(ecran)}${ico('son','Régler le son','sons')}</div>
     <div class="billet"><div><small>Code de la partie</small><button class="code" id="copie" aria-label="Copier le code ${esc(code)}">${[...code].map(c=>`<b>${esc(c)}</b>`).join('')}</button>${ecran?'<p>Scanne ou entre le code sur ton téléphone</p>':`<button class="btn petit" id="inviter">${svg('partage')}Inviter</button>`}</div>${qr(lienPartie())}</div>
     <div class="titre2"><h2 id="nbj"></h2>${ecran?'':'<button class="lien" id="local">+ Quelqu\'un sans téléphone</button>'}</div><div class="loge" id="liste"></div><div id="regl"></div><div class="bas" id="basS"></div></section>`);
    $('#ret').onclick=menu;$('#sons').onclick=reglageSon;const copie=async()=>{try{await navigator.clipboard.writeText(lienPartie());toast('Lien copié !')}catch{toast('Code : '+code)}};$('#copie').onclick=copie;
    if(!ecran){$('#inviter').onclick=async()=>{const d={title:'Les 12 coups de Mehdy',text:`Rejoins ma partie, code ${code}`,url:lienPartie()};if(navigator.share)try{await navigator.share(d)}catch{}else copie()};$('#local').onclick=()=>createur(()=>salon(true),{local:true})}
    if(ecran||h)setTimeout(()=>{if(code&&R?.phase=='salon')Son.dis([Son.ligne('lobby',0)].filter(Boolean))},500);
  }
  const l=$('#liste');if(!l)return;$('#nbj').textContent=e.j.length+(e.j.length>1?' joueurs':' joueur');
  const sig=JSON.stringify([e.j.map(j=>[j.id,j.nom]),e.hote,h,moi?.sieges]);if(l.dataset.s!=sig){const deja=new Set([...l.children].map(x=>x.dataset.id));if(l.dataset.s&&e.j.some(j=>!deja.has(j.id)))Son.bruit('souffle',.7);l.dataset.s=sig;
    l.innerHTML=e.j.map(j=>`<div class="fiche ${deja.has(j.id)?'':'neuf'}" data-id="${esc(j.id)}">${tete(j.p)}<b>${nomDe(j)}</b><small>${j.id==e.hote?'Hôte':j.junior?'Junior':j.local?'Même téléphone':'&nbsp;'}</small>${!ecran&&(h&&j.id!=e.hote||mien(j.id)&&j.local)?`<button class="sortir" data-x="${esc(j.id)}" aria-label="Retirer ${nomDe(j)}">×</button>`:''}</div>`).join('');l.querySelectorAll('.sortir').forEach(b=>b.onclick=()=>act('retirer',{siege:b.dataset.x}))}
  const o=e.opt,so=JSON.stringify([o,e.mode,h,e.j.length>1,e.mode=='trappe'&&o.equipe=='duo'?e.j.map(j=>[j.id,j.nom,j.avec]):0,moi?.sieges]);if($('#regl').dataset.s==so)return;$('#regl').dataset.s=so;
  const mini=e.mode=='trappe'?1:2,maj=x=>{const n={...o,mode:e.mode,...x};const{mode,...reste}=n;ecrire('options',reste);act('options',n)};
  if(h){$('#regl').innerHTML=`<div class="reglages"><div class="choix"><span>Jeu</span>${seg('mode',e.mode,[['coups','12 coups'],['mur','Seul contre tous'],['trappe','La Trappe']])}</div>${e.mode=='trappe'&&o.equipe?`<div class="choix"><span>Équipes</span>${seg('equipe',o.equipe,[['solo','Chacun pour soi'],['duo','À deux'],['tous','Tous ensemble']])}</div>${vueDuos(e,h)}`:''}<div class="choix"><span>Temps</span>${seg('temps',o.temps,[10,20,30].map(t=>[t,t+(e.mode=='trappe'?15:0)+' s']))}</div>${e.mode=='coups'?`<div class="choix"><span>Rythme</span>${seg('rythme',o.rythme,[['classique','Classique'],['rapide','Rapide']])}</div>`:''}<div class="choix"><span>Le son sort de</span>${seg('piece',o.piece?'hote':'tous',[['tous','Tous les téléphones'],['hote','Juste le mien']])}</div><div class="choix"><span>Qui peut venir</span>${seg('ouverte',!!o.ouverte,[['false','Avec le code'],['true','Tout le monde']])}</div><button class="btn sec petit" id="inviteLigne">Inviter un joueur en ligne</button></div>`;$('#inviteLigne').onclick=Ligne.fenetre;brancheSeg('ouverte',v=>maj({ouverte:v=='true'}));
    brancheSeg('equipe',v=>maj({equipe:v}));brancheDuos();brancheSeg('mode',v=>maj({mode:v}));brancheSeg('temps',v=>maj({temps:+v}));brancheSeg('rythme',v=>maj({rythme:v}));brancheSeg('piece',v=>maj({piece:v=='hote'}));
    $('#basS').innerHTML=`<button class="btn" id="go" ${e.j.length<mini?'disabled':''}>${e.j.length<mini?'Il faut au moins 2 joueurs':'Lancer l\'émission'}</button>`;$('#go').onclick=()=>occupe($('#go'),()=>{Son.demarre();return act('lancer')})}
  else{$('#regl').innerHTML=`<p class="attente">${e.mode=='mur'?'Seul contre tous':e.mode=='trappe'?'La Trappe':'Les 12 coups'}, ${o.temps+(e.mode=='trappe'?15:0)} secondes par question${e.mode=='coups'&&o.rythme=='rapide'?', mode rapide':''}${e.mode=='trappe'&&o.equipe=='tous'?', tous ensemble':''}</p>${vueDuos(e,h)}${o.piece&&!ecran?`<p class="attente"><button class="lien" id="sonici">Activer le son sur mon téléphone</button></p>`:''}`;$('#basS').innerHTML=ecran?'':`<p class="patiente"><i></i>${chef?nomDe(chef):'L\'hôte'} va lancer la partie</p>`;brancheDuos();if($('#sonici'))$('#sonici').onclick=reglageSon}
}

// ---------- morceaux du plateau ----------
const ETATS=['','orange','rouge'];
const pupitre=(j,actif,h)=>`<div class="pup ${j.vivant?ETATS[j.etat]:'out'} ${actif?'actif':''} ${mien(j.id)?'soi':''}">${tete(j.p,h||(!j.vivant||j.etat==2?'triste':j.etat==1?'stress':'joie'))}<b>${nomDe(j)}</b></div>`;
const pupitres=()=>`<div class="pupitres">${[...R.e.j].sort((x,y)=>y.vivant-x.vivant).map(j=>pupitre(j,j.id==R.e.actif)).join('')}</div>`;
const niveau=()=>{const e=R.e;if(e.q)return e.q.niv;const n=e.j.length,v=enVie().length;return Math.max(1,Math.min(5,Math.round(1+(n-v)/Math.max(1,n-2)*1.5+.5*(e.nb||0)/n)))};
const barre=t=>`<div class="barre">${ico('menu','Menu','menu')}${Tchat.bouton(ecran)}<div class="niv" aria-label="Niveau ${niveau()} sur 5"><span>${['Facile','Moyen','Corsé','Difficile','Expert'][niveau()-1]}</span>${[1,2,3,4,5].map(i=>`<i class="${i<=niveau()?'on':''}"></i>`).join('')}</div><span>${t||enVie().length+' en jeu'}</span></div>`;
function plateau(corps,o={}){humeur(o.h??'');page(`<section class="plateau ${o.c||''}">${barre(o.t)}${o.haut||''}${hote(o.bulle)}<div class="jeuzone">${corps}</div>${o.sansPup?'':pupitres()}</section>`);$('#menu').onclick=menu;const a=$('.pupitres .actif');if(a)a.parentNode.scrollLeft=a.offsetLeft-a.parentNode.clientWidth/2+a.offsetWidth/2}
const vedette=(j,h)=>`<div class="vedette">${pupitre(j,false,h)}</div>`;
// écran de combat plein écran : les deux joueurs foncent l'un sur l'autre, choc, VS, puis le titre
const eclats=[...Array(16)].map((_,i)=>`<i style="--a:${i*22.5+(i%3)*7}deg;--l:${30+(i*17)%28}vmin;--t:${8+(i*5)%12}px"></i>`).join('');
function combat(a,b,titre){const cote=(j,c)=>`<div class="camp ${c}"><div class="traits"></div><div class="lutteur">${tete(j.p,'joie')}</div><b><span>${nomDe(j)}</span></b></div>`;
  humeur('rouge');page(`<section class="combat">${cote(a,'un')}${cote(b,'deux')}<svg class="eclair" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="p" d="M-4 59 22 53 18 57 44 50 40 54 62 46 58 50 82 43 78 47 104 41"/><path class="l" d="M59-4 53 22 57 18 50 44 54 40 46 62 50 58 43 82 47 78 41 104"/></svg><div class="choc">${eclats}</div><strong class="vs">VS</strong><p class="titre">${titre}</p><div class="flash"></div></section>`);
  Son.bruit('souffle');const s=$('.combat');setTimeout(()=>{if(!s.isConnected)return;Son.bruit('gong');Son.bruit('rouge',.7);vibre([140,50,220]);window.Scene?.impact(2)},620)}
const reponses=(q,dis)=>`<div class="reps">${q.reps.map((x,n)=>`<button class="rep" data-c="${n}" ${dis?'disabled':''}><i>${'ABCD'[n]}</i><span>${esc(x)}</span></button>`).join('')}</div>`;
let jauge=null,tics=99;
function chrono(rest){
  const m=$('.montre');if(!m||!jauge||rest==null)return;
  const s=Math.ceil(rest/1000);
  if(jauge.finale){const c=R.e.chronos[R.e.actif],r=Math.max(0,Math.min(c,rest)),x=$('#ch-'+R.e.actif);if(x){x.textContent=Math.ceil(r/1000);x.closest('.chrono').classList.toggle('bas10',r<=10000)}if(r<c&&s!=tics){tics=s;if(s<=10&&s>0)Son.bruit('tic')}return}
  const a=Math.ceil(Math.max(0,Math.min(jauge.total,rest))/jauge.total*12);m.querySelectorAll('.coup').forEach((c,k)=>c.classList.toggle('off',k>=a));
  if(s!=tics){tics=s;const u=s<=5&&s>0;m.classList.toggle('urgent',u);if(u){Son.bruit('tic');if(jauge.moi)vibre(20)}}
}
const passer=()=>{if(moi?.hote&&!ecran){const b=document.createElement('button');b.className='btn sec petit passer';b.textContent='Passer';b.onclick=()=>{b.remove();act('passer')};$('#app section')?.append(b)}};

// ---------- chaque étape : ce qu'on voit, ce que dit Mehdy ("neuf" = on arrive au début de l'étape) ----------
const PHASES={
  generique(){
    humeur('');Son.tais();const g=R.e.gene;Son.musique(g?'g'+g:'generique');jauge=null;window.Scene?.roule(3);
    page(`<section class="gene"><div class="rayons"></div><div id="scg"></div>${ico('menu','Menu','menu')}</section>`);$('#menu').onclick=menu;passer();const sc=$('#scg'),total=R.fin-R.debut,l=[...R.e.j],moiR=R.debut;
    (async()=>{const vit=()=>sc.isConnected&&R?.phase=='generique'&&R.debut==moiR;sc.innerHTML='<img class="logo" src="img/logo.webp" alt="">';await attend(3200);
      const place=total-3200-3600,montres=l.slice(0,Math.max(3,Math.floor(place/420))),d=Math.min(1700,place/montres.length);for(const j of montres){if(!vit())return;sc.innerHTML=`<div class="invite" style="--d:${d}ms">${avatar(j.p)}<p>${nomDe(j)}</p></div>`;await attend(d)}
      if(vit())sc.innerHTML='<img class="logo fin" src="img/logo.webp" alt="Les 12 coups de Mehdy">'})()},
  accueil(neuf){jauge=null;window.Scene?.roule(0);Son.musique('playlist');const r=R.e.opt.rythme=='rapide';plateau(`<div class="scene"><h2>${r?'Mode rapide :<br>une erreur, c\'est le rouge !':'Une erreur : orange.<br>Deux erreurs : rouge.'}</h2></div>`);passer();const d=new Date();if(neuf)parle(d.getMonth()==11&&d.getDate()>=23&&d.getDate()<=26?'noel':'intro',...(r?[]:['regle']))},
  tour(neuf){jauge=null;const j=J(R.e.actif);Son.musique('playlist');plateau(`<div class="scene">${vedette(j)}${mien(j.id)?`<h2>${j.local?nomDe(j)+', à toi !':'À toi de jouer !'}</h2>`:''}</div>`,{h:j.etat==1?'orange':''});Son.bruit('souffle',.6);if(mien(j.id))vibre([60,40,60]);if(neuf){const b=$('#bulle');if(b)b.textContent=j.nom+(j.etat==1?', attention, plus droit à l\'erreur !':', à toi !');Son.dis([Son.prenom(j.nom)||Son.ligne('tour',0)].filter(Boolean))};window.Scene?.impact()},
  question(neuf){
    const e=R.e,j=J(e.actif),m=mien(j.id),fi=e.finale,du=!!e.duel;Son.prepare(e.q.id);jauge={finale:fi,total:Math.max(5000,R.fin-R.debut-500-e.q.duree),moi:m};tics=99;if(fi)Son.musique('finale');else if(!du)Son.musique('playlist');
    const fin=enVie(),haut=fi?`<div class="chronos">${fin.map(x=>`<div class="chrono ${x.id==j.id?'actif':''}"><div>${tete(x.p,x.id==j.id?'stress':'joie')}</div><div><span>${nomDe(x)}</span><strong id="ch-${esc(x.id)}">${Math.ceil(e.chronos[x.id]/1000)}</strong></div></div>`).join('')}</div>`:'';
    plateau(`<div class="question"><small>${esc(du?THEMES[e.duel.theme]?.n:e.q.cat)}</small><h2>${esc(e.q.q)}</h2></div>${reponses(e.q,!m)}${m?'':`<p class="guet">${nomDe(j)} réfléchit…</p>`}`,{h:fi?'or':du?'rouge':j.etat==1?'orange':'',haut,t:fi?'Le dernier coup':du?'Duel':'',sansPup:fi,bulle:m?(du?'Duel ! Une seule réponse.':(j.local?j.nom+', à toi !':'Je t\'écoute !')):`${j.nom}, je t'écoute !`});
    if(m)$$('.rep').forEach(b=>b.onclick=()=>{$$('.rep').forEach(x=>x.disabled=true);b.classList.add('choisi');Son.tais();Son.bruit('valide');vibre(30);act('repondre',{siege:j.id,c:+b.dataset.c})});
    if(neuf)Son.dis([Son.question(e.q.id)].filter(Boolean))},
  suspense(){const e=R.e;if(!$('.reps')||rendue.split('|')[1]!=e.q.id)PHASES.question(false);jauge=null;$('.montre')?.classList.remove('urgent');Son.tais();$$('.rep').forEach(b=>{b.disabled=true;b.classList.toggle('choisi',b.dataset.c==e.choix)});const g=$('.guet');if(g)g.textContent=J(e.actif).nom+' a répondu !';if(!mien(e.actif))Son.bruit('valide');if(e.duel){Son.bruit('roulement');$('.jeuzone').classList.add('tension')}},
  verdict(neuf){
    const e=R.e,j=J(e.actif);if(!$('.reps')||rendue.split('|')[1]!=e.q.id)PHASES.question(false);jauge=null;Son.tais();$('.jeuzone').classList.remove('tension');$('.montre')?.classList.remove('urgent');$('.guet')?.remove();
    $$('.rep').forEach(b=>{const c=+b.dataset.c;b.disabled=true;b.classList.remove('choisi');b.classList.add(c==e.bonne?'juste':c==e.choix?'rate':'efface')});Son.bruit(e.ok?'bon':'faux');humeur(e.ok?'vert':'rouge');if(mien(j.id))vibre(e.ok?[40,30,40]:200);window.Scene?.impact();
    if(e.finale){$('#bulle').textContent=e.ok?'Oui !':e.choix==null?'Temps écoulé !':`Non, moins 5 secondes ! C'était : ${e.q.reps[e.bonne]}`;const x=$('#ch-'+j.id);if(x)x.textContent=Math.ceil(e.chronos[j.id]/1000);return}
    if(!neuf)return;const rep={rep:e.q.id,mot:e.q.reps[e.bonne]};if(e.ok){if(e.duel)Son.bruit('bravo');parle(e.duel?'duelbon':'bon')}else parle(e.choix==null?'temps':e.duel?'duelfaux':'faux',rep)},
  orange(neuf){const j=J(R.e.actif);plateau(`<div class="scene">${vedette(j)}<h2>À l'orange !</h2></div>`,{h:'orange'});Son.bruit('orange');if(neuf)parle('orange')},
  rouge(neuf){const j=J(R.e.actif);Son.musique('duel');Son.bruit('rouge');plateau(`<div class="scene">${vedette(j)}<p class="duelmot">DUEL !</p></div>`,{h:'rouge',sansPup:1,bulle:'Oh oh…'});vibre([200,80,200]);window.Scene?.impact(2);if(neuf)setTimeout(()=>R?.phase=='rouge'&&parle('rouge'),600)},
  adversaire(neuf){const e=R.e,j=J(e.actif),m=mien(j.id),l=enVie().filter(x=>x.id!=j.id);jauge={total:25000,moi:m};tics=99;Son.musique('duel');
    plateau(`<div class="scene"><h2>${m?(j.local?nomDe(j)+', q':'Q')+'ui affrontes-tu ?':nomDe(j)+' choisit son adversaire'}</h2><div class="cibles">${l.map(a=>`<button data-id="${esc(a.id)}" ${m?'':'disabled'}>${pupitre(a,false)}</button>`).join('')}</div></div>`,{h:'rouge',sansPup:1});
    $$('.cibles button').forEach(b=>b.onclick=()=>{$$('.cibles button').forEach(x=>x.disabled=true);b.classList.add('pris');Son.bruit('valide');act('adversaire',{siege:j.id,cible:b.dataset.id})});if(neuf)parle('adversaire')},
  versus(neuf){jauge=null;const d=R.e.duel,a=J(d.de),b=J(d.contre);Son.musique('duel');combat(a,b,'DUEL !');if(neuf)setTimeout(()=>R?.phase=='versus'&&parle({nom:a.nom,fin:''},'contre',{nom:b.nom}),900)},
  theme(neuf){const e=R.e,j=J(e.actif),m=mien(j.id);jauge={total:30000,moi:m};tics=99;let k=0;const pages=Math.ceil(THEMES.length/12),ordre=THEMES.map((_,i)=>i).sort((a,b)=>((a*7919+code.charCodeAt(0)*31)%997)-((b*7919+code.charCodeAt(0)*31)%997)),pris=t=>e.pris[t]!=null;while(k<pages-1&&ordre.slice(k*12,k*12+12).filter(t=>!pris(t)).length<4)k++;
    const h=()=>`<div class="scene debutsc"><h2 class="moyen">${m?(j.local?nomDe(j)+', c':'C')+'hoisis ton thème':nomDe(j)+' choisit son thème'}</h2><div class="themes">${ordre.slice(k*12,k*12+12).map(t=>`<button class="theme" data-t="${t}" ${pris(t)||!m?'disabled':''} ${pris(t)?'data-pris':''}><span>${esc(THEMES[t].n)}</span><small>${pris(t)?'Pris par '+esc(e.pris[t]):esc(THEMES[t].s)}</small></button>`).join('')}</div>${m?'<button class="btn sec petit" id="autres">Voir d\'autres thèmes</button>':''}</div>`;
    plateau(h(),{h:'rouge',sansPup:1});const br=()=>{$$('.theme:not(:disabled)').forEach(b=>b.onclick=()=>{$$('.theme').forEach(x=>x.disabled=true);b.classList.add('pris');Son.bruit('valide');act('theme',{siege:j.id,t:+b.dataset.t})});if($('#autres'))$('#autres').onclick=()=>{Son.bruit('clic');k=(k+1)%pages;$('.jeuzone').innerHTML=h();br()}};br();if(neuf)parle({nom:j.nom},'theme')},
  duel_intro(neuf){jauge=null;const e=R.e,j=J(e.actif),t=THEMES[e.duel.theme]||{n:'',s:''};plateau(`<div class="scene"><h2>${esc(t.n)}</h2><p>${esc(t.s)}</p>${vedette(j,'stress')}</div>`,{h:'rouge',sansPup:1});Son.bruit('souffle');if(neuf)parle({nom:j.nom},'duelq')},
  sortie(neuf){jauge=null;const j=J(R.e.adieu);plateau(`<div class="scene chute">${vedette(j,'triste')}<h2>${nomDe(j)} quitte le plateau</h2></div>`,{h:'rouge'});Son.bruit('gong');setTimeout(()=>Son.bruit('bravo',.7),2600);if(neuf)parle({nom:j.nom},'adieu')},
  niveau(neuf){jauge=null;Son.musique('playlist');plateau(`<div class="scene"><h2>Tout le monde repasse au vert</h2><p>Encore ${enVie().length} joueurs sur le plateau</p></div>`,{h:'vert'});if(neuf)parle('niveau')},
  finale_intro(neuf){jauge=null;Son.musique('finale');const d=enVie();combat(d[0],d[1],'LE DERNIER COUP');passer();if(neuf)setTimeout(()=>R?.phase=='finale_intro'&&parle('finale','finaleregle'),1100)},
  zero(neuf){jauge=null;const j=J(R.e.sorties[0]);plateau(`<div class="scene">${vedette(j,'triste')}<h2>Zéro !</h2></div>`,{h:'rouge',sansPup:1});Son.bruit('gong');if(neuf)parle('zero')},
  // seul contre tous
  roue(neuf){jauge=null;Son.musique('roue');window.Scene?.roule(4);plateau(`<div class="scene"><div class="roue"><i></i><canvas id="roue" width="900" height="900"></canvas></div><h2 id="tire">&nbsp;</h2></div>`,{h:'or',sansPup:1,t:'Seul contre tous'});if(neuf)parle('roue');tourneRoue()},
  mur_intro(neuf){jauge=null;window.Scene?.roule(0);Son.musique('mur');const e=R.e,s=J(e.mur.solo);plateau(`<div class="scene">${vedette(s,mien(s.id)?'stress':'joie')}<h2>${mien(s.id)&&!s.local?'Toi, seul contre '+(e.j.length-1)+' !':nomDe(s)+', seul contre '+(e.j.length-1)+' !'}</h2></div>`,{h:'or',sansPup:1,t:'Seul contre tous'});passer();if(neuf)parle({nom:s.nom},'murintro')},
  mur_question(neuf){
    const e=R.e;Son.musique('mur');Son.prepare(e.q.id);jauge={total:e.opt.temps*1000,moi:!ecran};tics=99;
    plateau(`<div class="question"><small>${esc(e.q.cat)}</small><h2>${esc(e.q.q)}</h2></div><p class="qui" id="qui"></p>${reponses(e.q)}<div id="jok"></div>`,{h:e.mur.seconde?'orange':'',haut:murHaut(),sansPup:1,t:`Question ${e.mur.n}`,c:'cmur',bulle:e.mur.seconde?'Deuxième chance !':'Tout le monde répond !'});
    $$('.rep').forEach(b=>b.onclick=()=>{const s=murSiege();if(!s)return;b.classList.add('choisi');$$('.rep').forEach(x=>x.disabled=true);Son.bruit('valide');vibre(30);const pr=moi.prive||(moi.prive={reponses:{}});pr.reponses={...pr.reponses,[s]:+b.dataset.c};act('repondre',{siege:s,c:+b.dataset.c,q:String(e.q.id)}).then(()=>{if(R?.phase=='mur_question')setTimeout(majMur,350)})});
    majMur();if(!moi?.prive||!moi.prive.reponses||moi.prive.masque==null&&mien(e.mur.solo))rafraichit();if(neuf)e.mur.seconde?parle('seconde'):Son.dis([Son.ligne('murq',Math.floor(Math.random()*TXT.murq.length)),Son.question(e.q.id)].filter(Boolean))},
  mur_suspense(neuf){if(!$('.cmur')||rendue.split('|')[1]!=R.e.q.id)PHASES.mur_question(false);jauge=null;$('.montre')?.classList.remove('urgent');$$('.rep').forEach(b=>b.disabled=true);$('#jok').innerHTML='';$('#qui').textContent='';majMur();Son.tais();if(neuf)parle('suspense');Son.bruit('roulement');$('.jeuzone').classList.add('tension')},
  mur_verdict(neuf){
    const e=R.e,s=J(e.mur.solo),vus=e.mur.tombes;if(!$('.cmur')||rendue.split('|')[1]!=e.q.id)PHASES.mur_question(false);jauge=null;Son.tais();$('.jeuzone').classList.remove('tension');
    const tot=Math.max(1,e.mur.repartition.reduce((a,b)=>a+b,0)),mes=moi?.sieges||[];$('#jok').innerHTML='';$('#qui').textContent='';
    $$('.rep').forEach(b=>{const c=+b.dataset.c;b.disabled=true;b.classList.remove('choisi','masque');b.classList.add(c==e.bonne?'juste':c==e.choix?'rate':'efface');b.insertAdjacentHTML('beforeend',`${c==e.choix?`<em>${nomDe(s)}</em>`:''}<strong>${Math.round(e.mur.repartition[c]/tot*100)} %</strong>`)});
    Son.bruit(e.ok?'bon':'faux');humeur(e.ok?'vert':'rouge');window.Scene?.impact(e.ok?1:2);const g=$('.gains');if(g)g.outerHTML=gains();
    vus.forEach((id,k)=>setTimeout(()=>{const t=document.querySelector(`.tuile[data-id="${CSS.escape(id)}"]`);if(t){t.className='tuile tombe';if(k<12)Son.bruit('tic',.8)}const r=$('#reste');if(r)r.textContent=Math.max(0,+r.textContent-1)},1300+k*Math.min(160,2400/vus.length)));
    if(vus.some(x=>mes.includes(x)))setTimeout(()=>{vibre(250);if(!e.ok)return;toast('Tu tombes du mur ! Continue à voter : tu es le public.')},1500);
    if(neuf)e.ok?parle(vus.length?'murbon':'murintact'):parle('murfaux',{rep:e.q.id,mot:e.q.reps[e.bonne]})},
  fin(neuf){
    jauge=null;ecrire('partie',null);const e=R.e,g=J(e.gagnant),h=moi?.hote&&!ecran;window.Scene?.roule(1.5);Son.musique(null);Son.bruit('victoire');Son.bruit('bravo');confettis();vibre([80,40,80,40,240]);humeur('or');
    const mur=e.mode=='mur',cl=mur?[g,...e.j.filter(j=>j!=g).sort((a,b)=>b.vivant-a.vivant||(b.tombe_a||99)-(a.tombe_a||99))]:[g,...e.sorties.map(J).filter(Boolean)];
    const titre=mur?(e.solo_gagne?`${nomDe(g)} bat tout le mur !`:`Le mur a gagné, ${nomDe(g)} en est le héros !`):`${nomDe(g)} remporte les 12 coups !`;
    page(`<section class="plateau final">${`<div class="barre">${ico('menu','Menu','menu')}${Tchat.bouton(ecran)}<div></div><span>${esc(code)}</span></div>`}<div class="scene"><div class="vedette">${pupitre({...g,etat:0,vivant:true,p:{...g.p,extra:'couronne'}},false)}</div><h2>${titre}</h2><p>${e.nouveau_maitre?'Nouveau Maître de Mehdy !':e.compte?'Une victoire de plus au classement':mien(g.id)&&!profil?.compte&&!g.local?'Crée un compte pour que tes victoires comptent':''}</p></div><ol class="podium">${cl.slice(0,20).map((j,i)=>`<li><span>${i+1}</span>${tete({...j.p,extra:i?j.p.extra:'couronne'},i?'stress':'joie')}<span>${nomDe(j)}</span><small>${i==0?(mur&&!e.solo_gagne?'Héros du mur':'Vainqueur'):!mur&&i==1?'Finaliste':mur&&j.id==e.mur.solo?`${e.mur.gains} bonne${e.mur.gains>1?'s':''} réponse${e.mur.gains>1?'s':''}`:mur&&j.tombe_a?`Tombé à la ${j.tombe_a}`:''}</small></li>`).join('')}</ol><div class="bas">${h?'<button class="btn" id="encore">Rejouer</button>':ecran?'':'<p class="patiente"><i></i>L\'hôte peut relancer une partie</p>'}</div></section>`);
    $('#menu').onclick=menu;if(h)$('#encore').onclick=()=>occupe($('#encore'),()=>act('rejouer'));
    if(neuf)setTimeout(()=>{if(R?.phase!='fin')return;e.nouveau_maitre?parle({nom:g.nom},'victoire','maitre'):parle({nom:g.nom},mur?(e.solo_gagne?'murvic':'murheros'):'victoire');Son.musique('salon');confettis()},1500);
    if(jeton)Reseau.appel('profil_lire',{p_jeton:jeton}).then(r=>r.profil&&(profil=r.profil))}
};
// ---------- La Trappe (trappe.js) ----------
const Trap=Trappe({R:()=>R,moi:()=>moi,mien,esc,tete,nomDe,plateau,page,passer,ico,menu,toast,vibre,humeur,act,occupe,confettis,rafraichit,code:()=>code,ecran:()=>ecran,rendue:()=>rendue,profil:()=>profil,jauge:o=>{jauge=o;tics=99},
  relit:()=>jeton?Reseau.appel('profil_lire',{p_jeton:jeton}).then(r=>r.profil&&(profil=r.profil)):Promise.resolve(null)}),finQuiz=PHASES.fin;
Object.assign(PHASES,Trap.phases,{fin:n=>R.e.mode=='trappe'?Trap.fin(n):finQuiz(n)});

// ---------- le mur ----------
const gains=()=>`<div class="gains" aria-label="${R.e.mur.gains} bonnes réponses sur 12">${[...Array(12)].map((_,i)=>`<i class="${i<R.e.mur.gains?'on':''}"></i>`).join('')}</div>`;
function murHaut(){const e=R.e,s=J(e.mur.solo),m=e.j.filter(j=>j.id!=s.id),n=m.length,v=m.filter(j=>j.vivant).length;
  return`<div class="face"><div class="seul">${tete(s.p,'stress')}<b>${nomDe(s)}</b>${gains()}</div><div class="mur" style="--n:${n<=6?3:n<=12?4:n<=24?6:n<=50?9:12}">${m.map(j=>`<div class="tuile ${j.vivant?'':'mort'} ${mien(j.id)?'soi':''}" data-id="${esc(j.id)}" title="${nomDe(j)}">${tete(j.p,j.vivant?'joie':'triste')}${n<=12?`<b>${nomDe(j)}</b>`:''}</div>`).join('')}</div><p class="reste"><strong id="reste">${v}</strong> debout dans le mur</p></div>`}
const murSiege=()=>{const e=R.e,pr=moi?.prive?.reponses||{};return(moi?.sieges||[]).find(s=>!(s in pr)&&!e.repondu.includes(s))};
function majMur(){
  const e=R.e;if(!$('.cmur'))return;e.repondu.forEach(id=>document.querySelector(`.tuile[data-id="${CSS.escape(id)}"]`)?.classList.add('pret'));$('.seul')?.classList.toggle('pret',e.mur.solo_pret);if(R.phase!='mur_question')return;
  const s=ecran?null:murSiege(),j=s&&J(s),solo=s==e.mur.solo,mes=moi?.sieges||[],pr=moi?.prive||{},masque=mes.includes(e.mur.solo)&&solo?pr.masque||[]:[];
  $('#qui').textContent=ecran||!mes.length?`${e.repondu.length} réponse${e.repondu.length>1?'s':''} sur ${e.j.length}`:!s?'Réponse enregistrée. Résultat quand tout le monde a joué !':solo?(mes.length>1?j.nom+' : ':'')+'Tu es seul face au mur':(mes.length>1?'Réponse de '+j.nom:'')+(j.vivant?'':(mes.length>1?', ':'')+'Tu votes avec le public');
  $$('.rep').forEach(b=>{const c=+b.dataset.c,k=s?null:pr.reponses?.[mes[mes.length-1]];b.disabled=!s||masque.includes(c);b.classList.toggle('masque',masque.includes(c));b.classList.toggle('choisi',!s&&k===c);b.querySelector('strong')?.remove();b.querySelector('em')?.remove();
    if(solo&&pr.public){const t=pr.public.reduce((x,y)=>x+y,0);b.insertAdjacentHTML('beforeend',`<strong>${t?Math.round(pr.public[c]/t*100)+' %':'…'}</strong>`)}if(solo&&pr.ami&&pr.ami.c===c)b.insertAdjacentHTML('beforeend',`<em>${nomDe(J(pr.ami.siege))}</em>`)});
  if(solo&&pr.ami&&pr.ami.c==null)$('#qui').textContent=J(pr.ami.siege).nom+' n\'a pas encore répondu, patiente…';
  const z=$('#jok'),l=e.mur.jokers,sig=solo+JSON.stringify(l);if(z.dataset.s==sig)return;z.dataset.s=sig;
  if(e.mur.joker&&z.dataset.j!=e.mur.joker+e.q.id){z.dataset.j=e.mur.joker+e.q.id;Son.tais();parle('j'+e.mur.joker);if(!solo)toast(`${J(e.mur.solo).nom} utilise un joker !`)}
  z.innerHTML=solo?`<div class="jokers">${JOKERS.map(([k,n,d])=>`<button data-k="${k}" ${l[k]&&!(e.mur.seconde&&k=='chance')?'':'disabled'}><i>${d}</i>${n}</button>`).join('')}</div>`:'';
  z.querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=b.dataset.k,lance=cible=>{z.querySelectorAll('button').forEach(x=>x.disabled=true);Son.bruit('gong',.6);vibre(40);act('joker',{siege:e.mur.solo,k,cible})};
    if(k!='ami'){lance();return}fenetre(`<h2>Qui appelles-tu ?</h2><p>Tu verras la réponse de cette personne.</p><div class="cibles">${R.e.j.filter(x=>x.id!=e.mur.solo).slice(0,60).map(x=>`<button data-id="${esc(x.id)}">${tete(x.p)}<b>${nomDe(x)}</b></button>`).join('')}</div><button class="lien" id="ok">Annuler</button>`);$('#ok').onclick=ferme;voile.querySelectorAll('.cibles button').forEach(x=>x.onclick=()=>{ferme();lance(x.dataset.id)})});
}
const JOKERS=[['moitie','Deux de moins','50/50'],['public','Avis du public','%'],['ami','Appel à un ami','Ami'],['changer','Changer','Autre'],['chance','2e chance','x2']];
function tourneRoue(){
  const c=$('#roue');if(!c)return;const x=c.getContext('2d'),l=[...R.e.j].sort((a,b)=>a.id.localeCompare(b.id,'fr',{numeric:true})),n=l.length,k=l.findIndex(j=>j.id==R.e.mur.solo),pas=Math.PI*2/n,co=['#f4b73b','#21388a','#e6eaf3','#2f51c9'],deb=R.debut,D=7600;
  const im=n<=16?l.map(j=>{const i=new Image();i.src=tete(j.p).match(/src="([^"]+)/)[1];return i}):[];
  const bout=-Math.PI/2-(k+.5)*pas+(((code.charCodeAt(2)%7)-3)/3)*pas*.32,tours=Math.PI*2*7;let der=-1;
  const cadre=()=>{if(!c.isConnected)return;const p=Math.min(1,Math.max(0,(Reseau.heure()-deb-1200)/D)),a=bout-tours*(1-p)**3.2;x.clearRect(0,0,900,900);x.save();x.translate(450,450);
    x.beginPath();x.arc(0,0,440,0,7);x.fillStyle='#a8690c';x.fill();x.beginPath();x.arc(0,0,430,0,7);x.fillStyle='#ffe08c';x.fill();x.rotate(a);
    for(let i=0;i<n;i++){const f=(n%2&&i==n-1)?'#101c50':co[i%4];x.beginPath();x.moveTo(0,0);x.arc(0,0,412,i*pas,(i+1)*pas);x.closePath();x.fillStyle=f;x.fill();x.strokeStyle='#0a1236';x.lineWidth=n>40?1:4;x.stroke();x.save();x.rotate((i+.5)*pas);x.fillStyle=f=='#f4b73b'||f=='#e6eaf3'?'#14205a':'#fff';x.font=`800 ${Math.max(11,Math.min(40,pas*300))}px Outfit,sans-serif`;x.textAlign='right';x.textBaseline='middle';const dec=im[i]?.naturalWidth?112:18;x.fillText(l[i].nom,412-dec,0,215);if(im[i]?.naturalWidth){x.translate(362,0);x.rotate(Math.PI/2);x.drawImage(im[i],-38,-44,76,90)}x.restore()}
    x.restore();const g=x.createRadialGradient(430,420,4,450,450,70);g.addColorStop(0,'#fff3c8');g.addColorStop(1,'#c98414');x.beginPath();x.arc(450,450,66,0,7);x.fillStyle=g;x.fill();x.strokeStyle='#0a1236';x.lineWidth=8;x.stroke();x.fillStyle='#14205a';x.font='900 54px Outfit,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText('12',450,454);
    const s=Math.floor(-(a+Math.PI/2)/pas);if(s!=der){if(der!=-1&&p<1)Son.bruit('tic',.5+.5*p);der=s}
    if(p<1)requestAnimationFrame(cadre);else{const t=$('#tire');if(t&&!t.dataset.ok){t.dataset.ok=1;t.textContent=l[k].nom+' !';t.classList.add('tampon');Son.bruit('gong');Son.bruit('bravo');confettis();window.Scene?.impact(2);if(mien(l[k].id))vibre([100,50,100,50,300])}}};
  cadre();
}
function confettis(){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;const c=$('#confettis'),x=c.getContext('2d');c.width=innerWidth;c.height=innerHeight;const n=confettis.n=(confettis.n||0)+1;
  const co=['#f4b73b','#ffe08c','#e6eaf3','#2f51c9','#fff'],l=[...Array(140)].map(()=>({x:Math.random()*c.width,y:-Math.random()*c.height,v:2+Math.random()*3.5,a:Math.random()*6,r:4+Math.random()*6,c:auHasard(co)})),t0=performance.now();
  (function f(t){if(n!=confettis.n)return;x.clearRect(0,0,c.width,c.height);if(t-t0>6500)return;for(const p of l){p.y+=p.v;p.a+=.09;x.save();x.translate(p.x+Math.sin(p.a)*12,p.y);x.rotate(p.a);x.fillStyle=p.c;x.fillRect(-p.r,-p.r/2,p.r*2,p.r*Math.abs(Math.cos(p.a)));x.restore()}requestAnimationFrame(f)})(t0);
}
document.addEventListener('pointerdown',()=>Son.demarre(),{once:true});
// ---------- démarrage ----------
const Ligne=EnLigne({page,ico,tete,esc,fenetre,ferme,toast,erreur,occupe,vibre,accueil:()=>accueil(),entre:c=>entre(c,false),demarre:r=>demarrePartie(r,false),jeton:()=>jeton,code:()=>code});
const charge=(u,n=3)=>Promise.race([fetch(u).then(r=>{if(!r.ok)throw r.status;return r.json()}),attend(20000).then(()=>{throw'lent'})]).catch(e=>{if(n<2)throw e;return charge(u,n-1)});
(async()=>{
  const c=(new URLSearchParams(location.search).get('c')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
  try{const [t,v,p]=await Promise.all([...['themes','voix3'].map(n=>charge('data/'+n+'.json')),jeton?Reseau.appel('profil_lire',{p_jeton:jeton}):null]);THEMES=t;TXT=v.lignes;Son.banque(v);
    if(p?.profil)profil=p.profil;else if(p?.erreur=='session'){jeton=null;ecrire('jeton',null)}
    if(c.length==5){history.replaceState(null,'',location.pathname);demandeCode(false,c)}else accueil()}
  catch(e){console.error(e);$('.chargement').textContent='Le chargement a échoué. Vérifie ta connexion puis recharge la page.'}
})();
})()}
