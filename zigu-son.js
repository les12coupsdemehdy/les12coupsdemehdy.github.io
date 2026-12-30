// ZIGU : tous les sons et la musique sont fabriqués ici, note par note (aucun fichier, aucun droit à payer).
const Audio_=(()=>{
  let x,sortie,gm,gs,reg={musique:true,sons:true,volume:.5},boucle=0,prochain=0,pas=0,parti=false;
  const hz=n=>440*Math.pow(2,(n-69)/12);
  function cree(){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
    x=new C();sortie=x.createDynamicsCompressor();sortie.connect(x.destination);gm=x.createGain();gs=x.createGain();gm.connect(sortie);gs.connect(sortie);niveaux()}
  function niveaux(){if(!x)return;gm.gain.setTargetAtTime(reg.musique&&parti?reg.volume*.5:0,x.currentTime,.12);gs.gain.setTargetAtTime(reg.sons?.8:0,x.currentTime,.02)}
  function note(f,t,d,v,type,vers,glisse){const o=x.createOscillator(),g=x.createGain();o.type=type||'triangle';o.frequency.setValueAtTime(f,t);if(glisse)o.frequency.exponentialRampToValueAtTime(glisse,t+d);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g);g.connect(vers||gs);o.start(t);o.stop(t+d+.05)}
  let br;function souffle(t,d,v,f,vers){if(!br){br=x.createBuffer(1,x.sampleRate*.4,x.sampleRate);const a=br.getChannelData(0);for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1}
    const s=x.createBufferSource(),b=x.createBiquadFilter(),g=x.createGain();s.buffer=br;b.type='bandpass';b.frequency.value=f;b.Q.value=.8;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(b);b.connect(g);g.connect(vers||gs);s.start(t);s.stop(t+d)}
  // musique : un petit air de kalimba et de tambourin, qui change un peu à chaque tour
  const MEL=[[62,0,69,0,70,69,0,65],[67,0,65,62,0,60,62,0],[62,0,69,0,74,0,72,69],[70,69,67,0,65,67,62,0]],BAS=[38,38,34,36];let mel=MEL[0];
  function joue(){if(!x||x.state!='running')return;const T=.2;while(prochain<x.currentTime+.5){const m=Math.floor(pas/8)%4,k=pas%8;if(!k)mel=MEL[Math.random()<.75?m:Math.floor(Math.random()*4)];
      const n=mel[k];if(n)note(hz(n),prochain,.7,.16,'triangle',gm),note(hz(n+12),prochain,.18,.05,'sine',gm);if(k==0||k==5)note(hz(BAS[m]),prochain,.5,.3,'sine',gm);if(k==0||k==3||k==6)souffle(prochain,.09,.1,k?1500:500,gm);if(k%2)souffle(prochain,.03,.035,7000,gm);
      pas++;prochain+=T}}
  function reveille(){if(!x||x.state=='closed')cree();if(!x)return;if(x.state!='running'){const r=x.resume();r&&r.catch&&r.catch(()=>{})}if(!boucle){boucle=setInterval(()=>{if(prochain<x.currentTime)prochain=x.currentTime+.05;joue()},120)}}
  // l'iPhone coupe le son quand on quitte le jeu : on le refait au premier appui après le retour
  let casse=false;document.addEventListener('visibilitychange',()=>{if(!x)return;if(document.hidden){casse=true;const r=x.suspend();r&&r.catch&&r.catch(()=>{})}else reveille()});
  ['touchend','click'].forEach(t=>document.addEventListener(t,()=>{if(casse&&x){const v=x,t0=v.currentTime;casse=false;v.resume&&v.resume().catch(()=>{});setTimeout(()=>{if(v.state!='running'||v.currentTime<=t0){try{v.close()}catch{}br=null;prochain=0;cree();x.resume().catch(()=>{})}},260)}reveille()},true));
  const S={clic:t=>note(520,t,.06,.18,'square'),prend:t=>{souffle(t,.07,.25,2600);note(hz(74),t,.12,.2)},pose:t=>{souffle(t,.1,.5,900);note(150,t,.12,.6,'sine',gs,70)},retourne:t=>{souffle(t,.08,.3,3800)},
    ligne:t=>[62,65,69,74].forEach((n,i)=>note(hz(n+12),t+i*.07,.5,.25)),unie:t=>[62,66,69,74,78,81].forEach((n,i)=>note(hz(n+12),t+i*.06,.6,.26)),rate:t=>{note(210,t,.28,.25,'sawtooth',gs,90);souffle(t,.25,.3,300)},tour:t=>{note(hz(81),t,.16,.2);note(hz(86),t+.09,.25,.2)},
    etoile:t=>[86,90,93,98].forEach((n,i)=>note(hz(n),t+i*.05,.5,.16,'sine')),tambour:t=>{for(let i=0;i<8;i++)souffle(t+i*.07,.06,.12+i*.04,260)},gagne:t=>[[62,66,69],[67,71,74],[69,73,76],[74,78,81]].forEach((a,i)=>a.forEach(n=>note(hz(n+(i==3?12:0)),t+i*.17,i==3?1.4:.3,.18))),perdu:t=>[69,67,65,62].forEach((n,i)=>note(hz(n),t+i*.2,.5,.22)),refus:t=>note(170,t,.14,.25,'square')};
  return{bruit(n){if(!x||x.state!='running'||!reg.sons)return;S[n](x.currentTime+.01)},regle(r){reg={...reg,...r};niveaux()},musique(b){parti=b;niveaux()},etat:()=>x?x.state:'rien'};
})();
