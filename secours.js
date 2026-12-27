// Pour les téléphones anciens : ajoute ce qui leur manque, et explique au lieu de rester bloqué.
(function(){
  if(typeof globalThis==='undefined')window.globalThis=window;
  function ajoute(o,n,f){if(!o[n])Object.defineProperty(o,n,{value:f,writable:true,configurable:true})}
  ajoute(Array.prototype,'at',function(i){i=Math.trunc(i)||0;return this[i<0?this.length+i:i]});
  ajoute(Array.prototype,'flat',function(){return this.reduce(function(a,x){return a.concat(x)},[])});
  ajoute(Array.prototype,'flatMap',function(f){return this.map(f).flat()});
  ajoute(Object,'fromEntries',function(l){var o={};Array.from(l).forEach(function(x){o[x[0]]=x[1]});return o});
  if(typeof AbortController==='undefined')window.AbortController=function(){this.signal=undefined;this.abort=function(){}};
  var souci='';
  addEventListener('error',function(e){if(e.message&&!souci)souci=e.message+' ('+String(e.filename||'').split('/').pop()+':'+(e.lineno||0)+')'});
  setTimeout(function(){
    var p=document.querySelector('.chargement');if(!p)return;
    p.textContent=souci?'Ce téléphone a du mal à ouvrir le jeu. Mets-le à jour, ou essaie avec un autre navigateur.':'La connexion est lente. Passe en Wi-Fi ou réessaie.';
    var b=document.createElement('button');b.className='btn';b.textContent='Réessayer';b.style.cssText='display:block;margin:16px auto';b.onclick=function(){location.replace(location.pathname+'?r='+Date.now()+location.search.replace('?','&'))};p.parentNode.appendChild(b);
    if(souci){var s=document.createElement('small');s.style.cssText='display:block;opacity:.7;font-size:12px;text-align:center;word-break:break-word';s.textContent=souci+' | '+navigator.userAgent;p.parentNode.appendChild(s)}
  },15000);
})();
