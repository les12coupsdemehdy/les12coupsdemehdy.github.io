// CALIPSO (ex-ZIGU) : l'affichage et les gestes. Règles : calipso-moteur.js. Sons : calipso-son.js. 3D : lib/calipso3d.js. Serveur : serveur/12_zigu.sql puis 14_calipso.sql.
// Les clés de stockage gardent leur ancien nom, pour que personne ne perde ses scores.
{(()=>{
const M=Moteur,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],app=$('#app'),voile=$('#voile');
const net=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),attend=ms=>new Promise(f=>setTimeout(f,ms)),calme=matchMedia('(prefers-reduced-motion:reduce)').matches;
const lire=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}},ecrire=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch{}};
const vibre=v=>{try{navigator.vibrate?.(v)}catch{}},bruit=n=>Audio_.bruit(n);
const D3=()=>window.Table3D&&Table3D.ok()?Table3D:null;let etat3d=0; // 0 pas chargée, 1 en route, 2 prête, -1 impossible
function charge3d(){if(etat3d||calme&&!location.search.includes('3d')||location.search.includes('2d'))return;etat3d=1;const s=document.createElement('script');s.src='lib/calipso3d.js?v=1';s.onload=()=>{(document.fonts&&document.fonts.load?Promise.race([document.fonts.load('800 40px Montserrat','0123456789'),attend(2500)]):Promise.resolve()).catch(()=>{}).then(()=>{etat3d=window.Table3D?2:-1;pose3d()})};s.onerror=()=>{etat3d=0};document.head.append(s)}
const pose3d=()=>{if(etat3d==2&&$('.table,.vitrine'))Table3D.monte()},range3d=()=>{if(window.Table3D)Table3D.range()};
// ---------- dessins ----------
const IC={menu:'<path d="M4 7h16M4 12h16M4 17h16"/>',retour:'<path d="M15 5l-7 7 7 7"/>',son:'<path d="M4 9v6h4l5 4V5L8 9ZM16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11"/>',plus:'<path d="M12 5v14M5 12h14"/>',croix:'<path d="M6 6l12 12M18 6L6 18"/>',jeux:'<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'};
const ico=(n,l,id)=>`<button type="button" class="rond" id="${id}" aria-label="${l}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[n]}</svg></button>`;
const ETOILE='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1l3.1 7.2 7.8.7-5.9 5.2 1.8 7.6L12 17.7l-6.8 4 1.8-7.6L1.1 8.9l7.8-.7z"/></svg>';
const MARCHES='<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M22 74h56l9-41-20 16L50 22 33 49 13 33zM22 86h56"/></svg>';
const MOT='<h1 class="mot"><img src="img/calipso-logo.webp" alt="CALIPSO" width="1100" height="503"></h1>';
// un signe par couleur, pour ceux qui les distinguent mal
const SIGNE=['<path d="M2 8h6V2h4v6h6v4h-6v6H8v-6H2z"/>','<path d="M10 1l9 9-9 9-9-9z"/>','<circle cx="10" cy="10" r="8.5"/>','<path d="M10 2l9 16H1z"/>','<path d="M2 2h16v16H2z"/>'],COULEURS=['violet','rose','jaune','vert','bleu'];
const sorte=v=>`f${M.couleur(v)} ${M.ETOILES[v]?'et':''}`,face=v=>`<i><svg viewBox="0 0 20 20" aria-hidden="true">${SIGNE[M.couleur(v)]}</svg></i><b>${v}</b>${M.ETOILES[v]?`<em>${ETOILE.repeat(M.ETOILES[v])}</em>`:''}`;
const dite=v=>`${v}, ${COULEURS[M.couleur(v)]}${M.ETOILES[v]?`, ${M.ETOILES[v]} étoile${M.ETOILES[v]>1?'s':''}`:''}`;
const carte=(v,at='',cl='')=>v?`<button type="button" class="k ${sorte(v)} ${cl}" aria-label="${dite(v)}" data-v="${v}" ${at}>${face(v)}</button>`:`<button type="button" class="k dos ${cl}" aria-label="Carte cachée" ${at}>${MARCHES}</button>`;
const cetoile=et=>`<button type="button" class="k star ${et?'':'parti'}" disabled aria-label="${et?'Carte étoile gardée, 3 points':'Carte étoile échangée'}">${ETOILE}</button>`;
const mini=(s,et)=>`<div class="mini" aria-hidden="true"><div><u data-m="e" class="${et?'e':'parti'}"></u></div>${M.RANGS.map(l=>`<div>${l.map(p=>`<u data-m="${p}" class="${s[p]?'v f'+M.couleur(s[p]):''}"></u>`).join('')}</div>`).join('')}</div>`;
// ---------- état ----------
let reg={musique:true,sons:true,volume:.5,...lire('zigu-reglages',{})},stats=lire('zigu-stats',{ia:{},ligne:[0,0]}),histo=lire('zigu-histoire',[]);
let G=null; // la partie affichée : {mode:'ia'|'local'|'ligne', e, sec, id, code, moi, choisi, occupe, vue}
Audio_.regle(reg);
const page=(h,c='')=>{range3d();document.body.dataset.v=c||(h.includes('titrefin')?'fin':'page');app.innerHTML=h;app.className=c;scrollTo(0,0)},ferme=()=>{voile.hidden=true;voile.innerHTML=''};
const fenetre=h=>{voile.innerHTML=`<div class="fen" role="dialog" aria-modal="true">${h}</div>`;voile.hidden=false};voile.onclick=e=>{if(e.target==voile)ferme()};
const toast=t=>{$$('.toast').forEach(x=>x.remove());const d=document.createElement('div');d.className='toast';d.setAttribute('role','status');d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),2600)};
document.addEventListener('click',e=>{const b=e.target.closest('button');if(b&&!b.classList.contains('k'))bruit('clic')});
const seg=(id,v,l)=>`<div class="seg" id="${id}" role="group">${l.map(([k,t])=>`<button type="button" data-v="${k}" aria-pressed="${k==v}">${t}</button>`).join('')}</div>`;
const surSeg=(id,f)=>$$(`#${id} button`).forEach(b=>b.onclick=()=>{$$(`#${id} button`).forEach(x=>x.setAttribute('aria-pressed',x==b));f(b.dataset.v)});
const coche=(id,v,t,s)=>`<button type="button" class="coche" id="${id}" role="switch" aria-checked="${!!v}"><span>${t}${s?`<small>${s}</small>`:''}</span><i></i></button>`;
const surCoche=(id,f)=>{const b=$('#'+id);if(b)b.onclick=()=>{const v=b.getAttribute('aria-checked')!='true';b.setAttribute('aria-checked',v);f(v)}};
const entete=(t,id='ret')=>`<header class="haut">${ico('retour','Retour',id)}<span>${t}</span></header>`;
const variantes=o=>coche('variante',o.variante,'Bonus pair ou impair','+1 point par carte si une ligne n\'a que des nombres pairs, ou que des impairs')+coche('tournoi',o.tournoi,'Tournoi en 4 manches','Les scores s\'additionnent, le sens change à chaque manche');

// ---------- accueil ----------
function accueil(){
  arrete();const s=lire('zigu-partie',null),d=lire('zigu-dernier',null),revanche=d&&Date.now()-d.t<7200000;Audio_.musique('menu');charge3d();
  page(`<header class="haut">${ico('jeux','Changer de jeu','jeux')}<button id="cpt-b"></button>${ico('son','Musique et sons','son')}</header>${MOT}<p class="slogan">Bâtis ta pyramide <b>de cartes</b></p><div class="scene"><img src="img/calipso-heros.webp" alt="" width="1000" height="1080"></div>
  <div class="menu"><div class="pile"><button class="btn terre jouer" id="jouer">Jouer</button>${s?`<button class="btn" id="reprend">Reprendre la partie<small>${net(s.e.j.map(j=>j.nom).join(', '))}</small></button>`:revanche?`<button class="btn" id="revanche">Revanche en ligne<small>avec ${net(d.noms.join(', '))}</small></button>`:''}</div>
  <div class="bas"><button class="lien" id="regles">Les règles</button><button class="lien" id="scores">Scores et classement</button></div></div>`,'accueil');
  Compte.bouton($('#cpt-b'));$('#jeux').onclick=()=>location.href='jeux.html';$('#son').onclick=reglages;$('#regles').onclick=regles;$('#scores').onclick=()=>scores('moi');
  $('#jouer').onclick=()=>{fenetre(`<h2>Tu joues comment ?</h2><button class="btn terre" id="ia">Contre l'ordi</button><button class="btn" id="ligne">En ligne avec un ami</button><button class="btn" id="local">À plusieurs sur ce téléphone</button>`);const f=(q,g)=>$(q).onclick=()=>{ferme();g()};f('#ia',prepareIA);f('#local',prepareLocal);f('#ligne',()=>ligneAccueil())};
  if(s)$('#reprend').onclick=()=>{G={...s,choisi:null,occupe:false};lance()};
  if($('#revanche'))$('#revanche').onclick=async e=>{const b=e.currentTarget,p=passage;b.disabled=true;const r=await Reseau.appel('zg_rejoindre',{p_jeton:jeton(),p_code:d.code});if(p!=passage)return;if(r.erreur){if(r.erreur=='reseau'){b.disabled=false;return toast('Connexion perdue. Réessaie.')}ecrire('zigu-dernier',null);b.remove();return toast(/commencé/.test(r.erreur)?'Ils ont relancé sans toi. Crée une nouvelle partie.':'Cette partie n\'existe plus.')}entre(r)};
}
function reglages(){fenetre(`<h2>Musique et sons</h2>${coche('moi',MaMusique.jeu,MaMusique.TITRE,MaMusique.NOTE)}<div id="gmus"${MaMusique.jeu?'':' hidden'}><label><span class="etiq">Volume de la musique</span><input type="range" id="vol" min="0" max="100" value="${Math.round(reg.volume*100)}"></label></div>${coche('so',reg.sons,'Sons du jeu')}<button class="btn" id="ok">Fermer</button>`);
  const maj=r=>{reg={...reg,...r};ecrire('zigu-reglages',reg);Audio_.regle(reg)};surCoche('moi',v=>{MaMusique.regle(v);$('#gmus').hidden=!v});surCoche('so',v=>maj({sons:v}));$('#vol').oninput=e=>maj({volume:e.target.value/100});$('#ok').onclick=ferme}
function regles(){const l=(v,t)=>`<div class="demo">${v.map(x=>`<span class="k ${sorte(x)}">${face(x)}</span>`).join('')}<b class="r">${t}</b></div>`;
  page(`${entete('Les règles')}<section class="page"><h2>Range tes nombres du plus petit au plus grand</h2><div class="bloc regle"><h3>Ton tour</h3><p>Prends une des deux cartes du centre et pose-la à la place d'une carte cachée de ta pyramide. La carte cachée se retourne et va au centre, pour le joueur suivant.</p><p>Une carte posée ne bouge plus.</p></div>
  <div class="bloc regle"><h3>Les points</h3><p>Seules les lignes qui montent de gauche à droite comptent.</p>${l([4,23,57],'1 point par carte : 3')}${l([13,43,88],'Une seule couleur, 2 par carte : 6')}${l([12,30,72],'3, plus 3 étoiles : 6')}${l([50,11,33],'Pas dans l\'ordre : 0')}</div>
  <div class="bloc regle"><h3>La carte étoile</h3><p>Elle est posée tout en haut de ta pyramide et vaut 3 points. Quand toutes les cartes sont retournées, chacun choisit : garder sa carte étoile, ou l'échanger contre une dernière carte tirée au hasard. Cette carte peut remplacer n'importe laquelle des tiennes, ou être jetée.</p><p>Le plus de points gagne. À égalité, c'est celui qui a le plus d'étoiles sur ses cartes.</p></div>
  <div class="bloc regle"><h3>Le jeu</h3><p>90 cartes de 1 à 90, en 5 couleurs selon le dernier chiffre : les nombres qui finissent par 3 ou 8 sont verts, par exemple.</p></div><button class="btn terre" id="go">Jouer contre l'ordi</button></section>`);$('#ret').onclick=accueil;$('#go').onclick=()=>prepareIA()}

// ---------- préparer une partie sur ce téléphone ----------
const NOMS=['Rocco','Zoé','Malik','Inès','Gus'];
function prepareIA(){const o=lire('zigu-ia',{niveau:'normal',nb:'1',variante:false,tournoi:false,nom:''}),garde=()=>ecrire('zigu-ia',o);
  page(`${entete('Contre l\'ordi')}<section class="page"><div class="bloc pile"><label><span class="etiq">Ton prénom</span><input class="champ" id="nom" maxlength="14" autocomplete="off" value="${net(o.nom)}" placeholder="Toi"></label><div><span class="etiq">Niveau</span>${seg('niveau',o.niveau,Object.entries(M.NIVEAUX))}</div><div><span class="etiq">Adversaires</span>${seg('nb',o.nb,['1','2','3','4','5'].map(x=>[x,x]))}</div></div><div class="bloc">${variantes(o)}</div><button class="btn terre" id="go">C'est parti</button></section>`);
  $('#ret').onclick=accueil;['niveau','nb'].forEach(k=>surSeg(k,v=>{o[k]=v;garde()}));['variante','tournoi'].forEach(k=>surCoche(k,v=>{o[k]=v;garde()}));$('#nom').oninput=e=>{o.nom=e.target.value;garde()};
  $('#go').onclick=()=>demarre('ia',[{nom:o.nom.trim()||'Toi'},...NOMS.slice(0,+o.nb).map(nom=>({nom,bot:o.niveau}))],o)}
function prepareLocal(){const o=lire('zigu-local',{noms:['',''],variante:false,tournoi:false});const garde=()=>ecrire('zigu-local',o);
  (function dessine(){page(`${entete('Sur ce téléphone')}<section class="page"><div class="bloc pile"><span class="etiq" style="margin:0">Qui joue ?</span><div class="noms">${o.noms.map((n,i)=>`<div><input class="champ" maxlength="14" autocomplete="off" aria-label="Joueur ${i+1}" value="${net(n)}" placeholder="Joueur ${i+1}">${o.noms.length>2?ico('croix','Retirer le joueur '+(i+1),'x'+i):''}</div>`).join('')}</div>${o.noms.length<6?'<button class="btn" id="plus">Ajouter un joueur</button>':''}</div><div class="bloc">${variantes(o)}</div><button class="btn terre" id="go">C'est parti</button></section>`);
    $('#ret').onclick=accueil;$$('.noms input').forEach((x,i)=>x.oninput=()=>{o.noms[i]=x.value;garde()});o.noms.forEach((_,i)=>{if($('#x'+i))$('#x'+i).onclick=()=>{o.noms.splice(i,1);garde();dessine()}});if($('#plus'))$('#plus').onclick=()=>{o.noms.push('');garde();dessine();$$('.noms input').pop().focus()};['variante','tournoi'].forEach(k=>surCoche(k,v=>{o[k]=v;garde()}));
    $('#go').onclick=()=>demarre('local',o.noms.map((n,i)=>({nom:n.trim()||'Joueur '+(i+1)})),o)})()}
function demarre(mode,joueurs,opt){const p=M.creer(joueurs,opt);G={mode,...p,id:Date.now(),joueurs,opt:{variante:!!opt.variante,tournoi:!!opt.tournoi},niveau:opt.niveau||null};sauve();lance()}
const sauve=()=>{if(G&&G.mode!='ligne')ecrire('zigu-partie',G.e.phase=='fin'?null:{mode:G.mode,e:G.e,sec:G.sec,id:G.id,joueurs:G.joueurs,opt:G.opt,niveau:G.niveau})};

// ---------- la table ----------
let passage=0; // change dès qu'on quitte ou qu'on change de partie : les attentes en cours s'arrêtent
function arrete(){passage++;file.length=0;range3d();clearInterval(battement);Reseau.coupe();Parole.fin();G=null;ferme();$$('.vol').forEach(x=>x.remove())}
const humain=i=>G.mode=='ligne'?i===G.moi:!G.e.j[i].bot;
const aMoi=()=>/^(jeu|etoile|derniere)$/.test(G.e.phase)&&humain(G.e.tour);
function lance(){passage++;ferme();G.vue=G.mode=='ligne'?(G.moi??0):G.mode=='ia'?0:G.e.j[G.e.tour].bot?0:G.e.tour;Audio_.musique('jeu');charge3d();dessine();suite()}
function zig(j,o={}){return`<div class="zig ${o.cl||''}"><div class="marche ${j.et?'ok':'parti'}" data-r="-1">${cetoile(j.et)}${j.et?'<span class="pts" aria-label="3 points">+3</span>':''}</div>${M.RANGS.map((l,r)=>{const x=M.ligne(j.s,r,G&&G.e.opt.variante);return`<div class="marche ${x.etat} ${x.unie?'unie':''}" data-r="${r}">${l.map(p=>carte(j.s[p],`data-q="${p}" `+(o.actif?`data-p="${p}"`:'disabled'))).join('')}${x.etat=='encours'?'':`<span class="pts" aria-label="${x.pts} points">${x.etat=='ok'?'+'+x.pts:'0'}</span>`}</div>`}).join('')}</div>`}
function phrase(){const e=G.e,j=e.j[e.tour],m=aMoi(),n=net(j.nom),toi=G.mode=='local'?n+', ':'';
  if(e.phase=='jeu')return m?(G.choisi==null?(toi?toi+'choisis une carte':'À toi, choisis une carte'):`Pose le ${e.centre[G.choisi]} dans ta pyramide`):n+(j.bot?' réfléchit…':' joue…');
  if(e.phase=='etoile')return m?(toi||'')+(toi?'que fais-tu de ta carte étoile ?':'Que fais-tu de ta carte étoile ?'):n+' hésite avec sa carte étoile…';
  if(e.phase=='derniere')return m?`Pose le ${e.main} ou jette-le`:`${n} a tiré le ${e.main}`;return''}
function centre(){const e=G.e,m=aMoi()&&!G.occupe;
  if(e.phase=='jeu')return e.centre.map((v,c)=>carte(v,`data-c="${c}" ${m?'':'disabled'} aria-pressed="${G.choisi==c}"`,G.choisi==c?'pris':'')).join('');
  if(e.phase=='etoile')return aMoi()?`<button class="btn" id="garde" ${m?'':'disabled'}>Garder l'étoile<small>+3 points</small></button><button class="btn terre" id="tire" ${m?'':'disabled'}>L'échanger<small>contre une carte</small></button>`:carte(0,'disabled');
  if(e.phase=='derniere')return carte(e.main,'disabled data-main')+(aMoi()?`<button class="btn" id="jette" ${m?'':'disabled'}>Jeter la carte</button>`:'');return''}
// une carte tenue au doigt ne reste jamais à l'écran quand la table change
function lache(){const t=$$('.k.tenue');if(!t.length)return;t.forEach(x=>x.remove());if(window.Table3D)Table3D.doigte(null)}
function dessine(){lache();const e=G.e,me=G.vue,j=e.j[me],actif=aMoi()&&e.tour==me&&!G.occupe,anc=$('.rivaux'),glisse=anc?anc.scrollLeft:0;
  const autres=e.j.map((_,i)=>i).filter(i=>i!=me).sort((a,b)=>((a-me+99*e.j.length)*e.sens%e.j.length+e.j.length)%e.j.length-((b-me+99*e.j.length)*e.sens%e.j.length+e.j.length)%e.j.length);
  app.className='';app.innerHTML=`<section class="table"><header class="haut">${ico('menu','Menu','menu')}<span class="score"><i>${net(j.nom)}</i><b>${j.total+M.points(j,e.opt.variante).total}</b><small>points${e.opt.tournoi?`, manche ${e.manche}`:''}</small></span>${ico('son','Musique et sons','son')}</header>
  <div class="rivaux">${autres.map(i=>{const x=e.j[i],p=M.points(x,e.opt.variante);return`<button type="button" class="rival ${i==e.tour?'actif':''} ${x.parti?'parti':''}" data-j="${i}" aria-label="Voir la pyramide de ${net(x.nom)}">${mini(x.s,x.et)}<span><b>${net(x.nom)}</b><small>${x.parti?'Parti':x.total+p.total+' pts'}</small></span></button>`}).join('')}</div>
  <p class="dit" role="status"><span>${phrase()}</span><span class="sec" id="sec" hidden></span></p><div class="centre">${centre()}</div>${zig(j,{actif,cl:actif?(e.phase=='jeu'&&G.choisi!=null?'vise':e.phase=='derniere'?'change':''):''})}</section>`;
  if(anc)$('.rivaux').scrollLeft=glisse;brancheTable();document.body.dataset.v='table';pose3d()}
function brancheTable(){const e=G.e;$('#menu').onclick=menu;$('#son').onclick=reglages;
  $$('.rival').forEach(b=>b.onclick=()=>{const x=e.j[+b.dataset.j];fenetre(`<h2>${net(x.nom)}</h2>${zig(x)}<button class="btn" id="ok">Fermer</button>`);$('#ok').onclick=ferme});
  $$('.centre [data-c]').forEach(b=>{b.onclick=()=>choisir(+b.dataset.c);tire(b)});
  $$('.table>.zig [data-p]').forEach(b=>b.onclick=()=>touche(+b.dataset.p));
  if($('#garde'))$('#garde').onclick=()=>coup({a:'garder'});if($('#tire'))$('#tire').onclick=()=>coup({a:'tirer'});if($('#jette'))$('#jette').onclick=()=>coup({a:'finir',p:null});tictac()}
function choisir(c){if(!aMoi()||G.occupe)return;G.choisi=G.choisi==c?null:c;bruit('prend');dessine()}
function touche(p){const e=G.e;if(!aMoi()||G.occupe)return;
  if(e.phase=='derniere')return coup({a:'finir',p});
  if(e.phase!='jeu')return;if(e.j[e.tour].s[p]){bruit('refus');return toast('Une carte posée ne bouge plus.')}
  if(G.choisi==null){bruit('refus');$$('.centre .k').forEach(k=>{k.classList.remove('secoue');void k.offsetWidth;k.classList.add('secoue')});return}
  coup({a:'poser',c:G.choisi,p})}
// glisser une carte du centre jusqu'à sa place
function tire(b){let d=null;b.onpointerdown=ev=>{if(!aMoi()||G.occupe||ev.button)return;const r=b.getBoundingClientRect();d={x:ev.clientX,y:ev.clientY,r,v:null,c:+b.dataset.c};try{b.setPointerCapture(ev.pointerId)}catch{}};
  const sous=ev=>{const x=document.elementFromPoint(ev.clientX,ev.clientY);return x&&x.closest('.table>.zig .k.dos')};
  b.onpointermove=ev=>{if(!d)return;const dx=ev.clientX-d.x,dy=ev.clientY-d.y;if(!d.v){if(Math.hypot(dx,dy)<9)return;d.v=b.cloneNode(true);d.v.className='k vol tenue '+sorte(G.e.centre[d.c]);d.v.style.width=d.v.style.height=d.r.width+'px';d.v.style.setProperty('--k',d.r.width+'px');document.body.append(d.v);b.style.opacity=.25;if(D3())d.v.style.opacity=0;bruit('prend')}
    if(D3())D3().doigte(G.e.centre[d.c],ev.clientX,ev.clientY,d.r.width);
    d.v.style.transform=`translate(${d.r.left+dx}px,${d.r.top+dy}px) scale(1.05)`;const s=sous(ev);$$('.survol').forEach(k=>k!=s&&k.classList.remove('survol'));if(s)s.classList.add('survol')};
  const fin=ev=>{if(!d)return;const z=d;d=null;if(!z.v)return;const s=ev.type=='pointerup'&&sous(ev);const r=z.v.getBoundingClientRect();z.v.remove();b.style.opacity='';if(window.Table3D)Table3D.doigte(null);$$('.survol').forEach(k=>k.classList.remove('survol'));b.onclick=e=>{e.stopPropagation();b.onclick=()=>choisir(z.c)};setTimeout(()=>{b.onclick=()=>choisir(z.c)},60);
    if(s){G.choisi=z.c;coup({a:'poser',c:z.c,p:+s.dataset.p},r)}};b.onpointerup=fin;b.onpointercancel=fin}

// ---------- jouer un coup, puis l'animer ----------
async function coup(o,de){if(G.occupe)return;G.occupe=true;const g=G,p=passage;
  if(G.mode=='ligne'){const r=await Reseau.appel('zg_action',{p_jeton:jeton(),p_code:G.code,p_quoi:o.a,p_a:{c:o.c,p:o.p??null}});if(p!=passage)return;G.occupe=false;if(r.erreur){toast(r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur);dessine();return}return recoit(r,de)}
  const av=photo();const e=JSON.parse(JSON.stringify(G.e));if(!M.applique(G.e,G.sec,o)){G.occupe=false;return dessine()}sauve();try{await anime(av,e,de)}catch(x){console.warn(x)}if(g!=G)return;G.occupe=false;if(p!=passage)return;suite()}
// positions des cartes avant le coup
function photo(){const r={c:$$('.centre .k').map(x=>x.getBoundingClientRect()),p:{},m:{}};$$('.table>.zig [data-q]').forEach((x,i)=>r.p[i]=x.getBoundingClientRect());r.et=($('.table>.zig .star')||app).getBoundingClientRect();$$('.rival').forEach(b=>{const l=r.m[b.dataset.j]={};b.querySelectorAll('u').forEach(u=>l[u.dataset.m]=u.getBoundingClientRect())});return r}
const place=(ph,j,p)=>j==G.vue?ph.p[p]:ph.m[j]&&ph.m[j][p];
// une carte qui vole de a vers b ; si "cachee", elle se retourne en route
function vole(v,a,b,duree,cachee,el,de=0){if(!a||!b||!a.width||!b.width||calme&&!D3())return Promise.resolve();bruit('vole');if(D3())return D3().vole(cachee?de:v,v,a,b,duree*1.15,el,()=>bruit('retourne'));const d=document.createElement('div');d.className='k vol '+(cachee?de?'star':'dos':sorte(v));d.innerHTML=cachee?de?ETOILE:MARCHES:face(v);const W=Math.max(a.width,b.width);d.style.width=d.style.height=W+'px';d.style.setProperty('--k',W+'px');document.body.append(d);if(el)el.style.visibility='hidden';
  const t=(r,x,s)=>`translate(${r.left+(r.width-r.width*x)/2}px,${r.top}px) scale(${r.width/W*x},${r.width/W*s})`,mi={left:(a.left+b.left)/2+(a.width-b.width)/4,top:Math.min(a.top,b.top)+Math.abs(a.top-b.top)*.4,width:(a.width+b.width)/2*1.12};
  if(cachee)setTimeout(()=>{d.className='k vol '+sorte(v);d.innerHTML=face(v);bruit('retourne')},duree/2);
  const fin=()=>{d.remove();if(el)el.style.visibility=''};
  if(!d.animate)return attend(duree).then(fin);
  const an=d.animate(cachee?[{transform:t(a,1,1)},{transform:t(mi,.04,1),offset:.5},{transform:t(b,1,1)}]:[{transform:t(a,1,1)},{transform:t(mi,1,1),offset:.55},{transform:t(b,1,1)}],{duration:duree,easing:'cubic-bezier(.35,.1,.3,1)',fill:'forwards'});return Promise.race([new Promise(f=>an.onfinish=f),attend(duree+250)]).then(fin)}
// une animation ne bloque jamais la partie : au pire, on passe à la suite
const anime=(...a)=>Promise.race([animeCoup(...a),attend(4500)]);
async function animeCoup(av,avant,de){const e=G.e,d=e.dernier,p=passage;G.choisi=null;dessine();const ap=photo();
  const lignes=j=>{if(j==null)return;const q=M.RANG[d.p],x=M.ligne(e.j[j].s,q,e.opt.variante),y=M.ligne(avant.j[j].s,q,e.opt.variante);if(x.etat==y.etat&&x.pts==y.pts)return;if(x.etat=='ok'){if(humain(j))bruit(x.unie?'unie':'ligne');secousse(j,q);if(j==G.vue){if(D3())D3().ligne(q,!!x.unie);gain(q,x)}if(humain(j))vibre(x.unie?[20,40,20,40,60]:[15,30,25])}else if(x.etat=='non'&&y.etat!='non'&&humain(j)){bruit('rate');if(j==G.vue&&D3())D3().rate(q)}};
  if(d.t=='pose'){const el=$(`.centre [data-c="${d.c}"]`),sl=d.j==G.vue?$(`.table>.zig [data-q="${d.p}"]`):null;if(el)el.style.visibility='hidden';
    await vole(d.v,de||av.c[d.c],place(ap,d.j,d.p),d.j==G.vue?300:430,false,sl);if(p!=passage)return;bruit('pose');vibre(12);if(D3()){const z=place(ap,d.j,d.p);if(z)D3().impact(z,d.v)}lignes(d.j);await vole(d.r,place(ap,d.j,d.p),ap.c[d.c]||av.c[d.c],420,true,el);if(el)el.style.visibility=''}
  else if(d.t=='tire'){bruit('tambour');const el=$('.centre [data-main]'),de0=d.j==G.vue?av.et:av.m[d.j]&&av.m[d.j].e;await vole(d.v,de0,el&&el.getBoundingClientRect(),700,true,el,'e');if(p!=passage)return;const z=$('.centre [data-main]');if(D3()&&z)D3().impact(z.getBoundingClientRect(),d.v)}
  else if(d.t=='change'){await vole(d.v,av.c[0],place(ap,d.j,d.p),380,false,d.j==G.vue?$(`.table>.zig [data-q="${d.p}"]`):null);bruit('pose');lignes(d.j);await attend(420)}
  else if(d.t=='garde'){bruit('etoile');if(d.j==G.vue&&D3())D3().ligne(-1,false);await attend(humain(d.j)?480:620)}else await attend(350)}
// le gain de la ligne s'affiche en gros, juste au-dessus d'elle
function gain(q,x){const m=$(`.table>.zig [data-r="${q}"]`);if(!m)return;const b=m.getBoundingClientRect(),d=document.createElement('div');d.className='gain'+(x.unie?' unie':'');d.innerHTML=(x.unie?'<small>Une seule couleur</small>':'')+'+'+x.pts;d.style.left=Math.max(80,Math.min(innerWidth-80,b.left+b.width/2))+'px';d.style.top=b.top+b.height/2+'px';document.body.append(d);setTimeout(()=>d.remove(),1300)}
function secousse(j,r){if(j!=G.vue||calme||D3())return;const m=$(`.table>.zig [data-r="${r}"]`);m&&m.animate&&m.animate([{transform:'none'},{transform:'scale(1.05)'},{transform:'none'}],{duration:340})}
// ce qui vient après : la fin, l'ordi, ou un autre joueur
async function suite(){const p=passage,e=G.e;
  if(e.phase=='fin'||e.phase=='manche'){const suis=G.finie==e.n;if(!suis){G.finie=e.n;dessine();await attend(900)}if(p==passage&&G&&G.e==e)fini(suis);return}
  if(e.dernier.t=='donne'&&!G.annonce){G.annonce=true}
  if(G.mode=='ligne'){dessine();if(aMoi()&&G.bip!=e.n){G.bip=e.n;bruit('tour');vibre(30);Parole.range()}return}
  if(e.j[e.tour].bot){G.occupe=true;dessine();await attend(calme?250:e.phase=='jeu'?480:800);if(p!=passage)return;const o=M.choisit(e,e.j[e.tour].bot,Math.random,260);G.occupe=false;return coup(o)}
  if(G.vue!=e.tour){G.vue=e.tour;dessine();const z=$('.table>.zig');if(z.animate&&!calme)z.animate([{transform:'translateX(60px)',opacity:0},{transform:'none',opacity:1}],{duration:260,easing:'ease-out'});bruit('tour')}else dessine()}
function menu(){fenetre(`<h2>${G.mode=='ligne'?'Partie '+net(G.code):'Pause'}</h2><button class="btn terre" id="ok">Continuer</button><button class="btn" id="mr">Les règles</button><button class="btn" id="mj">Changer de jeu</button><button class="btn" id="mq">${G.mode=='ligne'?'Quitter la partie':'Revenir à l\'accueil'}</button>${G.mode=='ligne'?'':'<p>Ta partie est gardée, tu pourras la reprendre.</p>'}`);
  $('#ok').onclick=ferme;$('#mr').onclick=()=>fenetre(`<h2>En bref</h2><p>Prends une carte du centre, pose-la sur une carte cachée. Vise des lignes qui montent de gauche à droite.</p><p>1 point par carte, 2 si la ligne est d'une seule couleur, et 1 par étoile. La carte étoile du sommet vaut 3 points si tu la gardes.</p><button class="btn" id="ok">Fermer</button>`)||($('#ok').onclick=ferme);
  $('#mj').onclick=async()=>{await sors();location.href='jeux.html'};$('#mq').onclick=async()=>{await sors();accueil()}}
async function sors(){if(G&&G.mode=='ligne'){const c=G.code;ecrire('zigu-code',null);arrete();await Promise.race([Reseau.appel('zg_action',{p_jeton:jeton(),p_code:c,p_quoi:'quitter',p_a:{}}),attend(1500)])}}

// ---------- fin de manche et fin de partie ----------
function fini(suis){if(suis&&!voile.hidden)return;const e=G.e,cl=M.classement(e),final=e.phase=='fin',moi=G.mode=='ligne'?G.moi:G.mode=='ia'?0:null,un=cl.filter(x=>x.rang==1),g=moi!=null&&un.some(x=>x.i==moi),nom=i=>net(e.j[i].nom);
  if(final)note(cl,g);const la=e.j.filter((x,i)=>!x.parti&&i!=G.moi).length,seul=G.mode=='ligne'&&final&&!la;if(G.mode=='ligne'&&final){ecrire('zigu-fin',Date.now());ecrire('zigu-dernier',{code:G.code,t:Date.now(),noms:e.j.filter((_,i)=>i!=G.moi).map(x=>x.nom)})}
  page(`<section class="page"><h1 class="titrefin">${!final?`Manche ${e.manche} sur ${M.MANCHES}`:un.length>1?'Égalité !':moi==null?nom(un[0].i)+' gagne !':g?'Gagné !':nom(un[0].i)+' gagne'}</h1><ol class="liste">${cl.map(x=>{const j=e.j[x.i],p=M.points(j,e.opt.variante);return`<li class="${x.rang==1&&final?'un':''} ${x.i===moi?'soi':''}"><span>${x.rang}</span><button type="button" class="voir" data-j="${x.i}" aria-label="Voir la pyramide de ${nom(x.i)}">${mini(j.s,j.et)}</button><div>${nom(x.i)}<small>${j.parti?'Parti':`Lignes ${p.total-p.bonus}${p.bonus?', étoile 3':''}${e.opt.tournoi?`, manche ${p.total}`:''}`}</small></div><b>${j.total}</b></li>`}).join('')}</ol>
  <div class="pile">${seul?'<p class="seul">Les autres sont partis. Tu peux les réinviter.</p>':''}<button class="btn terre" id="re">${!final?'Manche suivante':seul?'Réinviter':'Rejouer'}</button><button class="btn" id="acc">Accueil</button></div></section>`);
  $$('.liste [data-j]').forEach(b=>b.onclick=()=>{const x=e.j[+b.dataset.j];fenetre(`<h2>${net(x.nom)}</h2>${zig(x)}<button class="btn" id="ok">Fermer</button>`);$('#ok').onclick=ferme});
  $('#acc').onclick=async()=>{await sors();accueil()};$('#re').onclick=async ev=>{if(G.mode=='ligne'){const b=ev.currentTarget;b.disabled=true;await agit(final?'rejouer':'lancer');b.disabled=false;return}if(!final){M.distribue(G.e,G.sec);sauve();return lance()}demarre(G.mode,G.joueurs,{...G.opt,niveau:G.niveau})};
  vitrine(un[0].i);
  if(suis){}else if(final){bruit(moi==null||g?'gagne':'perdu');if(moi==null||g){confettis();setTimeout(()=>D3()&&D3().fete(),250)}}else bruit('etoile');if(G.mode=='ligne')tictac()}
// la pyramide du gagnant, sur le podium, s'il reste de la place sous les boutons
function vitrine(i){const b=$('.page>.pile').getBoundingClientRect(),k=Math.min((innerHeight-b.bottom-scrollY-34)/6.1,innerWidth*.13,84);if(k<27)return;const d=document.createElement('div');d.className='vitrine';d.style.setProperty('--k',k+'px');d.innerHTML=zig(G.e.j[i]);d.setAttribute('aria-hidden','true');app.append(d);pose3d()}
function confettis(){if(calme)return;for(let i=0;i<70;i++){const d=document.createElement('div');d.className='conf f'+i%5;d.style.background='var(--f)';d.style.left=Math.random()*100+'vw';document.body.append(d);if(!d.animate){d.remove();continue}d.animate([{transform:'none'},{transform:`translate(${(Math.random()-.5)*160}px,${innerHeight+60}px) rotate(${Math.random()*900}deg)`}],{duration:1700+Math.random()*1700,delay:Math.random()*500,easing:'cubic-bezier(.3,.2,.7,1)'}).onfinish=()=>d.remove()}}
function note(cl,g){const id=G.mode=='ligne'?G.code+G.e.n:G.id;if(histo.some(h=>h.id==id))return;const e=G.e;histo.unshift({id,d:Date.now(),mode:G.mode,niveau:G.niveau,g:G.mode=='local'?null:g,l:cl.map(x=>[e.j[x.i].nom,x.total])});histo=histo.slice(0,60);ecrire('zigu-histoire',histo);
  const t=G.mode=='ia'?(stats.ia[G.niveau]=stats.ia[G.niveau]||[0,0]):G.mode=='ligne'?stats.ligne:null;if(t)t[g?0:1]++;
  const m=G.mode=='ligne'?G.moi:G.mode=='ia'?0:null;if(m!=null)stats.record=Math.max(stats.record||0,...e.j[m].manches);ecrire('zigu-stats',stats)}
async function scores(onglet){arrete();const V=Object.values(stats.ia),gg=V.reduce((a,x)=>a+x[0],0)+stats.ligne[0],pp=V.reduce((a,x)=>a+x[1],0)+stats.ligne[1];
  page(`${entete('Scores')}<section class="page">${seg('ong',onglet,[['moi','Moi'],['histoire','Parties'],['monde','Classement']])}<div id="cont" class="bloc"></div></section>`);$('#ret').onclick=accueil;surSeg('ong',scores);const c=$('#cont');
  if(onglet=='moi')c.innerHTML=`<div class="chiffres"><div><b>${gg}</b>victoire${gg>1?'s':''}</div><div><b>${pp}</b>défaite${pp>1?'s':''}</div><div><b>${stats.record||0}</b>meilleur score en une manche</div><div><b>${histo.length}${histo.length>=60?'+':''}</b>partie${histo.length>1?'s':''} jouée${histo.length>1?'s':''}</div></div><ul class="liste" style="margin-top:14px">${Object.entries(M.NIVEAUX).map(([k,n])=>{const x=stats.ia[k]||[0,0];return`<li><div>Ordi ${n.toLowerCase()}<small>${x[1]} défaite${x[1]>1?'s':''}</small></div><b>${x[0]}</b></li>`}).join('')}<li><div>En ligne<small>${stats.ligne[1]} défaite${stats.ligne[1]>1?'s':''}</small></div><b>${stats.ligne[0]}</b></li></ul>`;
  else if(onglet=='histoire')c.innerHTML=histo.length?`<ul class="liste">${histo.map(h=>`<li><div>${h.l.map(x=>`${net(x[0])} ${x[1]}`).join(', ')}<small>${new Date(h.d).toLocaleDateString('fr-FR',{day:'numeric',month:'long'})}, ${h.mode=='ia'?'ordi '+(M.NIVEAUX[h.niveau]||'').toLowerCase():h.mode=='ligne'?'en ligne':'même téléphone'}${h.g==null?'':h.g?', gagné':', perdu'}</small></div></li>`).join('')}</ul>`:'<p>Tes parties terminées s\'afficheront ici.</p>';
  else{c.innerHTML='<p>Chargement…</p>';const r=await Reseau.appel('zg_classement',{p_jeton:jeton()});if($('#cont')!=c)return;
    const loc={};histo.filter(h=>h.mode=='local').forEach(h=>h.l.forEach((x,i)=>{const z=loc[x[0]]=loc[x[0]]||[0,0];z[1]++;if(x[1]==h.l[0][1])z[0]++}));const ll=Object.entries(loc).sort((a,b)=>b[1][0]-a[1][0]);
    c.innerHTML=`<h3>En ligne</h3>${r.erreur?'<p>Le classement ne répond pas. Vérifie ta connexion.</p>':r.l.length?`<ol class="liste">${r.l.map((x,i)=>`<li class="${x.moi?'soi':''}"><span>${i+1}</span><div>${net(x.nom)}<small>${x.p} partie${x.p>1?'s':''}, record ${x.r}</small></div><b>${x.v}</b></li>`).join('')}</ol>`:'<p>Personne pour l\'instant. Gagne une partie en ligne pour être le premier !</p>'}${ll.length?`<h3 style="margin-top:18px">Sur ce téléphone</h3><ol class="liste">${ll.map((x,i)=>`<li><span>${i+1}</span><div>${net(x[0])}<small>${x[1][1]} partie${x[1][1]>1?'s':''}</small></div><b>${x[1][0]}</b></li>`).join('')}</ol>`:''}`}}

// ---------- en ligne ----------
let battement=0,sonde=0,avance=0;const jeton=()=>lire('12c-jeton',null);
async function identite(){if(jeton()){const r=await Reseau.appel('profil_lire',{p_jeton:jeton()});if(r.profil)return r.profil.pseudo;if(r.erreur!='session'){toast('Connexion perdue. Réessaie.');return null}}return''}
async function ligneAccueil(code=''){arrete();const p=passage;page(`${entete('En ligne')}<section class="page"><p>Connexion…</p></section>`);$('#ret').onclick=accueil;const n=await identite();if(p!=passage||!app.querySelector('.page'))return;if(n==null)return accueil();
  page(`${entete('En ligne')}<section class="page"><div class="bloc">${n?`<p>Tu joues sous le nom <b>${net(n)}</b></p>`:'<label><span class="etiq">Ton pseudo</span><input class="champ" id="nom" maxlength="14" autocomplete="off"></label>'}</div>${code?'':'<button class="btn terre" id="cree">Créer une partie privée</button>'}<div class="bloc pile"><label><span class="etiq">J'ai un code</span><input class="champ code" id="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" value="${net(code)}"></label><button class="btn ${code?'terre':''}" id="va">Rejoindre</button></div><p class="faute" id="faute" role="alert"></p></section>`);
  $('#ret').onclick=accueil;const dit=t=>{$('#faute').textContent=t=='reseau'?'Connexion perdue. Réessaie.':t;bruit('refus')};
  const pret=async()=>{if(n)return true;const r=await Reseau.appel('invite_creer',{p_pseudo:$('#nom').value.trim(),p_perso:{}});if(r.erreur){dit(r.erreur);return false}ecrire('12c-jeton',r.jeton);return true};
  const va=async(b,f,a)=>{b.disabled=true;if(await pret()){const r=await Reseau.appel(f,{p_jeton:jeton(),...a()});if(p!=passage)return;if(r.erreur)dit(r.erreur);else return entre(r)}b.disabled=false};
  if($('#cree'))$('#cree').onclick=e=>va(e.currentTarget,'zg_creer',()=>({p_options:{}}));$('#va').onclick=e=>{if($('#code').value.trim().length!=5)return dit('Le code a 5 caractères.');va(e.currentTarget,'zg_rejoindre',()=>({p_code:$('#code').value.trim()}))}}
function entre(r){passage++;ecrire('zigu-code',r.code);try{history.replaceState(null,'','calipso.html')}catch{}ferme();Audio_.musique(r.phase=='salon'?'menu':'jeu');charge3d();G={mode:'ligne',code:r.code,moi:r.moi,R:r,e:r,vue:r.moi,choisi:null,occupe:false,rendu:-1};Reseau.ecoute(r.code,x=>{if(G&&x&&x.g=='zg'&&x.code==G.code)recoit(x)},m=>{if(G&&G.code==r.code)Parole.recoit(m)});if(r.moi!=null)Parole.debut({code:r.code,jeton,moi:()=>G?G.moi:r.moi,nom:()=>G&&G.e.j[G.moi]?G.e.j[G.moi].nom:'',phrases:['Salut !','Bien joué !','Dépêche-toi !','La chance !','Noooon !','Je vais gagner','Tu m\'as pris ma carte','Aïe aïe aïe !','GG !','On en refait une ?'],vocal:()=>true,bruit:()=>bruit('prend'),muet:()=>false});battement=setInterval(tique,500);sonde=Date.now();affiche()}
const file=[];let enCours=false;
function recoit(r,de){if(!G||G.mode!='ligne'||r.code!=G.code)return;if(r.moi!==undefined)G.moi=r.moi;if(r.v<=G.R.v)return;file.push([r,de]);if(!enCours)vide()}
async function vide(){enCours=true;try{while(file.length&&G&&G.mode=='ligne'){file.sort((a,b)=>a[0].v-b[0].v);const [r,de]=file.shift();if(!G||r.code!=G.code||r.v<=G.R.v)continue;const a=G.e,p=passage,joue=/^(jeu|etoile|derniere)$/.test(a.phase),simple=r.n==a.n+1&&joue&&r.dernier&&r.dernier.t!='donne'&&$('.table')&&r.j.length==a.j.length;const av=simple?photo():null;
    if(!simple&&r.moi===undefined&&(r.phase=='salon'||a.phase=='fin'||a.phase=='salon')){const x=await Reseau.appel('zg_lire',{p_code:r.code,p_jeton:jeton()});if(p!=passage)break;if(!x.erreur){G.moi=x.moi;if(x.v>r.v){file.push([x]);continue}}}
    if(r.phase!='salon'&&G.moi!=null)G.vue=G.moi;G.R=r;G.e=r;if(simple){G.occupe=true;const g=G;await anime(av,a,de).catch(x=>console.warn(x));if(G!=g)break;G.occupe=false;if(p!=passage)break}if(!file.length)affiche()}}catch(e){console.warn(e);if(G){G.occupe=false;affiche()}}enCours=false}
function affiche(){const e=G.e;if(G.moi==null){toast('Tu n\'es plus dans cette partie.');ecrire('zigu-code',null);return accueil()}if(e.phase=='salon'){Audio_.musique('menu');return salon()}Audio_.musique('jeu');if(!$('.table')&&/^(jeu|etoile|derniere)$/.test(e.phase))ferme();G.vue=G.moi;suite()}
const agit=async(q,a={})=>{const p=passage,r=await Reseau.appel('zg_action',{p_jeton:jeton(),p_code:G.code,p_quoi:q,p_a:a});if(p!=passage)return;if(r.erreur)toast(r.erreur=='reseau'?'Connexion perdue. Réessaie.':r.erreur);else recoit(r)};
function salon(){const e=G.e,chef=e.hote==G.moi,n=e.j.length;page(`${entete('Partie privée')}<section class="page"><div class="bloc pile"><p style="text-align:center">Code de la partie</p><p class="codeg">${net(G.code)}</p><button class="btn terre" id="inv">Inviter</button></div><div class="bloc"><h3>${n} joueur${n>1?'s':''} sur 6</h3><ul class="liste">${e.j.map((j,i)=>`<li class="${i==G.moi?'soi':''}"><div>${net(j.nom)}${i==e.hote?'<small>a créé la partie</small>':''}</div>${chef&&i!=G.moi?`<button class="lien" data-x="${i}">Retirer</button>`:''}</li>`).join('')}</ul></div><div class="bloc">${chef?variantes(e.opt):`<p>${[e.opt.tournoi?'Tournoi en 4 manches':'Une manche',e.opt.variante?'bonus pair ou impair':''].filter(Boolean).join(', ')}</p>`}</div>${chef?`<button class="btn" id="go" ${n<2?'disabled':''}>${n<2?'Il faut au moins 2 joueurs':'Lancer la partie'}</button>`:`<p style="text-align:center">${net(e.j[e.hote??0].nom)} va lancer la partie</p>`}</section>`);
  $('#ret').onclick=async()=>{await sors();accueil()};$('#inv').onclick=async()=>{const u=location.origin+location.pathname.replace(/[^/]*$/,'')+'calipso.html?c='+G.code,t=`Viens jouer à CALIPSO avec moi, code ${G.code}`;if(navigator.share){try{await navigator.share({title:'CALIPSO',text:t,url:u})}catch{}}else{try{await navigator.clipboard.writeText(t+' '+u);toast('Lien copié')}catch{toast(u)}}};
  $$('[data-x]').forEach(b=>b.onclick=()=>agit('retirer',{i:+b.dataset.x}));['variante','tournoi'].forEach(k=>surCoche(k,v=>agit('options',{...G.e.opt,[k]:v})));if($('#go'))$('#go').onclick=()=>agit('lancer')}
function tictac(){const z=$('#sec');if(!z||!G||G.mode!='ligne'||!G.e.fin)return;const s=Math.ceil((G.e.fin-Reseau.heure())/1000);z.hidden=s>20||s<0;z.textContent=s;z.classList.toggle('vite',s<=8)}
async function tique(){if(!G||G.mode!='ligne'||document.hidden)return;tictac();const t=Date.now(),p=passage;
  if(G.e.fin&&Reseau.heure()>G.e.fin+300&&t-avance>1500){avance=t;const r=await Reseau.appel('zg_avancer',{p_code:G.code,p_jeton:jeton()});if(p==passage&&!r.erreur)recoit(r);return}
  if(t-sonde>(Reseau.direct?9000:1300)){sonde=t;const r=await Reseau.appel('zg_lire',{p_code:G.code,p_jeton:jeton()});if(p!=passage)return;if(r.erreur=='fini'){ecrire('zigu-code',null);toast('Cette partie est terminée.');return accueil()}if(!r.erreur)recoit(r)}}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)sonde=0});

// ---------- démarrage ----------
(async()=>{const c=(new URLSearchParams(location.search).get('c')||'').toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,5);accueil();if(c)return ligneAccueil(c);
  const k=lire('zigu-code',null);if(k&&jeton()){const p=passage,r=await Reseau.appel('zg_lire',{p_code:k,p_jeton:jeton()});if(p!=passage)return;if(!r.erreur&&r.moi!=null&&(r.phase!='fin'||Date.now()-lire('zigu-fin',0)<1200000))entre(r);else if(r.erreur!='reseau')ecrire('zigu-code',null)}})();
})()}
