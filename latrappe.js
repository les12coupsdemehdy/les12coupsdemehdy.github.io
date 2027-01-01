// La Trappe : l'interface du jeu. Le plateau en 3D est dans lib/plateau3d.js (source : src/latrappe/), les règles sont côté serveur (serveur/13_latrappe.sql).
(()=>{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],app=$('#app'),voile=$('#voile');
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const lire=(k,d)=>{try{return JSON.parse(localStorage.getItem('12c-'+k))??d}catch{return d}};
const ecrire=(k,v)=>{try{v==null?localStorage.removeItem('12c-'+k):localStorage.setItem('12c-'+k,JSON.stringify(v))}catch{}};
const IC={menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',retour:'<path d="M15 5l-7 7 7 7"/>',son:'<path d="M4 9v6h4l5 4V5L8 9ZM16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>',muet:'<path d="M4 9v6h4l5 4V5L8 9ZM17 9l5 6M22 9l-5 6"/>',de:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 8.5h.01M15.5 15.5h.01M12 12h.01"/>',oeil:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',oeilnon:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM4 20L20 4"/>',partage:'<path d="M12 15V3M8 7l4-4 4 4M5 12v8h14v-8"/>',coupe:'<path d="M7 4h10v5a5 5 0 0 1-10 0ZM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 14v4M8 20h8"/>',jeux:'<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',tele:'<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8"/>'};
const svg=n=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg>`,ico=(n,l,id)=>`<button type="button" class="rond" id="${id}" aria-label="${l}">${svg(n)}</button>`;
// les personnages en image : bien plus léger quand il y a 100 joueurs
const vignettes=new Map();
const tete=(p,h='joie')=>{const k=h+JSON.stringify(p);if(!vignettes.has(k))vignettes.set(k,'data:image/svg+xml,'+encodeURIComponent(avatar(p,h).replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" ')));return`<img class="av" alt="" src="${vignettes.get(k)}">`};
let jeton=lire('jeton',null),profil=null,code=null,R=null,moi=null,ecran=false,rendue='',sonForce=null,boucleT=0,avance=0,sondage=0;
const page=(h,c='')=>{app.innerHTML=h;app.className=c;scrollTo(0,0)};
const attend=ms=>new Promise(f=>setTimeout(f,ms));
const vibre=v=>{try{navigator.vibrate?.(v)}catch{}};
// ---------- fenêtres ----------
function fenetre(h){voile.hidden=false;voile.innerHTML=`<div class="fenetre" role="dialog" aria-modal="true">${h}</div>`;voile.querySelector('input,button')?.focus({preventScroll:true})}
const ferme=()=>{voile.hidden=true;voile.innerHTML=''};
voile.addEventListener('click',e=>{if(e.target==voile&&!voile.dataset.bloque)ferme()});
addEventListener('keydown',e=>{if(e.key=='Escape'&&!voile.hidden)ferme();if(voile.hidden&&/^[1-4a-d]$/i.test(e.key)&&!/INPUT/.test(document.activeElement.tagName)){const i='1234'.includes(e.key)?e.key-1:'abcd'.indexOf(e.key.toLowerCase());$$('.pose')[i]?.click()}});
function toast(t){const d=document.createElement('div');d.className='toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),3200)}
const erreur=r=>{if(!r?.erreur)return false;toast(r.erreur=='reseau'?'Connexion perdue. Vérifie ton réseau.':r.erreur=='session'?'Reconnecte-toi pour continuer.':r.erreur=='fini'?'Cette partie est terminée.':r.erreur);return true};
function brancheCurseurs(){$('#v-moi').onclick=e=>{const v=bascule(e.currentTarget);MaMusique.regle(v);$('#v-mus').closest('label').style.display=v?'':'none'};$('#v-voix').oninput=e=>Son.regle({voix:+e.target.value});$('#v-mus').oninput=e=>Son.regle({musique:+e.target.value});$('#v-bru').oninput=e=>Son.regle({bruits:+e.target.value})}
const inter=(id,on,t,s)=>`<button type="button" class="junior" id="${id}" aria-pressed="${on}"><i></i><span>${t}<small>${s}</small></span></button>`;
const bascule=b=>{const v=b.getAttribute('aria-pressed')!='true';b.setAttribute('aria-pressed',v);Son.bruit('lt-clic');return v};
// ---------- compte ----------
const champPasse=(id,ac)=>`<div class="passe"><input id="${id}" type="password" autocomplete="${ac}" minlength="6" maxlength="72" placeholder="Mot de passe" aria-label="Mot de passe"><button type="button" class="oeilb" aria-label="Afficher le mot de passe">${svg('oeil')}</button></div>`;
document.addEventListener('click',e=>{const b=e.target.closest('.oeilb');if(!b)return;const i=b.previousElementSibling,v=i.type=='password';i.type=v?'text':'password';b.innerHTML=svg(v?'oeilnon':'oeil');b.setAttribute('aria-label',v?'Cacher le mot de passe':'Afficher le mot de passe')});
function garde(r){if(r.jeton){jeton=r.jeton;ecrire('jeton',jeton)}if(r.profil)profil=r.profil;relitProg()}
async function occupe(b,f){if(b.disabled)return;b.disabled=true;b.classList.add('charge');try{return await f()}finally{b.disabled=false;b.classList.remove('charge')}}
function connexion(suite){
  fenetre(`<h2>Content de te revoir</h2><form id="fc"><input id="cp" class="champ" maxlength="14" autocomplete="username" autocapitalize="none" placeholder="Ton pseudo" aria-label="Ton pseudo">${champPasse('cm','current-password')}<p class="faute" id="cf" role="alert"></p><button class="btn" id="cv">Me connecter</button></form><button class="btn sec petit" id="cn">Créer un personnage</button><p class="credits">Mot de passe oublié ? Sans adresse e-mail, il ne peut pas être récupéré.</p>`);
  $('#cn').onclick=()=>{ferme();createur(suite)};
  $('#fc').onsubmit=e=>{e.preventDefault();Son.demarre();occupe($('#cv'),async()=>{const r=await Reseau.appel('compte_ouvrir',{p_pseudo:$('#cp').value,p_passe:$('#cm').value});if(r.erreur){$('#cf').textContent=r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur;return}garde(r);ferme();Son.bruit('lt-bonus');(suite||accueil)()})};
}
const seg=(id,v,l)=>`<div class="seg" id="${id}">${l.map(([k,t])=>`<button type="button" data-v="${k}" aria-pressed="${String(k)==String(v)}">${t}</button>`).join('')}</div>`;
function brancheSeg(id,f){const d=$('#'+id);if(d)d.onclick=e=>{const b=e.target.closest('button');if(!b)return;$$(`#${id} button`).forEach(x=>x.setAttribute('aria-pressed',x==b));Son.bruit('lt-clic');f(b.dataset.v)}}

// createur(suite) : mon personnage ; createur(suite,{local}) : quelqu'un qui joue sur ce téléphone
function createur(suite,o={}){
  const loc=o.local,p=loc||!profil?persoHasard():{...profil.perso};if(!COIFFES[p.g]?.some(c=>c[0]==p.coiffe))p.coiffe=COIFFES[p.g][0][0];
  let junior=false,avecCompte=!profil&&!loc;const bloque=profil?.compte&&!loc;
  page(`<section class="createur"><div class="tete">${ico('retour','Retour','ret')}<h1>${loc?'Un joueur de plus':profil?'Ton personnage':'Crée ton personnage'}</h1></div>
   <form id="fp"><div class="miroir"><div class="cadre" id="cadre"></div><div><input id="nom" maxlength="14" autocomplete="${loc?'off':'username'}" autocapitalize="words" enterkeyhint="done" placeholder="${loc?'Son prénom':'Ton pseudo'}" aria-label="Pseudo" value="${loc?'':esc(profil?.pseudo||'')}" ${bloque?'readonly':''}><div class="rangee">${seg('genre',p.g,[['h','Homme'],['f','Femme']])}${ico('de','Personnage au hasard','hasard')}</div></div></div>
   ${avecCompte?`<div class="compte">${inter('gard',true,'Garder mon pseudo et mes records','Juste un mot de passe, pas besoin d\'e-mail')}<div id="zp">${champPasse('mdp','new-password')}</div><button type="button" class="lien" id="deja">J'ai déjà un compte</button></div>`:''}
   <p class="faute" id="faute" role="alert"></p><div class="options" id="options"></div><div class="bas"><button class="btn" id="valide">${loc?'Ajouter':'C\'est moi !'}</button></div></form></section>`);
  const dessine=()=>$('#cadre').innerHTML=avatar(p);
  const past=(t,k,l)=>`<div class="bloc"><h2>${t}</h2><div class="pastilles">${l.map((c,n)=>`<button type="button" data-k="${k}" data-v="${n}" aria-pressed="${p[k]==n}" aria-label="${t} ${n+1}" style="background:${c}"></button>`).join('')}</div></div>`;
  const styl=(t,k,l)=>`<div class="bloc"><h2>${t}</h2><div class="styles">${l.map(([v,n])=>`<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${p[k]==v}">${tete({...p,extra:k=='coiffe'?'rien':p.extra,[k]:v})}${n}</button>`).join('')}</div></div>`;
  const options=()=>{$('#options').innerHTML=(loc?inter('junior',junior,'Joueur junior','Questions toujours faciles, parfait pour les enfants'):'')+past('Couleur de peau','peau',PEAUX)+past('Couleur des yeux','yeux',YEUX)+styl('Coiffure','coiffe',COIFFES[p.g])+past('Couleur des cheveux','chev',CHEVEUX)+(p.g=='h'?styl('Barbe','barbe',BARBES):'')+styl('Tenue','habit',HABITS)+past('Couleur de la tenue','tissu',TISSUS)+styl('Accessoire','extra',EXTRAS)};
  dessine();options();
  $('#options').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.id=='junior'){junior=bascule(b);return}Son.bruit('lt-clic');const k=b.dataset.k,v=b.dataset.v;p[k]=typeof p[k]=='number'?+v:v;const y=scrollY;dessine();options();scrollTo(0,y)};
  brancheSeg('genre',v=>{p.g=v;p.coiffe=COIFFES[v][0][0];p.barbe='rien';dessine();options()});
  $('#hasard').onclick=()=>{Son.bruit('lt-clic');Object.assign(p,persoHasard(p.g));dessine();options()};
  $('#ret').onclick=()=>loc?suite():accueil();
  if(avecCompte){$('#gard').onclick=e=>{$('#zp').hidden=!bascule(e.currentTarget)};$('#deja').onclick=()=>connexion(suite)}
  $('#fp').onsubmit=e=>{e.preventDefault();Son.demarre();const nom=$('#nom').value.trim(),dit=t=>{$('#faute').textContent=t;$('#faute').scrollIntoView({block:'center',behavior:'smooth'})};if(nom.length<2){dit('Écris un pseudo d\'au moins 2 lettres.');$('#nom').focus();return}
    occupe($('#valide'),async()=>{let r;
      if(loc)r=await Reseau.appel('partie_action',{p_jeton:jeton,p_code:code,p_quoi:'local',p_a:{nom,perso:p,junior}});
      else if(profil)r=await Reseau.appel('profil_maj',{p_jeton:jeton,p_perso:p,p_pseudo:nom});
      else if($('#gard').getAttribute('aria-pressed')=='true')r=await Reseau.appel('compte_creer',{p_pseudo:nom,p_passe:$('#mdp').value,p_perso:p,p_jeton:null});
      else r=await Reseau.appel('invite_creer',{p_pseudo:nom,p_perso:p});
      if(r.erreur){dit(r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur);return}
      Son.bruit('lt-bonus');if(!loc)garde(r);else recoit(r,true);(suite||accueil)()})};
}
// ---------- les formules, les niveaux et les trophées ----------
const FORM={classique:{nom:'Classique',n:8,s:30,gros:'8',mot:'questions',desc:'Un million, 30 secondes par question. Il y a de moins en moins de trappes.'},
  express:{nom:'Express',n:5,s:15,gros:'5',mot:'questions',desc:'15 secondes pour tout placer. Pas le temps de douter.'},
  extreme:{nom:'Extrême',n:10,s:30,gros:'10',mot:'questions',desc:'Que des questions difficiles, du début à la fin.'},
  sansfilet:{nom:'Sans filet',n:10,s:25,gros:'1',mot:'erreur',desc:'Tout sur une seule trappe, sans bonus. Une erreur et c\'est fini.',manche:1},
  infini:{nom:'Infini',n:0,s:25,gros:'∞',mot:'questions',desc:'Continue jusqu\'à perdre tout ton argent.',manche:1},
  duel:{nom:'Duel',n:8,s:30,gros:'1v1',mot:'un gagnant',desc:'Un million chacun. Le plus riche à la fin gagne.'}};
const forme=()=>FORM[R?.e.opt.formule]||FORM.classique,quelle=()=>FORM[R?.e.opt.formule]?R.e.opt.formule:'classique';
const eur=n=>String(n).replace(/\B(?=(\d{3})+$)/g,'\u00a0')+'\u00a0€',pl=(n,m)=>n+'\u00a0'+m+(n>1?'s':'');
const score=(f,m)=>FORM[f]?.manche?pl(m,'question'):eur(m);
const niveauDe=xp=>Math.floor((1+Math.sqrt(1+xp/12.5))/2),seuil=l=>50*l*(l-1);
const GRADES=[[1,'Débutant'],[3,'Habitué'],[6,'Malin'],[10,'Requin'],[15,'Expert'],[22,'Millionnaire'],[30,'Légende']],grade=l=>GRADES.filter(g=>g[0]<=l).pop()[1];
const TROPHEES=[['premiere','1re','Première chute','Termine une partie'],['gros','½M','Gros morceau','Repars avec 500 000 € ou plus'],['million','1M','Le million','Garde tout ton argent en Classique, sans coéquipier'],['dernier','25K','Le dernier billet','Repars avec exactement 25 000 €'],['pur','0','Sans aide','Garde de l\'argent en Classique sans aucun bonus'],['eclair','15s','Éclair','Garde de l\'argent en Express'],['dur','10','Dur à cuire','Garde de l\'argent en Extrême'],['filet','10/10','Funambule','Réussis les 10 questions de Sans filet'],['dix','∞10','Endurant','Tiens 10 questions en Infini'],['vingt','∞20','Inarrêtable','Tiens 20 questions en Infini'],['duel','VS','Vainqueur','Bats un autre joueur'],['equipe','x2','Bien entourés','Garde de l\'argent en équipe'],['dixm','10M','La banque','Gagne 10 millions en tout']];
const badge=(t,on)=>`<span class="badge ${on?'on':''}" aria-hidden="true">${t[1]}</span>`;
let prog=null; // ma progression à La Trappe
const relitProg=async()=>{if(!jeton)return prog=null;const r=await Reseau.appel('trappe_profil',{p_jeton:jeton});if(!r.erreur)prog=r;return prog};

// ---------- le présentateur ----------
const dit=(...l)=>Son.dis(l.map(x=>{if(typeof x!='string')return x;const v=VOIX[x];if(!v)return null;const k=v[Math.floor(Math.random()*v.length)];return['voix/latrappe.mp3',k[1],k[2]]}).filter(Boolean));

// ---------- fenêtres ----------
const curseurs=()=>`${inter('v-moi',MaMusique.jeu,MaMusique.TITRE,MaMusique.NOTE)}<label for="v-voix">Présentateur<input id="v-voix" type="range" min="0" max="1" step=".05" value="${Son.reg.voix}"></label><label for="v-mus"${MaMusique.jeu?'':' style="display:none"'}>Volume de la musique<input id="v-mus" type="range" min="0" max="1" step=".05" value="${Son.reg.musique}"></label><label for="v-bru">Bruitages<input id="v-bru" type="range" min="0" max="1" step=".05" value="${Son.reg.bruits}"></label>`;
function reglageSon(){fenetre(`<h2>Le son</h2>${code?inter('ici',!Son.muet,'Son sur ce téléphone','À couper si vous êtes tous dans la même pièce'):''}${curseurs()}<p>Aucun son sur iPhone ? Désactive le mode silencieux.</p><button class="btn" id="ok">C'est bon</button><p class="credits">Voix de synthèse (IA) : Piper, corpus UPMC Pierre, licence CC BY-SA 4.0. Musiques, bruitages et plateau créés pour ce jeu. L'argent est fictif : on ne mise et on ne gagne rien de réel. Jeu fait maison, sans lien avec une émission de télévision.</p>`);brancheCurseurs();$('#ok').onclick=ferme;if(code)$('#ici').onclick=e=>{sonForce=bascule(e.currentTarget);regleSon()}}
function regles(){fenetre(`<h2>Les règles</h2><ul><li>Tu commences avec 1 000 000 € (pour de faux), en liasses de 25 000 €.</li><li>À chaque question, place tout ton argent sur les réponses. Une trappe doit toujours rester vide.</li><li>Les mauvaises trappes s'ouvrent : ce qui est dessus est perdu. L'argent pas placé à temps aussi.</li><li>À plusieurs, le plus riche à la fin gagne, ou le dernier qui a encore de l'argent.</li></ul><h3>Les bonus, une fois par partie</h3><ul><li>50/50 : la moitié des trappes s'éteignent, jamais la bonne.</li><li>+15 s : du temps en plus.</li><li>Public : la salle vote. Elle se trompe parfois !</li><li>Bouclier : si de l'argent tombe à cette question, tu récupères tout.</li></ul><h3>Les modes</h3><ul>${Object.values(FORM).map(f=>`<li>${f.nom} : ${f.desc}</li>`).join('')}</ul><h3>En équipe</h3><p>Un million pour toute l'équipe, partagé avant chaque question. Chacun place sa part et voit celle des autres.</p><button class="btn" id="ok">Compris</button>`);$('#ok').onclick=ferme}
function monProfil(){
  const p=profil,g=prog||{xp:0,parties:0,victoires:0,gagnes:0,records:{},trophees:[]},l=niveauDe(g.xp),a=seuil(l),b=seuil(l+1);
  fenetre(`<div class="carte"><div>${tete(p.perso)}</div><div><h2>${esc(p.pseudo)}</h2><p>Niveau ${l}, ${grade(l)}</p></div></div><div class="xp"><i style="width:${(g.xp-a)/(b-a)*100}%"></i></div><p class="petit">Encore ${b-g.xp} points pour le niveau ${l+1}</p>
  <div class="stats"><div><b>${g.parties}</b>Parties</div><div><b>${g.victoires}</b>Duels et parties gagnés</div>${Object.keys(FORM).filter(f=>g.records[f]).map(f=>`<div><b>${score(f,g.records[f].m)}</b>Record ${FORM[f].nom}</div>`).join('')}</div>
  ${p.compte?'':`<p class="petit">Tu joues en invité. Avec un mot de passe, tu gardes ton pseudo et tu entres au classement.</p><form id="fg"><input type="text" autocomplete="username" value="${esc(p.pseudo)}" hidden>${champPasse('gm','new-password')}<p class="faute" id="gf" role="alert"></p><button class="btn sec" id="gv">Garder mon pseudo</button></form>`}
  <button class="btn sec" id="pm">Changer mon personnage</button><div class="rangee"><button class="lien" id="pd">${p.compte?'Me déconnecter':'J\'ai déjà un compte'}</button><button class="lien" id="ok">Fermer</button></div>`);
  $('#ok').onclick=ferme;$('#pm').onclick=()=>{ferme();createur(accueil)};
  if(!p.compte)$('#fg').onsubmit=e=>{e.preventDefault();occupe($('#gv'),async()=>{const r=await Reseau.appel('compte_creer',{p_pseudo:p.pseudo,p_passe:$('#gm').value,p_perso:p.perso,p_jeton:jeton});if(r.erreur){$('#gf').textContent=r.erreur;return}garde(r);ferme();toast('C\'est enregistré. Note bien ton mot de passe !');accueil()})};
  $('#pd').onclick=async()=>{if(p.compte){await Reseau.appel('compte_fermer',{p_jeton:jeton});jeton=profil=prog=null;ecrire('jeton',null);ferme();accueil()}else connexion(accueil)}}

// ---------- accueil ----------
const avecProfil=f=>()=>{Son.demarre();Son.prechauffe();profil?f():createur(f)};
const vaJeux=()=>{location.href='jeux.html'};
async function accueil(){
  quitteLocal();Son.silence(false);Son.musique('lt-menu');fond('accueil');const anc=lire('trappe',null),l=prog?niveauDe(prog.xp):1;
  page(`<section class="accueil"><header class="haut"><button class="puce" id="moi">${profil?`${tete(profil.perso)}<span>${esc(profil.pseudo)}<small>Niveau ${l}, ${grade(l)}</small></span>`:'<span>Se connecter</span>'}</button><button class="rond" id="jeux" aria-label="Changer de jeu">${svg('jeux')}</button>${ico('son','Le son','sons')}</header>
    <div class="affiche"><img src="img/latrappe-affiche.webp" width="1672" height="941" alt="La Trappe. Tente ta chance, attrape le cash."></div>
    <div class="actions">${anc?`<button class="btn" id="reprendre">Revenir dans la partie ${esc(anc)}</button>`:''}<button class="btn ${anc?'sec':''}" id="jouer">Jouer</button><button class="btn sec" id="enligne">Jouer en ligne<small id="nligne">${texteLigne()}</small></button><button class="btn sec" id="rejoindre">J'ai un code</button></div>
    <nav class="raccourcis"><button id="tro"><b>${prog?.trophees.length||0}/${TROPHEES.length}</b>Trophées</button><button id="clas"><b>${svg('coupe')}</b>Classement</button><button id="regles"><b>?</b>Règles</button></nav>
    <button class="lien" id="tele">Afficher sur la télé</button></section>`,'acc');
  $('#moi').onclick=()=>{Son.demarre();profil?monProfil():connexion(accueil)};$('#sons').onclick=()=>{Son.demarre();reglageSon()};$('#jeux').onclick=vaJeux;$('#regles').onclick=()=>{Son.demarre();regles()};
  $('#jouer').onclick=avecProfil(modes);$('#rejoindre').onclick=()=>{Son.demarre();Son.prechauffe();demandeCode(false)};$('#tele').onclick=()=>{Son.demarre();Son.prechauffe();demandeCode(true)};$('#enligne').onclick=avecProfil(enLigne);
  $('#tro').onclick=()=>{Son.demarre();trophees()};$('#clas').onclick=()=>{Son.demarre();classement('classique')};
  if(anc)$('#reprendre').onclick=()=>{Son.demarre();Son.prechauffe();entre(anc,lire('trappe-ecran',false))}}
function modes(){
  fond('menu');page(`<section class="modes"><div class="tete">${ico('retour','Retour','ret')}<h1>Choisis ton mode</h1></div><div class="liste">${Object.entries(FORM).map(([k,f])=>{const r=prog?.records[k];return`<button class="mode" data-m="${k}"><strong>${f.gros}<small>${f.mot}</small></strong><span><b>${f.nom}</b>${f.desc}${r?`<em>Ton record : ${score(k,r.m)}</em>`:''}</span></button>`}).join('')}</div></section>`);
  $('#ret').onclick=accueil;$$('.mode').forEach(b=>b.onclick=()=>{Son.bruit('lt-clic');lancement(b.dataset.m)})}
function lancement(k){const f=FORM[k],duel=k=='duel';
  fenetre(`<h2>${f.nom}</h2><p>${f.desc}</p>${duel?'<button class="btn" id="amis">Défier un ami</button><button class="btn sec" id="tous">Défier quelqu\'un en ligne</button>':'<button class="btn" id="seul">Jouer seul</button><button class="btn sec" id="amis">Jouer avec des amis</button>'}<button class="lien" id="ok">Annuler</button>`);$('#ok').onclick=ferme;
  if(!duel)$('#seul').onclick=e=>occupe(e.currentTarget,async()=>{if(await creePartie({formule:k},true)){ferme();await act('lancer')}});
  $('#amis').onclick=e=>occupe(e.currentTarget,async()=>{if(await creePartie({...lire('trappe-options',{}),formule:k,ouverte:false,enligne:false}))ferme()});
  if(duel)$('#tous').onclick=e=>occupe(e.currentTarget,async()=>{if(await creePartie({formule:k,ouverte:true}))ferme()})}
let seulIci=false;
async function creePartie(o,seul){const r=await Reseau.appel('partie_creer',{p_jeton:jeton,p_mode:'trappe',p_options:{temps:20,rythme:'classique',piece:false,...o}});if(r.erreur=='session'){perdu();return false}if(erreur(r))return false;seulIci=!!seul;demarrePartie(r,false);return true}
function perdu(){jeton=profil=prog=null;ecrire('jeton',null);ferme();toast('Reconnecte-toi pour continuer.');accueil()}
function demandeCode(tv,v=''){
  fond('menu');page(`<section class="entree"><div class="tete">${ico('retour','Retour','ret')}<h1>${tv?'Afficher sur la télé':'Rejoindre une partie'}</h1></div><form id="fr"><p>${tv?'Entre le code de la partie : cet écran montrera le plateau et jouera le son, sans joueur.':'Entre le code affiché chez l\'hôte.'}</p><input id="code" class="codeS" maxlength="5" autocomplete="off" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="ABCDE" aria-label="Code de la partie" value="${esc(v)}"><p class="faute" id="cf" role="alert"></p><button class="btn" id="cv">${tv?'Afficher':'Rejoindre'}</button></form></section>`);
  $('#ret').onclick=accueil;$('#code').oninput=e=>{e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'')};if(!v)$('#code').focus();
  $('#fr').onsubmit=e=>{e.preventDefault();Son.demarre();Son.prechauffe();const c=$('#code').value;if(c.length!=5){$('#cf').textContent='Le code fait 5 caractères.';return}if(!tv&&!profil){createur(()=>entre(c,false));return}occupe($('#cv'),()=>entre(c,tv,true))}}
async function entre(c,tv,ici){const r=await Reseau.appel('partie_rejoindre',{p_jeton:jeton,p_code:c,p_ecran:!!tv});if(r.erreur=='session'){perdu();return}
  if(r.erreur){if(ici&&$('#cf'))$('#cf').textContent=r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur;else{erreur(r);if(r.erreur!='reseau')ecrire('trappe',null);accueil()}return}
  if(r.e.mode!='trappe'){location.href='./?c='+r.code;return}seulIci=false;demarrePartie(r,tv)}
function trophees(){const l=prog?.trophees||[];fond('menu');
  page(`<section class="palmares"><div class="tete">${ico('retour','Retour','ret')}<h1>Trophées</h1><b class="compteur">${l.length}/${TROPHEES.length}</b></div><ul class="vitrine">${TROPHEES.map(t=>`<li class="${l.includes(t[0])?'on':''}">${badge(t,l.includes(t[0]))}<span><b>${t[2]}</b>${t[3]}</span></li>`).join('')}</ul></section>`);$('#ret').onclick=accueil}
async function classement(f){fond('menu');const ong=[...Object.entries(FORM).map(([k,x])=>[k,x.nom]),['niveau','Niveau']];
  page(`<section class="palmares"><div class="tete">${ico('retour','Retour','ret')}<h1>Classement</h1></div>${seg('ong',f,ong)}<div id="pl"><div class="squel"></div><div class="squel"></div><div class="squel"></div></div></section>`);$('#ret').onclick=accueil;brancheSeg('ong',v=>charge2(v));const a=$('#ong [aria-pressed=true]');$('#ong').scrollLeft=a.offsetLeft-60;
  let cour='';const val=(k,x)=>k=='niveau'?'Niveau '+niveauDe(x.m):k=='duel'?pl(x.m,'victoire'):score(k,x.m)+(x.k>1?` <i>x${x.k}</i>`:'');
  async function charge2(k){cour=k;const r=await Reseau.appel('trappe_classement',{p_formule:k,p_jeton:jeton}),z=$('#pl');if(!z||cour!=k)return;if(r.erreur){z.innerHTML='<p class="vide">Impossible de charger le classement. Réessaie dans un instant.</p>';return}
    z.innerHTML=r.l.length?`<ol class="rangs">${r.l.map(x=>`<li class="${x.rang<4?'p'+x.rang:''} ${x.pseudo==profil?.pseudo?'soi':''}"><span>${x.rang}</span>${tete(x.perso)}<b>${esc(x.pseudo)}<small>Niveau ${niveauDe(x.xp)}</small></b><strong>${val(k,x)}</strong></li>`).join('')}</ol>${r.moi&&r.moi.rang>50?`<p class="vide">Tu es ${r.moi.rang}e avec ${val(k,r.moi)}</p>`:''}`:`<p class="vide">Personne au classement ${k=='niveau'?'':'de ce mode '}pour l'instant. La première place est libre.</p>`;
    if(profil&&!profil.compte)z.insertAdjacentHTML('beforeend','<p class="vide">Crée un compte depuis ton profil pour y apparaître.</p>')}
  charge2(f)}

// ---------- jouer en ligne ----------
let ligne={n:0,visible:false,l:[],o:[],i:null},ligneT=0,ligneOcc=false;const vues=new Set();
const texteLigne=()=>ligne.n?pl(ligne.n,'joueur')+(ligne.n>1?' connectés':' connecté'):'Voir qui est connecté';
async function lisLigne(montre){if(ligneOcc&&montre==null)return;ligneOcc=true;ligneT=Date.now();const a={p_jeton:jeton};if(montre!=null)a.p_montre=montre;const r=await Reseau.appel('enligne_liste',a);ligneOcc=false;if(r.erreur)return;ligne=r;ligne.o=r.o.filter(p=>p.mode=='trappe');afficheLigne();invitation()}
setInterval(()=>{if(document.hidden)return;const l=$('#enl')||$('#inviteurs');if(code&&!l)return;if(Date.now()-ligneT>(l||ligne.visible?4000:20000))lisLigne()},1000);
const gens=()=>ligne.l.length?`<ul class="gens">${ligne.l.map(j=>`<li>${tete(j.p)}<span>${esc(j.nom)}<small class="${j.jeu?'':'dispo'}">${j.jeu?'En pleine partie':'Disponible'}</small></span>${j.jeu?'':`<button class="btn sec petit" data-inv="${esc(j.id)}" ${j.inv?'disabled':''}>${j.inv=='attend'?'Invité…':j.inv=='non'?'Pas dispo':j.inv=='oui'?'Accepté':$('#enl')?'Défier':'Inviter'}</button>`}</li>`).join('')}</ul>`:'<p class="vide">Personne d\'autre pour l\'instant. Ouvre une partie à tous, ou envoie le lien du jeu à tes amis.</p>';
function afficheLigne(){const b=$('#nligne');if(b)b.textContent=texteLigne();const z=$('#enl');if(z){const s=JSON.stringify([ligne.l,ligne.o]);if(z.dataset.s!=s){z.dataset.s=s;z.innerHTML=(ligne.o.length?`<h2>Parties ouvertes</h2><ul class="gens">${ligne.o.map(p=>`<li>${tete(p.p)}<span>Partie de ${esc(p.nom)}<small>${(FORM[p.formule]||FORM.classique).nom}, ${pl(p.n,'joueur')}</small></span><button class="btn petit" data-code="${esc(p.code)}">Rejoindre</button></li>`).join('')}</ul>`:'')+`<h2>Connectés</h2>${gens()}`}}
  const f=$('#inviteurs');if(f){const s=JSON.stringify(ligne.l);if(f.dataset.s!=s){f.dataset.s=s;f.innerHTML=gens()}}}
function enLigne(){ligne.visible=true;fond('menu');
  page(`<section class="ligne"><div class="tete">${ico('retour','Retour','ret')}<h1>Jouer en ligne</h1></div><button class="btn" id="ouvrir">Ouvrir une partie à tous</button><div id="enl"><div class="squel"></div><div class="squel"></div></div><p class="credits">Les autres voient ton pseudo et ton personnage quand le jeu est ouvert. Dans le chat en ligne, les liens et les numéros de téléphone sont bloqués.</p><button class="lien" id="cache">Ne plus apparaître en ligne</button></section>`);
  $('#ret').onclick=accueil;$('#ouvrir').onclick=e=>occupe(e.currentTarget,()=>creePartie({formule:'classique',ouverte:true}));$('#cache').onclick=async()=>{await lisLigne(false);toast('Tu n\'apparais plus en ligne.');accueil()};
  $('#enl').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.code)occupe(b,()=>entre(b.dataset.code));else if(b.dataset.inv)occupe(b,async()=>{if(await creePartie({formule:'duel',enligne:true}))await invite(b.dataset.inv)})};lisLigne(true)}
async function invite(id){const r=await Reseau.appel('enligne_inviter',{p_jeton:jeton,p_id:id,p_code:code});if(!erreur(r))toast('Invitation envoyée !');lisLigne()}
function fenetreLigne(){fenetre(`<h2>Inviter un joueur en ligne</h2><p>Les autres joueurs te voient en ligne aussi.</p><div id="inviteurs"><div class="squel"></div></div><button class="lien" id="ok">Fermer</button>`);$('#ok').onclick=ferme;$('#inviteurs').onclick=e=>{const b=e.target.closest('[data-inv]');if(b)occupe(b,()=>invite(b.dataset.inv))};lisLigne(true)}
function invitation(){const i=ligne.i;if(!i||vues.has(i.id)||code||!voile.hidden||$('.createur'))return;vues.add(i.id);Son.bruit('lt-bonus');vibre([60,40,60]);const tr=i.mode=='trappe';
  fenetre(`<div class="carte"><div>${tete(i.p)}</div><div><h2>${esc(i.nom)} te défie</h2><p>${tr?'La Trappe, '+(FORM[i.formule]||FORM.classique).nom:'Les 12 coups de Mehdy'}</p></div></div><button class="btn" id="oui">Jouer</button><button class="btn sec petit" id="non">Pas maintenant</button>`);
  const rep=ok=>Reseau.appel('enligne_repondre',{p_jeton:jeton,p_id:i.id,p_ok:ok});$('#non').onclick=()=>{ferme();rep(false)};$('#oui').onclick=()=>{Son.demarre();Son.prechauffe();ferme();rep(true);entre(i.code)}}

// ---------- vie de la partie ----------
let verrouEcran=null;const garderAllume=async()=>{try{verrouEcran=await navigator.wakeLock?.request('screen')}catch{}};
addEventListener('visibilitychange',()=>{if(!document.hidden&&code){garderAllume();rafraichit()}});
function demarrePartie(r,tv){app.innerHTML='';code=r.code;ecran=!!tv;R=null;rendue='';sonForce=null;ecrire('trappe',code);ecrire('trappe-ecran',ecran);document.body.classList.toggle('tv',ecran);garderAllume();recoit(r);Reseau.ecoute(code,m=>recoit(m),Tchat.recoit);Tchat.debut(code,ecran,()=>jeton,()=>moi,()=>R);clearInterval(boucleT);boucleT=setInterval(tic,100);sondage=Date.now()}
function quitteLocal(){horsLigne(false);if(!code)return;code=null;R=null;moi=null;rendue='';clearInterval(boucleT);Reseau.coupe();Tchat.fin();Son.tais();document.body.classList.remove('tv');try{verrouEcran?.release()}catch{}}
async function rafraichit(){sondage=Date.now();const c=code;if(!c)return;const r=await Reseau.appel('partie_lire',{p_code:c,p_jeton:jeton});if(code!=c)return;if(r.erreur=='fini'){ecrire('trappe',null);toast('Cette partie est terminée.');accueil();return}if(!r.erreur)recoit(r);horsLigne(r.erreur=='reseau')}
function horsLigne(b){document.body.classList.toggle('hors',b&&!!code)}
function regleSon(){Son.silence(!(sonForce??(ecran||!R?.e.opt.piece||moi?.hote)))}
const mien=s=>!ecran&&!!moi?.sieges.includes(s),J=s=>R.e.j.find(j=>j.id==s),nomDe=j=>esc(j?.nom);
function recoit(r,force){
  if(!r||r.code!=code)return;if(R&&r.v<R.v&&!force)return;const vieux=R;
  if(r.e.mode!='trappe'){location.href='./?c='+code;return} // l'hôte est passé sur un autre jeu
  if(r.moi)moi=r.moi;else if(moi&&vieux?.e.q?.id!=r.e.q?.id)moi.prive=null;
  R=r;if(vieux&&vieux.e.hote!=r.e.hote&&!r.moi)rafraichit();regleSon();
  const e=r.e,cle=[r.phase,e.q?.id,e.trappe?.n].join('|');
  if($('.createur')&&r.phase=='salon')return;
  if(r.phase=='salon')salon(vieux?.phase!='salon'||!$('.salon'));
  else if(cle!=rendue){const f=PHASES[r.phase];if($('.createur'))app.innerHTML='';voile.dataset.bloque='';f&&f(Reseau.heure()-r.debut<2200)}
  else if(r.phase=='trappe_question')majJeu(vieux);
  rendue=cle;pause(e.pause);if(r.phase=='trappe_question'&&e.j.some(j=>j.vivant&&mien(j.id)))Tchat.replie(cle)}
function tic(){
  if(!R)return;const h=Reseau.heure(),rest=R.fin?R.fin-h:null;
  if(rest!=null&&rest<-(moi?.hote||ecran?120:500+(code.charCodeAt(1)*37+(moi?.sieges[0]?.slice(1)||9)*61)%700)&&Date.now()-avance>900){avance=Date.now();Reseau.appel('partie_avancer',{p_code:code,p_jeton:jeton}).then(r=>{if(r.erreur=='fini')rafraichit();else if(!r.erreur){horsLigne(false);recoit(r)}else horsLigne(true)})}
  if(Date.now()-sondage>(Reseau.direct?10000:R.phase=='salon'?2000:1300))rafraichit();
  chrono(rest);if(rest!=null&&rest<700&&qui&&R.phase=='trappe_question'&&!R.e.pause)valide(true);Tchat.tic()}
function act(quoi,a={}){return Reseau.appel('partie_action',{p_jeton:jeton,p_code:code,p_quoi:quoi,p_a:a}).then(r=>{if(r.erreur){erreur(r);rafraichit()}else recoit(r,true);return r})}
function pause(b){const d=$('#pause');if(!b){d.hidden=true;return}if(!d.hidden)return;Son.tais();d.hidden=false;d.innerHTML=`<div><h2>Pause</h2><p>${moi?.hote?'La partie attend ton signal.':'L\'hôte a mis la partie en pause.'}</p>${moi?.hote?'<button class="btn" id="repr">Reprendre</button>':''}</div>`;if(moi?.hote)$('#repr').onclick=()=>act('reprise')}
function menu(){const jeu=!/salon|fin/.test(R.phase);fenetre(`<h2>${forme().nom}${seulIci?'':', partie '+esc(code)}</h2>${moi?.hote&&jeu?'<button class="btn" id="mp">Mettre en pause</button>':''}<button class="btn sec" id="ms">Le son</button><button class="btn sec" id="mr">Les règles</button><button class="btn sec" id="mj">${svg('jeux')}Changer de jeu</button><button class="btn rouge" id="mq">Quitter la partie</button><button class="lien" id="ok">Fermer</button>`);$('#ok').onclick=ferme;$('#ms').onclick=reglageSon;$('#mr').onclick=regles;if($('#mp'))$('#mp').onclick=()=>{ferme();act('pause')};
  $('#mj').onclick=async()=>{ferme();await quitte();vaJeux()};$('#mq').onclick=()=>{ferme();quitte();accueil()}}
async function quitte(){const c=code,e=ecran;ecrire('trappe',null);quitteLocal();if(c&&!e)await Promise.race([Reseau.appel('partie_action',{p_jeton:jeton,p_code:c,p_quoi:'quitter',p_a:{}}),attend(1500)])}

// ---------- salon ----------
// La Trappe à deux : même calcul que le serveur (trappe_equipes). Les duos choisis d'abord, puis les autres dans l'ordre d'arrivée.
function duos(l){const g=[],f=new Set();l.forEach(j=>{const a=l.find(x=>x.id==j.avec);if(a&&a.avec==j.id&&!f.has(j.id)&&!f.has(a.id)){f.add(j.id);f.add(a.id);g.push([j,a])}});let s=null;l.forEach(j=>{if(f.has(j.id))return;if(s){s.push(j);s=null}else g.push(s=[j])});return g}
const vueDuos=(e,h)=>e.opt.equipe!='duo'?'':`<div class="duos">${duos(e.j).map(d=>{const moiD=d.find(j=>mien(j.id)),ok=!ecran&&e.j.length>2&&(h||moiD);return`<button type="button" ${ok?`data-s="${esc((moiD||d[0]).id)}"`:'disabled'}>${d.map(j=>tete(j.p)).join('')}<b>${d.map(nomDe).join(' et ')}${d.length<2?' en solo':''}</b></button>`}).join('')}</div>${!ecran&&e.j.length>2?'<p class="attente">Touche ton équipe pour choisir avec qui tu joues</p>':''}`;
function brancheDuos(){$$('.duos [data-s]').forEach(b=>b.onclick=()=>{const s=b.dataset.s,j=J(s);fenetre(`<h2>Avec qui joue ${mien(s)&&!j.local?'tu':nomDe(j)} ?</h2><div class="cibles">${R.e.j.filter(x=>x.id!=s).map(x=>`<button data-id="${esc(x.id)}">${tete(x.p)}<b>${nomDe(x)}</b></button>`).join('')}</div><button class="lien" id="ok">Annuler</button>`);if(mien(s)&&!j.local)voile.querySelector('h2').textContent='Avec qui joues-tu ?';$('#ok').onclick=ferme;voile.querySelectorAll('.cibles button').forEach(x=>x.onclick=()=>{ferme();Son.bruit('lt-bonus');act('duo',{siege:s,avec:x.dataset.id})})})}
function qr(t){const q=qrcode(0,'M');q.addData(t);q.make();const n=q.getModuleCount();let d='';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))d+=`M${x} ${y}h1v1h-1z`;return`<svg class="qr" viewBox="-2 -2 ${n+4} ${n+4}" role="img" aria-label="QR code pour rejoindre"><rect x="-2" y="-2" width="${n+4}" height="${n+4}" rx="2" fill="#fff"/><path d="${d}" fill="#040805"/></svg>`}

const lienPartie=()=>location.origin+location.pathname+'?c='+code;
function salon(neuf){
  const e=R.e,h=moi?.hote&&!ecran,chef=J(e.hote),f=forme(),duel=quelle()=='duel';if(seulIci){if(!$('.salon'))page('<section class="salon"><p class="chargement">Le plateau s\'installe…</p></section>');return}
  if(!ecran&&moi&&!moi.sieges.length&&jeton&&neuf)Reseau.appel('partie_rejoindre',{p_jeton:jeton,p_code:code}).then(r=>{if(!erreur(r))recoit(r,true)});
  if(neuf){fond('menu');Son.tais();Son.musique('lt-menu');
    page(`<section class="salon"><div class="tete">${ico('retour','Quitter','ret')}<h1>${duel?'Le duel':'Le salon'}</h1>${Tchat.bouton(ecran)}${ico('son','Régler le son','sons')}</div>
     <div class="billet"><div><small>Code de la partie</small><button class="code" id="copie" aria-label="Copier le code ${esc(code)}">${esc(code)}</button>${ecran?'<p>Scanne ou entre le code sur ton téléphone</p>':`<button class="btn petit" id="inviter">${svg('partage')}Inviter</button>`}</div>${qr(lienPartie())}</div>
     <div class="titre2"><h2 id="nbj"></h2>${ecran?'':'<button class="lien" id="local">+ Quelqu\'un sans téléphone</button>'}</div><div class="loge" id="liste"></div><div id="regl"></div><div class="bas" id="basS"></div></section>`);
    $('#ret').onclick=menu;$('#sons').onclick=reglageSon;const copie=async()=>{try{await navigator.clipboard.writeText(lienPartie());toast('Lien copié !')}catch{toast('Code : '+code)}};$('#copie').onclick=copie;
    if(!ecran){$('#inviter').onclick=async()=>{const d={title:'La Trappe',text:duel?`Je te défie à La Trappe ! Code ${code}`:`Rejoins ma partie de La Trappe, code ${code}`,url:lienPartie()};if(navigator.share)try{await navigator.share(d)}catch{}else copie()};$('#local').onclick=()=>createur(()=>salon(true),{local:true})}}
  const l=$('#liste');if(!l)return;$('#nbj').textContent=duel?`${e.j.length} joueur${e.j.length>1?'s':''} sur 2`:pl(e.j.length,'joueur');if($('#local'))$('#local').hidden=duel&&e.j.length>1;
  const sig=JSON.stringify([e.j.map(j=>[j.id,j.nom]),e.hote,h,moi?.sieges]);if(l.dataset.s!=sig){const deja=new Set([...l.children].map(x=>x.dataset.id));if(l.dataset.s&&e.j.some(j=>!deja.has(j.id)))Son.bruit('lt-bonus',.7);l.dataset.s=sig;
    l.innerHTML=e.j.map(j=>`<div class="fiche ${deja.has(j.id)?'':'neuf'}" data-id="${esc(j.id)}">${tete(j.p)}<b>${nomDe(j)}</b><small>${j.id==e.hote?'Hôte':j.junior?'Junior':j.local?'Même téléphone':'&nbsp;'}</small>${!ecran&&(h&&j.id!=e.hote||mien(j.id)&&j.local)?`<button class="sortir" data-x="${esc(j.id)}" aria-label="Retirer ${nomDe(j)}">×</button>`:''}</div>`).join('');l.querySelectorAll('.sortir').forEach(b=>b.onclick=()=>act('retirer',{siege:b.dataset.x}))}
  const o=e.opt,so=JSON.stringify([o,h,e.j.length,o.equipe=='duo'?e.j.map(j=>[j.id,j.nom,j.avec]):0,moi?.sieges]);if($('#regl').dataset.s==so)return;$('#regl').dataset.s=so;
  const maj=x=>{const n={...o,...x};const{ouverte,enligne,...reste}=n;ecrire('trappe-options',reste);act('options',{...n,mode:'trappe'})};
  if(h){$('#regl').innerHTML=`<div class="reglages"><div class="choix col"><span>Mode</span>${seg('formule',quelle(),Object.entries(FORM).map(([k,x])=>[k,x.nom]))}<p>${f.desc}</p></div>${duel?'':`<div class="choix"><span>Équipes</span>${seg('equipe',o.equipe,[['solo','Chacun pour soi'],['duo','À deux'],['tous','Tous']])}</div>${vueDuos(e,h)}`}<div class="choix"><span>Le son sort de</span>${seg('piece',o.piece?'hote':'tous',[['tous','Tous les téléphones'],['hote','Juste le mien']])}</div><div class="choix"><span>Qui peut venir</span>${seg('ouverte',!!o.ouverte,[['false','Avec le code'],['true','Tout le monde']])}</div><button class="btn sec petit" id="inviteLigne">Inviter un joueur en ligne</button></div>`;
    $('#inviteLigne').onclick=fenetreLigne;brancheSeg('formule',v=>maj({formule:v}));brancheSeg('equipe',v=>maj({equipe:v}));brancheDuos();brancheSeg('piece',v=>maj({piece:v=='hote'}));brancheSeg('ouverte',v=>maj({ouverte:v=='true',enligne:o.enligne&&v=='true'}));
    const non=duel&&e.j.length!=2?(e.j.length<2?'En attente de ton adversaire':'Un duel se joue à deux'):'';$('#basS').innerHTML=`<button class="btn" id="go" ${non?'disabled':''}>${non||'Lancer la partie'}</button>`;$('#go').onclick=()=>occupe($('#go'),()=>{Son.demarre();return act('lancer')})}
  else{$('#regl').innerHTML=`<p class="attente"><b>${f.nom}</b><br>${f.desc}${o.equipe=='tous'?' Tous ensemble.':''}</p>${vueDuos(e,h)}${o.piece&&!ecran?'<p class="attente"><button class="lien" id="sonici">Activer le son sur mon téléphone</button></p>':''}`;$('#basS').innerHTML=ecran?'':`<p class="patiente"><i></i>${chef?nomDe(chef):'L\'hôte'} va lancer la partie</p>`;brancheDuos();if($('#sonici'))$('#sonici').onclick=reglageSon}}

// ---------- le plateau ----------
const PAS=25000,BONUS=[['moitie','50/50','<path d="M5 19L19 5"/><circle cx="7" cy="7" r="3"/><path d="M15 14h4v5h-4z"/>'],['temps','+15 s','<circle cx="12" cy="13" r="7"/><path d="M12 9v4l3 2M9 3h6"/>'],['public','Public','<path d="M5 20V12M12 20V5M19 20v-9"/>'],['bouclier','Bouclier','<path d="M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6Z"/>']];
let m=[],qui=null,pas=100000,faites={},qid=null,envoi=false,rec=[],jauge=null,tics=99,avantFin=null;
const D3=()=>window.Plateau||null,somme=l=>l.reduce((a,b)=>a+b,0);
function fond(k){const p=D3();document.body.dataset.f=k;if(!p)return;p.actif(k!='accueil');if(k=='menu'&&fond.k!='menu')p.menu();fond.k=k}
addEventListener('plateaupret',()=>{fond.k='';if(R&&/trappe_/.test(R.phase)){rendue='';recoit(R,true)}else if(R?.phase=='fin')D3().fin(0);else fond($('.acc')||!app.className&&$('.chargement')?'accueil':'menu')});
addEventListener('plateauperdu',()=>{if(R&&/trappe_/.test(R.phase)){rendue='';recoit(R,true)}});
const mises=()=>Object.assign({},moi?.prive?.mises,faites),mesSieges=()=>R.e.j.filter(j=>mien(j.id));
const cle=j=>String(j.eq??j.id),equipes=()=>{const g=new Map();R.e.j.forEach(j=>g.set(cle(j),[...(g.get(cle(j))||[]),j]));return[...g.values()]};
const monEquipe=()=>{const k=mesSieges().map(cle);return R.e.j.filter(j=>k.includes(cle(j)))},potes=()=>R.e.j.some(j=>j.eq!=null)?monEquipe().filter(j=>!mien(j.id)):[];
const noms=l=>l.length>3?'Toute l\'équipe':l.map(nomDe).join(l.length==2?' et ':', ');
const suivant=()=>{const d=mises();return mesSieges().find(j=>j.vivant&&j.argent>0&&!(j.id in d)&&!R.e.repondu.includes(j.id))};
const reste=()=>J(qui).argent-somme(m),masque=()=>moi?.prive?.masque||[],info=t=>{const b=$('#info');if(b)b.innerHTML=t};
const derniere=()=>R.e.trappe.n==forme().n;
function plateau(){
  const q=R.e.q,t=R.e.trappe,f=forme(),k=q.reps.length,p=D3();document.body.dataset.f='jeu';
  page(`<section class="jeu n${k}"><header class="barre">${ico('menu','Menu','menu')}${seulIci?'':Tchat.bouton(ecran)}<div class="etape" aria-label="Question ${t.n}${f.n?' sur '+f.n:''}">${f.n?`<span>${[...Array(f.n)].map((_,i)=>`<i class="${i+1<t.n?'fait':i+1==t.n?'ici':''}"></i>`).join('')}</span>`:''}<b>Question ${t.n}${f.n?'/'+f.n:''}</b></div><strong id="sec" aria-label="Secondes"></strong></header>
    <div class="question"><small>${esc(q.cat)}</small><h1>${esc(q.q)}</h1><i id="temps"><u></u></i></div><div id="zone"></div><div id="info" role="status"></div><div id="tbas"></div></section>
    <div id="poses">${q.reps.map((x,c)=>`<div class="trap" data-c="${c}"><button type="button" class="pose" data-c="${c}"><span class="rt"><i>${'ABCD'[c]}</i><span>${esc(x)}</span></span><span class="tas"></span></button><b class="mt"></b><b class="pc" hidden></b><button type="button" class="moins" data-c="${c}" aria-label="Retirer de l'argent de la trappe ${'ABCD'[c]}" hidden></button></div>`).join('')}</div>`,'enjeu');
  $('#menu').onclick=menu;rec=[];cadreZone(true)}
// les boutons suivent les trappes : la 3D dit où elles sont à l'écran ; sans 3D, on les range en grille
function cadreZone(neuf){const z=$('#zone');if(!z)return;const b=z.getBoundingClientRect(),p=D3(),k=R.e.q.reps.length,r={x:b.left,y:b.top+4,w:b.width,h:b.height-8};
  if(p){p.zone(r);if(neuf){p.trappes(k);masque().forEach(c=>p.masque(c))}p.suit(pose3)}
  else{const col=r.w>700?k:k==3||k==1?1:2,li=Math.ceil(k/col),g=10,w=(r.w-g*(col-1))/col,h=Math.min(190,(r.h-g*(li-1))/li);pose3([...Array(k)].map((_,i)=>{const x=r.x+(i%col)*(w+g),y=r.y+Math.floor(i/col)*(h+g);return{x,y,w,h,fx:x+8,fy:y+h-46,fw:w-16,fh:42}}))}}
function pose3(l){$$('#poses .trap').forEach((t,i)=>{const r=l[i];if(!r)return;const e=t.querySelector('.rt'),w=Math.round(r.fw/3);if(e.dataset.w!=w){e.dataset.w=w;e.style.fontSize=corps(R?.e.q?.reps[i]||e.textContent.trim().slice(1),r.fw-(innerWidth>=720?68:r.fw<130?33:44),r.fh)+'px'}t.style.transform=`translate(${r.x.toFixed(1)}px,${r.y.toFixed(1)}px)`;t.style.width=r.w.toFixed(1)+'px';t.style.height=r.h.toFixed(1)+'px';const s=t.style;s.setProperty('--fx',(r.fx-r.x).toFixed(1)+'px');s.setProperty('--fw',r.fw.toFixed(1)+'px');s.setProperty('--fh',r.fh.toFixed(1)+'px')})}
addEventListener('resize',()=>{if($('#zone'))setTimeout(()=>{if(!$('#zone')||!R?.e.q)return;cadreZone();const p=D3();if(p&&p.tourne()&&!$('.trap.ouverte')){cadreZone(true);rec=[];peint(vuMises(),!!qui)}},80)});
// la plus grande taille de texte qui tient sur la façade, sans couper un mot
const corps=(t,w,h)=>{const mots=t.split(/[ -]/),long=Math.max(...mots.map(x=>x.length));let s=innerWidth<720?18:26;for(;s>12;s--){const car=s*.545;if(long*car>w)continue;let li=1,x=0;for(const m of mots){if(x&&(x+1+m.length)*car>w){li++;x=m.length}else x+=(x?1:0)+m.length}if(li*s*1.08<=h+2)break}return s};
const liasses=l=>{const t=Math.max(1,Math.ceil(somme(l)/1e6));return l.map(v=>Math.ceil(v/PAS/t))};
function peint(l,actif){const p=D3(),n=liasses(l);$$('#poses .trap').forEach((t,c)=>{const v=l[c]||0,x=t.querySelector('.mt'),mq=masque().includes(c);if(rec[c]!==v){rec[c]=v;if(p)p.argent(c,n[c]);else t.querySelector('.tas').innerHTML=[...Array(Math.ceil(n[c]/10))].map((_,i)=>`<i style="--l:${Math.min(10,n[c]-i*10)}"></i>`).join('')}
  const s=v?eur(v):'';if(x.textContent!=s)x.textContent=s;t.classList.toggle('plein',!!v);t.classList.toggle('masque',mq);t.querySelector('.moins').hidden=!actif||!v;t.querySelector('.pose').disabled=!actif||mq;
  const pc=moi?.prive?.public?.[c],z=t.querySelector('.pc');z.hidden=pc==null;if(pc!=null)z.textContent=pc+' %'})}
const vuMises=()=>{if(qui)return m;const d=mises();return R.e.q.reps.map((_,c)=>somme(monEquipe().filter(j=>d[j.id]).map(j=>d[j.id][c])))};

// ---------- placer son argent ----------
function tour(){
  const j=suivant();qui=j?j.id:null;if(!j){attente();return}
  const filet=quelle()=='sansfilet';m=R.e.q.reps.map(()=>0);pas=filet?1e9:j.argent>400000?100000:PAS;
  $('#tbas').innerHTML=`<div class="mise"><p id="pote" hidden></p>${filet?'':'<div class="bonus" id="bonus"></div>'}<div class="ligneb">${filet?'':`<div class="seg" id="pas">${[[PAS,'25K'],[100000,'100K'],[1e9,'Tout']].map(([v,t])=>`<button type="button" data-v="${v}" aria-pressed="${v==pas}">${t}</button>`).join('')}</div>`}<button class="btn" id="valide" disabled></button></div></div>`;cadreZone();
  if(!filet)$('#pas').onclick=x=>{const b=x.target.closest('button');if(!b)return;pas=+b.dataset.v;$$('#pas button').forEach(y=>y.setAttribute('aria-pressed',y==b));Son.bruit('lt-clic')};
  $('#valide').onclick=()=>valide();$$('.pose').forEach(b=>b.onclick=()=>pose(+b.dataset.c));$$('.moins').forEach(b=>b.onclick=()=>{const c=+b.dataset.c;m[c]=Math.max(0,m[c]-pas);Son.bruit('lt-retire');maj()});
  bonus();pote();maj()}
function refuse(c,t){const x=$$('.trap')[c];x.classList.remove('non');void x.offsetWidth;x.classList.add('non');vibre(60);toast(t)}
function pose(c){
  if(!qui)return;const filet=quelle()=='sansfilet';if(filet&&!m[c]&&somme(m))m=m.map(()=>0);const r=reste(),k=masque().length;
  if(!r)return refuse(c,'Tout est placé. Retire de l\'argent ailleurs avec −');
  if(!k&&!m[c]&&m.filter(x=>!x).length==1)return refuse(c,'Une trappe doit rester vide');
  m[c]+=Math.min(pas,r);Son.bruit('lt-pose',1);vibre(15);maj()}
function maj(){const j=J(qui),r=reste(),b=$('#valide');peint(m,true);b.disabled=!!r;b.textContent=r?`Encore ${eur(r)}`:'Valider';const nom=mesSieges().length>1?nomDe(j)+', ':'';
  info(r==j.argent?`${nom}${nom?'p':'P'}lace tes <b>${eur(j.argent)}</b>`:r?'L\'argent pas placé est perdu':'Tout est placé. Sûr de toi ?')}
function valide(force){
  if(!qui||envoi||(!force&&reste()))return;const s=qui,l=[...m];envoi=true;faites[s]=l;qui=null;Son.tais();Son.bruit('lt-impact',.55);vibre(30);
  act('miser',{siege:s,m:l,q:String(R.e.q.id)}).then(r=>{envoi=false;if(r.erreur)delete faites[s];if(R?.phase=='trappe_question')tour()});peint(l,false);const b=$('#valide');if(b)b.disabled=true}
// ---------- les bonus ----------
function bonus(){const z=$('#bonus');if(!z||!qui)return;const d=R.e.trappe.bonus?.[cle(J(qui))]||{},pr=moi?.prive||{},k=R.e.q.reps.length,s=JSON.stringify([d,pr.bouclier,k]);if(z.dataset.s==s)return;z.dataset.s=s;
  z.innerHTML=BONUS.map(([b,n,i])=>`<button type="button" data-k="${b}" class="${b=='bouclier'&&pr.bouclier?'actif':''}" ${d[b]&&!(b=='moitie'&&k<3)?'':'disabled'}><svg viewBox="0 0 24 24" aria-hidden="true">${i}</svg>${n}</button>`).join('');
  z.onclick=e=>{const b=e.target.closest('button');if(!b||b.disabled||!qui)return;$$('#bonus button').forEach(x=>x.disabled=true);z.dataset.s='';Son.bruit(b.dataset.k=='bouclier'?'lt-bouclier':'lt-bonus');vibre(40);act('bonus',{siege:qui,k:b.dataset.k,q:String(R.e.q.id)}).then(()=>{if(qui)bonus()})}}
function effetBonus(vieux){const d=R.e.trappe.dernier,v=vieux?.e.trappe?.dernier;if(!d||d.n!=R.e.trappe.n||v&&v.k==d.k&&v.s==d.s&&v.n==d.n)return;const eq=monEquipe().some(j=>cle(j)==cle(J(d.s))),nom=BONUS.find(b=>b[0]==d.k)[1];
  if(d.k=='temps')regleJauge();if(eq||ecran){Son.tais();dit(d.k=='moitie'&&R.e.q.reps.length==3?'moitie3':d.k)}if(!mien(d.s))toast(`${J(d.s).nom} utilise ${nom}`);if(eq&&!moi?.prive?.[d.k=='moitie'?'masque':d.k]&&d.k!='temps')rafraichit()}
function eteint(){const l=masque();if(!l.length)return;const p=D3();if(p)l.forEach(c=>p.masque(c));if(qui){let ch=false;l.forEach(c=>{if(m[c]){m[c]=0;ch=true}});l.forEach(c=>rec[c]=0);maj()}}
function pote(){const z=$('#pote');if(!z)return;const d=mises(),l=potes().filter(j=>j.vivant&&j.argent>0),t=l.map(j=>d[j.id]?`<b>${nomDe(j)}</b> a mis ${d[j.id].map((v,c)=>v?eur(v)+' sur '+'ABCD'[c]:'').filter(Boolean).join(', ')||'rien'}`:`<b>${nomDe(j)}</b> réfléchit…`).join('<br>');if(z.innerHTML!=t){const v=z.hidden;z.innerHTML=t;z.hidden=!t;if(v!=!t)cadreZone()}}
function majJeu(vieux){if(!$('.jeu'))return;effetBonus(vieux);const d=mises();if(potes().some(j=>R.e.repondu.includes(j.id)&&!d[j.id]))rafraichit();
  if(!!masque().length&&!$('.trap.masque'))eteint();if(qui){pote();bonus();peint(m,true)}else if(!envoi)suivant()?tour():attente()}
// les joueurs : leur argent, et qui a déjà validé
function rang(montant){let l=equipes();if(l.length==1)l=l[0].map(j=>[j]);if(l.length==1)return'';const som=u=>somme(u.map(montant)),vie=u=>u.some(j=>j.vivant),pret=u=>u.some(j=>R.e.repondu.includes(j.id))&&u.every(j=>!j.argent||j.parti||R.e.repondu.includes(j.id));l.sort((a,b)=>som(b)-som(a)||vie(b)-vie(a));
  return`<div class="riches">${l.slice(0,30).map(u=>`<div class="${vie(u)?'':'mort'} ${u.some(j=>mien(j.id))?'soi':''} ${pret(u)?'pret':''} ${u.length>1?'duo':''}"><span>${u.slice(0,3).map(j=>tete(j.p,j.vivant?'joie':'triste')).join('')}</span><b>${noms(u)}</b><small>${som(u)?eur(som(u)):'Tombé'}</small></div>`).join('')}${l.length>30?`<p>et ${l.length-30} autres</p>`:''}</div>`}
function bas(t){const z=$('#tbas');if(z&&z.dataset.h!=t){z.dataset.h=t;z.innerHTML=t;cadreZone()}}
function attente(){
  qui=null;const l=mesSieges(),v=R.e.j.filter(j=>j.vivant&&j.argent>0&&!j.parti),rien=l.length&&l.some(j=>j.vivant)&&!l.some(j=>j.argent>0),n=v.filter(j=>R.e.repondu.includes(j.id)).length;peint(vuMises(),false);
  info(l.length&&!l.some(j=>j.vivant)?'Tout est tombé pour toi. Regarde la suite !':rien?'Il ne reste qu\'un billet : ton équipe le joue pour vous !':n<v.length?`${n} joueur${n>1?'s':''} sur ${v.length} ${n>1?'ont':'a'} validé`:'C\'est validé !');bas(rang(j=>j.argent)+Tchat.reactions())}
// ---------- le temps ----------
const regleJauge=()=>{jauge={total:Math.max(5000,forme().s*1000),moi:mesSieges().some(j=>j.vivant)};tics=99};
function chrono(rest){const z=$('#sec');if(!z||!jauge||rest==null)return;const s=Math.max(0,Math.ceil(rest/1000));$('#temps u').style.transform=`scaleX(${Math.max(0,Math.min(1,rest/jauge.total))})`;
  if(s!=tics){tics=s;const u=s<=5&&s>0;z.textContent=s;$('.jeu').classList.toggle('urgent',u);if(u){Son.bruit('lt-tic');if(jauge.moi)vibre(20)}}}
const stopChrono=()=>{jauge=null;const j=$('.jeu');if(j){j.classList.remove('urgent');j.classList.add('fini')}};

// ---------- les étapes ----------
const surPlace=()=>$('.jeu')&&rendue.split('|')[1]==String(R.e.q.id);
const PHASES={
  trappe_intro(neuf){const f=forme();jauge=null;Son.musique('mur');document.body.dataset.f='intro';const p=D3();fond.k='intro';if(p){p.actif(true);p.intro()}avantFin=prog&&JSON.parse(JSON.stringify(prog));
    page(`<section class="intro"><header class="barre">${ico('menu','Menu','menu')}</header><div><p class="grosnom">${f.nom}</p><p class="million" id="million">0</p><ul><li>Place tout ton argent sur les réponses.</li><li>${quelle()=='sansfilet'?'Une seule trappe, tout dessus, à chaque question.':'Une trappe doit toujours rester vide.'}</li>${R.e.opt.equipe!='solo'?'<li>En équipe, chacun place sa part du million.</li>':''}</ul></div>${moi?.hote&&!ecran?'<button class="btn sec petit" id="passe">Passer</button>':''}</section>`);
    $('#menu').onclick=menu;if($('#passe'))$('#passe').onclick=e=>{e.currentTarget.remove();act('passer')};
    const t0=performance.now(),z=$('#million');(function g(t){if(!z.isConnected)return;const p=Math.min(1,Math.max(0,(t-t0)/1500));z.textContent=eur(Math.round(1e6*(1-(1-p)**3)/1000)*1000);if(p<1)requestAnimationFrame(g);else Son.bruit('lt-impact',.8)})(t0);if(neuf)setTimeout(()=>R?.phase=='trappe_intro'&&dit(quelle()),350)},
  trappe_question(neuf){
    const q=R.e.q,der=derniere();if(qid!=q.id){qid=q.id;faites={};envoi=false}Son.musique(der?'lt-final':'mur');Son.prepare(q.id);regleJauge();fond.k='jeu';D3()?.actif(true);plateau();tour();if(!moi?.prive&&mesSieges().length)rafraichit();
    if(neuf)dit(der?'derniere':R.e.trappe.n==1?'place':quelle()=='infini'&&R.e.trappe.n==11?'dix':null,Son.question(q.id))},
  trappe_suspense(neuf){
    if(!surPlace())plateau();stopChrono();attente();const l=vuMises().filter(Boolean).length,seul=equipes().length==1||mesSieges().length;info('Les trappes vont s\'ouvrir…');Son.tais();if(neuf){Son.bruit('lt-montee');dit(seul&&quelle()!='sansfilet'&&Math.random()<.45?(l==1?'tapis':l>1?'prudent':'suspense'):'suspense')}D3()?.tension(true);$('#poses').classList.add('tremble')},
  trappe_verdict(neuf){
    if(!surPlace())plateau();stopChrono();const E=R.e,t=E.trappe,b=E.bonne,deb=R.debut,p=D3(),vus=monEquipe().filter(j=>t.mises[j.id]),l=vus.length?vus:E.j.filter(j=>t.mises[j.id]),tot=E.q.reps.map((_,c)=>somme(l.map(j=>t.mises[j.id][c]))),nb=liasses(tot);
    peint(tot,false);bas(rang(j=>j.avant&&t.mises[j.id]?j.avant:j.argent)+Tchat.reactions());p?.tension(true);
    const ordre=tot.map((_,c)=>c).filter(c=>c!=b).sort((x,y)=>tot[x]-tot[y]||x-y),ok=()=>$('.jeu')&&R?.debut==deb&&R.phase=='trappe_verdict',sauve=(t.sauves||[]).some(k=>vus.some(j=>cle(j)==k));
    const ouvre=c=>{const x=$$('.trap')[c];if(!x)return;x.classList.add('ouverte');p?.ouvre(c,!!tot[c]);if(!neuf)return;Son.bruit(tot[c]?'lt-chute':'lt-clac',tot[c]?1:.75);vibre(tot[c]?[80,40,160]:40);if(tot[c]){x.querySelector('.mt').textContent='− '+eur(tot[c]);setTimeout(()=>ok()&&p?.revient(),1000)}};
    const bout=()=>{$('#poses').classList.remove('tremble');$$('.trap')[b].classList.add('sauve');p?.revient();p?.sauve(b);bas(rang(j=>j.argent)+Tchat.reactions());const garde=somme(l.map(j=>j.argent)),av=somme(l.map(j=>j.avant)),a=vus.length;
      if(sauve){p?p.remonte(b,liasses([garde])[0]):0;$$('.trap')[b].querySelector('.mt').textContent=eur(garde)}
      if(neuf){Son.bruit(sauve?'lt-bouclier':garde?'lt-bon':'lt-perdu');if(a)vibre(garde?[40,30,40]:300);dit(sauve?'sauve':garde==av?'bon':garde?'moyen':'perdu',garde?null:'rep',garde?null:Son.question(E.q.id,1))}
      $('.jeu').dataset.v=garde?'bon':'perdu';info(!a?`C'était : ${esc(E.q.reps[b])}`:sauve?`Le bouclier rattrape tout : <b>${eur(garde)}</b>`:!garde?'Tout est tombé !':garde==av?`Rien n'est tombé : <b>${eur(garde)}</b>`:`Il ${vus.length>1?'vous':'te'} reste <b>${eur(garde)}</b>`)};
    if(Reseau.heure()-deb>2400){neuf=false;ordre.forEach(ouvre);bout();return}
    ordre.forEach((c,k)=>setTimeout(()=>ok()&&ouvre(c),900+k*1100));setTimeout(()=>ok()&&bout(),1050+ordre.length*1100)},
  fin(neuf){
    jauge=null;const E=R.e,g=J(E.gagnant),f=forme(),k=quelle(),chef=moi?.hote&&!ecran,u=E.j.filter(j=>cle(j)==cle(g)),so=l=>somme(l.map(j=>j.argent)),seul=equipes().length==1,moiU=u.some(j=>mien(j.id)),gagne=so(u),rien=!gagne,plus=u.length>1,ok=Math.max(...u.map(j=>j.bonnes||0)),p=D3();document.body.dataset.f='fin';fond.k='fin';
    if(p){p.actif(true);p.fin(rien?0:Math.max(1,Math.round(gagne/PAS)))}Son.musique(null);Son.bruit(rien?'lt-perdu':'lt-gagne');if(!rien)vibre([80,40,80,40,240]);
    const tb=l=>Math.max(...l.map(j=>j.tombe_a||0))||99,cl=[u,...equipes().filter(l=>cle(l[0])!=cle(g)).sort((a,b)=>so(b)-so(a)||tb(b)-tb(a))];
    const titre=seul&&f.manche?(k=='sansfilet'&&!rien?'Sans faute !':'Tu as tenu'):rien?(seul?'Tout est tombé !':`Tout est tombé, mais ${noms(u)} ${plus&&u.length<4?'ont':'a'} tenu le plus longtemps`):`${seul&&moiU?(plus?'Vous repartez':'Tu repars'):noms(u)+(plus&&u.length<4?' repartent':' repart')} avec`,gros=seul&&f.manche?pl(ok,'question'):rien?'':eur(gagne);
    page(`<section class="final"><header class="barre">${ico('menu','Menu','menu')}${seulIci?'':Tchat.bouton(ecran)}<div class="etape"><b>${f.nom}</b></div></header><div class="scene">${seul?'':`<div class="vedette">${u.slice(0,3).map(j=>tete({...j.p,extra:rien?j.p.extra:'couronne'},rien?'triste':'joie')).join('')}</div>`}<h1>${titre}</h1>${gros?`<p class="million" id="gros">${gros}</p>`:''}${seul?'<div id="bilan"></div>':''}</div>${seul?'':`<ol class="rangs">${cl.slice(0,20).map((l,i)=>`<li class="${i?'':'p1'} ${l.some(j=>mien(j.id))?'soi':''}"><span>${i+1}</span>${tete(l[0].p,i?'stress':'joie')}<b>${noms(l)}</b><strong>${so(l)?eur(so(l)):'Tombé à la '+(tb(l)==99?1:tb(l))}</strong></li>`).join('')}</ol><div id="bilan"></div>`}<div class="vide3 ${seul?'':'court'}"></div><div class="bas">${chef?`<button class="btn" id="encore">Rejouer</button><button class="btn sec" id="autre">${seulIci?'Modes':'Salon'}</button>`:ecran?'':'<p class="patiente"><i></i>L\'hôte peut relancer une partie</p>'}${ecran?'':`<button class="rond" id="part" aria-label="Partager mon résultat">${svg('partage')}</button>`}</div></section>`);
    $('#menu').onclick=menu;if(chef){$('#encore').onclick=()=>occupe($('#encore'),async()=>{const n=E.j.filter(j=>!j.parti).length;await act('rejouer');if(seulIci||n==E.j.length)await act('lancer')});$('#autre').onclick=()=>{if(seulIci){quitte();modes()}else act('rejouer')}}
    const mj=mesSieges()[0];if($('#part'))$('#part').onclick=async()=>{const s=!mj?`Une partie de La Trappe`:f.manche?`J'ai tenu ${pl(mj.bonnes||0,'question')} à La Trappe (${f.nom}).`:mj.argent?`J'ai gardé ${eur(mj.argent)} à La Trappe (${f.nom}).`:`J'ai tout perdu à La Trappe (${f.nom}).`,d={title:'La Trappe',text:s+' Tu fais mieux ?',url:location.origin+location.pathname};if(navigator.share)try{await navigator.share(d)}catch{}else try{await navigator.clipboard.writeText(d.text+' '+d.url);toast('Résultat copié !')}catch{toast(d.url)}};
    if(neuf)setTimeout(()=>{if(R?.phase!='fin')return;dit(rien?'rien':gagne==1e6&&!f.manche?'million':'fin');Son.musique('lt-menu')},1700);
    if(ecran||!mj)return;const av=avantFin;relitProg().then(n=>{const z=$('#bilan');if(!z||!n)return;const g=av?n.xp-av.xp:0,a=niveauDe(av?av.xp:n.xp),b=niveauDe(n.xp),r=n.records[k],vr=av?.records[k]?.m||0,nt=TROPHEES.filter(t=>n.trophees.includes(t[0])&&av&&!av.trophees.includes(t[0]));
      z.innerHTML=`${r&&av&&r.m>vr?'<p class="record">Nouveau record !</p>':r?`<p class="petit">Ton record : ${score(k,r.m)}</p>`:''}<div class="xp"><i style="width:${(n.xp-seuil(b))/(seuil(b+1)-seuil(b))*100}%"></i></div><p class="petit">${b>a?`<b>Niveau ${b} !</b> ${grade(b)}`:`Niveau ${b}, ${grade(b)}`}${g>0?`, +${g} points`:''}</p>${nt.map(t=>`<div class="gagne">${badge(t,true)}<span><b>${t[2]}</b>${t[3]}</span></div>`).join('')}`;
      if(nt.length&&neuf)setTimeout(()=>{if(R?.phase=='fin'){Son.bruit('lt-bonus');if(rien)dit('trophee')}},4200)})}
};

// ---------- démarrage ----------
document.addEventListener('pointerdown',()=>Son.demarre(),{once:true});
let VOIX={};
const charge=(u,n=3)=>Promise.race([fetch(u).then(r=>{if(!r.ok)throw r.status;return r.json()}),attend(20000).then(()=>{throw'lent'})]).catch(e=>{if(n<2)throw e;return charge(u,n-1)});
(async()=>{
  const s=new URLSearchParams(location.search),c=(s.get('c')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);
  try{const [t,v,p]=await Promise.all([charge('data/latrappe.json'),charge('data/voix3.json'),jeton?Reseau.appel('profil_lire',{p_jeton:jeton}):null,relitProg()]);VOIX=t;Son.banque(v);
    if(p?.profil)profil=p.profil;else if(p?.erreur=='session'){jeton=null;ecrire('jeton',null)}
    if(c.length==5){history.replaceState(null,'',location.pathname);if(s.get('d')&&(profil||s.get('tv')))entre(c,!!s.get('tv'));else demandeCode(false,c)}else accueil();lisLigne()}
  catch(e){console.error(e);const z=$('.chargement');if(z)z.textContent='Le chargement a échoué. Vérifie ta connexion puis recharge la page.'}
})();
})();
