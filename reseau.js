// Lien avec le serveur. La clé ci-dessous est la clé publique de Supabase, prévue pour être visible :
// elle ne donne accès à aucune table, seulement aux fonctions du dossier serveur/.
const Reseau=(()=>{
  const LOCAL=['localhost','127.0.0.1'].includes(location.hostname);
  const URL_=LOCAL?location.origin:'https://zblduxtmgeryuvjlaxho.supabase.co';
  const CLE='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpibGR1eHRtZ2VyeXV2amxheGhvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTgxNTEwOTEsImV4cCI6MjExMzcyNzA5MX0.uCvp7FIp_hQIgkkR6R8pFiSMVHaaQsF_2aTm3roemcs';
  let client=null,canal=null,direct=false,decal=0,mesures=[];
  // Quelqu'un qui recrée le compte qu'il a déjà, avec le bon mot de passe, est simplement reconnecté : aucun jeu ne lui dit que son pseudo est pris.
  async function appel(f,a={}){
    const r=await envoie(f,a);if(f!='compte_creer'||!r||!/déjà pris/.test(r.erreur||''))return r;
    if(!a.p_jeton){const o=await envoie('compte_ouvrir',{p_pseudo:a.p_pseudo,p_passe:a.p_passe});if(o&&o.jeton)return o}
    return{erreur:'Ce pseudo a déjà un compte. Si c\'est le tien, vérifie ton mot de passe. Sinon, choisis un autre pseudo.'}}
  async function envoie(f,a={}){
    const t0=Date.now(),c=new AbortController(),m=setTimeout(()=>c.abort(),12000);
    try{const r=await fetch(URL_+'/rest/v1/rpc/'+f,{method:'POST',signal:c.signal,headers:{'Content-Type':'application/json',apikey:CLE,Authorization:'Bearer '+CLE},body:JSON.stringify(a)});
      const j=await r.json();if(!r.ok){console.error(f,j);return{erreur:'Petit souci technique. Réessaie.'}}
      if(j&&j.t){const t1=Date.now();mesures.push([t1-t0,j.t-(t0+t1)/2]);mesures=mesures.slice(-12);decal=[...mesures].sort((x,y)=>x[0]-y[0])[0][1]}
      return j}
    catch(e){return{erreur:'reseau'}}finally{clearTimeout(m)}
  }
  async function ecoute(code,f,g){
    coupe();if(LOCAL||!window.supabase)return;
    client=client||window.supabase.createClient(URL_,CLE,{auth:{persistSession:false,autoRefreshToken:false}});
    await client.realtime.setAuth(CLE);
    canal=client.channel('p:'+code,{config:{private:true}}).on('broadcast',{event:'etat'},m=>{direct=true;f(m.payload)}).on('broadcast',{event:'tchat'},m=>g&&g(m.payload)).subscribe(s=>{if(s!='SUBSCRIBED')direct=false});
  }
  function coupe(){if(canal){client.removeChannel(canal);canal=null}direct=false}
  return{appel,ecoute,coupe,heure:()=>Date.now()+decal,get direct(){return direct}};
})();
