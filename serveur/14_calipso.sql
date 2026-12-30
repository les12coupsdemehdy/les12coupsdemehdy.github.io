-- CALIPSO (ex-ZIGU) : « Rejouer » relance tout de suite la partie, pour tout le monde, sans nouveau code.
create or replace function public.zg_rejoindre(p_jeton text, p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p zigu.parties; n int; s int;
begin
  if u is null then return jeu.err('session'); end if;
  if jeu.trop('zgr:'||jeu.ip(),60,'10 minutes') then return jeu.err('Trop d''essais. Attends quelques minutes.'); end if;
  select * into p from zigu.parties where code=upper(trim(p_code)) for update; if not found then return jeu.err('Aucune partie avec ce code.'); end if;
  s:=zigu.siege(p,u);
  if s is not null then if coalesce((p.etat->'j'->s->>'parti')::boolean,false) then p.etat:=jsonb_set(p.etat,array['j',s::text],(p.etat->'j'->s)-'parti'); p.hote:=coalesce(p.hote,u); if (p.etat->>'tour')::int=s then p:=zigu.chrono(p); end if; return zigu.garde(p,u); end if; return zigu.vue(p)||jsonb_build_object('moi',s); end if;
  if p.etat->>'phase'<>'salon' then return jeu.err('La partie a déjà commencé.'); end if;
  n:=jsonb_array_length(p.etat->'j'); if n>=6 then return jeu.err('La partie est complète : 6 joueurs maximum.'); end if;
  p.etat:=jsonb_set(p.etat,'{j}',(p.etat->'j')||jsonb_build_array(jsonb_build_object('nom',(select pseudo from jeu.joueurs where id=u),'total',0,'etoiles',0,'manches','[]'::jsonb)));
  p.secret:=jsonb_set(p.secret,array['proprio',u::text],to_jsonb(n)); return zigu.garde(p,u); end $$;
create or replace function public.zg_action(p_jeton text, p_code text, p_quoi text, p_a jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p zigu.parties; q zigu.parties; s int; chef boolean; x int; d jsonb;
begin
  if u is null then return jeu.err('session'); end if;
  select * into p from zigu.parties where code=upper(p_code) for update; if not found then return jeu.err('fini'); end if;
  s:=zigu.siege(p,u); if s is null then return jeu.err('Tu ne fais pas partie de cette partie.'); end if; chef:=p.hote=u;
  if p_quoi='quitter' or p_quoi='retirer' then
    x:=s; if p_quoi='retirer' then if not chef or p.etat->>'phase'<>'salon' or coalesce(p_a->>'i','') !~ '^[0-5]$' then return jeu.err('Impossible.'); end if; x:=(p_a->>'i')::int; if x=s or x>=jsonb_array_length(p.etat->'j') then return jeu.err('Impossible.'); end if; end if;
    if p.etat->>'phase'='salon' then
      p.etat:=jsonb_set(p.etat,'{j}',(p.etat->'j')-x);
      p.secret:=jsonb_set(p.secret,'{proprio}',(select coalesce(jsonb_object_agg(key,case when value::text::int>x then value::text::int-1 else value::text::int end),'{}') from jsonb_each(p.secret->'proprio') where value::text::int<>x));
      if p.secret->'proprio'='{}' then delete from zigu.parties where code=p.code; return '{"ok":true}'; end if;
    else p.etat:=jsonb_set(p.etat,array['j',s::text,'parti'],'true'); if (p.etat->>'tour')::int=s then p:=zigu.chrono(p); end if; end if;
    if p.hote=u and p_quoi='quitter' then select key::uuid into p.hote from jsonb_each(p.secret->'proprio') where key<>u::text and not coalesce((p.etat->'j'->(value::text::int)->>'parti')::boolean,false) order by value::text::int limit 1; end if;
    return zigu.garde(p,u);
  elsif p_quoi='options' then if chef and p.etat->>'phase'='salon' then p.etat:=p.etat||jsonb_build_object('opt',zigu.opt(p_a)); return zigu.garde(p,u); end if;
  elsif p_quoi='lancer' then if chef and p.etat->>'phase'='salon' or p.etat->>'phase'='manche' then
      if jsonb_array_length(p.etat->'j')<2 then return jeu.err('Il faut au moins 2 joueurs.'); end if;
      d:=zigu.distribue(p.etat,p.secret); p.etat:=d->'e'; p.secret:=d->'s'; return zigu.garde(zigu.chrono(p),u); end if;
  elsif p_quoi='rejouer' then if p.etat->>'phase'='fin' then
      -- n'importe quel joueur relance ; on repart avec ceux qui sont encore là, sans repasser par le code
      with r as (select k.key,(k.value::text)::int i from jsonb_each(p.secret->'proprio') k where not coalesce((p.etat->'j'->((k.value::text)::int)->>'parti')::boolean,false) or k.key=u::text), o as (select key,i,row_number() over (order by i)-1 n from r)
        select jsonb_build_object('j',jsonb_agg(jsonb_build_object('nom',p.etat->'j'->i->'nom','total',0,'etoiles',0,'manches','[]'::jsonb) order by n),'p',jsonb_object_agg(key,n)) into d from o;
      p.etat:=jsonb_build_object('phase','salon','opt',p.etat->'opt','n',(p.etat->>'n')::int+1,'j',d->'j'); p.secret:=jsonb_build_object('proprio',d->'p'); p.fin:=null;
      if p.hote is null or not (p.secret->'proprio') ? p.hote::text then p.hote:=u; end if;
      if jsonb_array_length(p.etat->'j')<2 then return zigu.garde(p,u); end if; -- tout seul : retour au salon pour inviter
      d:=zigu.distribue(p.etat,p.secret); p.etat:=d->'e'; p.secret:=d->'s'; return zigu.garde(zigu.chrono(p),u); end if;
  elsif p_quoi in ('poser','garder','tirer','finir') then
    if (p.etat->>'tour')::int is distinct from s then return zigu.vue(p)||jsonb_build_object('moi',s); end if;
    q:=zigu.joue(p,p_quoi,p_a); if q.code is not null then return zigu.garde(q,u); end if;
  end if;
  return zigu.vue(p)||jsonb_build_object('moi',s); end $$;
