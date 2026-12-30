-- ZIGU : parties privées en ligne. Tout vit dans le schéma privé "zigu" ; le navigateur n'a droit qu'aux fonctions public.zg_*.
-- Les comptes (jeu.joueurs, jeu.sessions) sont ceux des 12 coups : un seul pseudo pour tous les jeux.
create schema zigu;
revoke all on schema zigu from public;
create table zigu.parties(code text primary key, hote uuid references jeu.joueurs on delete set null, version int not null default 1, fin timestamptz, etat jsonb not null, secret jsonb not null default '{}', maj timestamptz not null default now());
create index on zigu.parties(maj);
create table zigu.scores(joueur uuid primary key references jeu.joueurs on delete cascade, parties int not null default 0, victoires int not null default 0, record int not null default 0, maj timestamptz not null default now());
alter table zigu.parties enable row level security;
alter table zigu.scores enable row level security;

create function zigu.etoiles(v int) returns int language sql immutable set search_path='' as $$
  select case when v between 6 and 10 or v between 26 and 30 or v between 61 and 65 or v between 81 and 85 then 1 when v between 16 and 20 or v between 36 and 40 or v between 51 and 55 or v between 71 and 75 then 2 else 0 end $$;
-- points des 4 lignes (cases 0-1, 2-4, 5-8, 9-13) : il faut une ligne complète et croissante
create function zigu.points(s int[], variante boolean) returns int language plpgsql immutable set search_path='' as $$
declare t int:=0; d int; f int; i int; ok boolean; unie boolean; par boolean; et int; r int;
begin
  for r in 0..3 loop
    d:=(array[1,3,6,10])[r+1]; f:=d+r+1; ok:=true; unie:=true; par:=true; et:=0;
    for i in d..f loop
      if s[i]=0 or (i>d and s[i]<=s[i-1]) then ok:=false; end if;
      if s[i]%5<>s[d]%5 then unie:=false; end if; if s[i]%2<>s[d]%2 then par:=false; end if; et:=et+zigu.etoiles(s[i]);
    end loop;
    if ok then t:=t+(f-d+1)*(1+unie::int+(variante and par)::int)+et; end if;
  end loop;
  return t; end $$;
create function zigu.tab(j jsonb) returns int[] language sql immutable set search_path='' as $$ select array_agg(v::int order by o) from jsonb_array_elements_text(j) with ordinality x(v,o) $$;
create function zigu.opt(o jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('variante',coalesce(o->>'variante','')='true','tournoi',coalesce(o->>'tournoi','')='true') $$;

create function zigu.vue(p zigu.parties) returns jsonb language sql volatile set search_path='' as $$
  select p.etat||jsonb_build_object('g','zg','code',p.code,'v',p.version,'hote',p.secret->'proprio'->>(p.hote::text),'fin',extract(epoch from p.fin)*1000,'t',extract(epoch from clock_timestamp())*1000) $$;
create function zigu.garde(p zigu.parties, u uuid) returns jsonb language plpgsql set search_path='' as $$
declare r jsonb; begin
  p.version:=p.version+1;
  update zigu.parties set etat=p.etat,secret=p.secret,fin=p.fin,hote=p.hote,version=p.version,maj=now() where code=p.code;
  r:=zigu.vue(p); perform realtime.send(r,'etat','p:'||p.code,true);
  return r||jsonb_build_object('moi',p.secret->'proprio'->u::text); end $$;
-- secret.proprio : { identifiant du joueur : numéro de son siège }
create function zigu.siege(p zigu.parties, u uuid) returns int language sql immutable set search_path='' as $$ select (p.secret->'proprio'->>u::text)::int $$;

create function zigu.distribue(e jsonb, sec jsonb) returns jsonb language plpgsql set search_path='' as $$
declare t int[]; n int:=jsonb_array_length(e->'j'); i int; m int:=coalesce((e->>'manche')::int,0)+1; pr int:=(e->>'premier')::int; l jsonb:='[]'; ca jsonb:='[]';
begin
  -- ordre tiré avec des octets aléatoires solides, pas devinables
  select array_agg(v order by extensions.gen_random_bytes(16)) into t from generate_series(1,90) v;
  if m>1 then pr:=(pr+1)%n; else pr:=floor(random()*n)::int; end if;
  for i in 0..n-1 loop
    ca:=ca||jsonb_build_array(to_jsonb(t[i*14+1:i*14+14]));
    l:=l||jsonb_build_array((e->'j'->i)||jsonb_build_object('s',to_jsonb(array_fill(0,array[14])),'et',true,'fait',false));
  end loop;
  e:=e||jsonb_build_object('j',l,'centre',to_jsonb(t[n*14+1:n*14+2]),'manche',m,'sens',-(coalesce((e->>'sens')::int,-1)),'premier',pr,'tour',pr,'phase','jeu','main',0,'n',(e->>'n')::int+1,'reste',90-n*14-2,'dernier',jsonb_build_object('t','donne'));
  return jsonb_build_object('e',e,'s',sec||jsonb_build_object('caches',ca,'pioche',to_jsonb(t[n*14+3:90]))); end $$;

-- fixe l'heure limite du tour ; un joueur parti joue tout de suite
create function zigu.chrono(p zigu.parties) returns zigu.parties language plpgsql set search_path='' as $$
begin p.fin:=case when p.etat->>'phase' not in ('jeu','etoile','derniere') then null when coalesce((p.etat->'j'->((p.etat->>'tour')::int)->>'parti')::boolean,false) then now()+interval '2 seconds' else now()+interval '60 seconds' end; return p; end $$;
create function zigu.suivant(p zigu.parties) returns zigu.parties language plpgsql set search_path='' as $$
declare n int:=jsonb_array_length(p.etat->'j'); begin p.etat:=jsonb_set(p.etat,'{tour}',to_jsonb(((p.etat->>'tour')::int+(p.etat->>'sens')::int+n)%n)); return p; end $$;

create function zigu.compte(p zigu.parties) returns zigu.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; i int; x int; et int; s int[]; j jsonb; g int; r record; final boolean; nb int;
begin
  for i in 0..jsonb_array_length(e->'j')-1 loop j:=e->'j'->i; s:=zigu.tab(j->'s');
    x:=zigu.points(s,(e->'opt'->>'variante')::boolean)+case when (j->>'et')::boolean then 3 else 0 end; select sum(zigu.etoiles(v))::int into et from unnest(s) v;
    e:=jsonb_set(e,array['j',i::text],j||jsonb_build_object('total',(j->>'total')::int+x,'etoiles',coalesce((j->>'etoiles')::int,0)+et,'manches',(j->'manches')||to_jsonb(x))); end loop;
  final:=not (e->'opt'->>'tournoi')::boolean or (e->>'manche')::int>=4;
  e:=e||jsonb_build_object('phase',case when final then 'fin' else 'manche' end);
  if final then
    select count(*) into nb from jsonb_each(p.secret->'proprio');
    if nb>1 then for r in select k.key::uuid u,(e->'j'->(k.value::text)::int) z from jsonb_each(p.secret->'proprio') k loop
      -- gagné si personne ne fait mieux (total, puis étoiles) ; un joueur parti ne gagne pas
      select count(*) into g from jsonb_array_elements(e->'j') a where ((a->>'total')::int,(a->>'etoiles')::int)>((r.z->>'total')::int,(r.z->>'etoiles')::int) and not coalesce((a->>'parti')::boolean,false);
      if exists(select 1 from jeu.joueurs where id=r.u) then
        insert into zigu.scores as c(joueur,parties,victoires,record) values(r.u,1,(g=0 and not coalesce((r.z->>'parti')::boolean,false))::int,(select max(v::int) from jsonb_array_elements_text(r.z->'manches') v))
          on conflict(joueur) do update set parties=c.parties+1,victoires=c.victoires+excluded.victoires,record=greatest(c.record,excluded.record),maj=now(); end if; end loop; end if;
  end if;
  p.etat:=e; return p; end $$;

create function zigu.joue(p zigu.parties, q text, a jsonb) returns zigu.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; t int:=(e->>'tour')::int; c int; k int; v int; r int; ti text:=(e->>'tour'); ph text:=e->>'phase'; pio jsonb:=p.secret->'pioche'; d jsonb;
begin
  c:=case when a->>'c' ~ '^[01]$' then (a->>'c')::int end; k:=case when a->>'p' ~ '^([0-9]|1[0-3])$' then (a->>'p')::int end;
  if ph='jeu' and q='poser' and c is not null and k is not null and (e->'j'->t->'s'->>k)::int=0 then
    v:=(e->'centre'->>c)::int; r:=(p.secret->'caches'->t->>k)::int;
    e:=jsonb_set(jsonb_set(e,array['j',ti,'s',k::text],to_jsonb(v)),array['centre',c::text],to_jsonb(r)); p.secret:=jsonb_set(p.secret,array['caches',ti,k::text],'0');
    p.etat:=e||jsonb_build_object('n',(e->>'n')::int+1,'dernier',jsonb_build_object('t','pose','j',t,'c',c,'p',k,'v',v,'r',r)); p:=zigu.suivant(p);
    if not exists(select 1 from jsonb_array_elements(p.etat->'j') x, jsonb_array_elements_text(x->'s') y where y='0') then p.etat:=p.etat||jsonb_build_object('phase','etoile','tour',(e->>'premier')::int); end if;
    return zigu.chrono(p);
  elsif ph='etoile' and q='tirer' then
    pio:=pio||(e->'centre'); v:=(pio->>0)::int; pio:=pio-0; p.secret:=p.secret||jsonb_build_object('pioche',pio);
    p.etat:=jsonb_set(e,array['j',ti,'et'],'false')||jsonb_build_object('centre','[]'::jsonb,'main',v,'phase','derniere','reste',jsonb_array_length(pio),'n',(e->>'n')::int+1,'dernier',jsonb_build_object('t','tire','j',t,'v',v));
    return zigu.chrono(p);
  elsif ph='etoile' and q='garder' then d:=jsonb_build_object('t','garde','j',t);
  elsif ph='derniere' and q='finir' then v:=(e->>'main')::int;
    if k is null then d:=jsonb_build_object('t','jette','j',t,'v',v); else d:=jsonb_build_object('t','change','j',t,'p',k,'v',v,'r',(e->'j'->t->'s'->>k)::int); e:=jsonb_set(e,array['j',ti,'s',k::text],to_jsonb(v)); end if;
  else return null; end if;
  p.etat:=jsonb_set(e,array['j',ti,'fait'],'true')||jsonb_build_object('phase','etoile','main',0,'n',(e->>'n')::int+1,'dernier',d);
  if not exists(select 1 from jsonb_array_elements(p.etat->'j') x where not (x->>'fait')::boolean) then p:=zigu.compte(p); else p:=zigu.suivant(p); end if;
  return zigu.chrono(p); end $$;
-- temps écoulé ou joueur parti : un coup simple et correct, la carte la plus proche de sa place idéale
create function zigu.auto(p zigu.parties) returns zigu.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; s int[]; m record;
begin
  if e->>'phase'='etoile' then return zigu.joue(p,'garder','{}'); elsif e->>'phase'='derniere' then return zigu.joue(p,'finir','{}'); elsif e->>'phase'<>'jeu' then return null; end if;
  s:=zigu.tab(e->'j'->((e->>'tour')::int)->'s');
  select c.i c,k.k into m from (values(0),(1)) c(i), (select g k,case when g<2 then 2 when g<5 then 3 when g<9 then 4 else 5 end n,case when g<2 then g when g<5 then g-2 when g<9 then g-5 else g-9 end o from generate_series(0,13) g) k
    where s[k.k+1]=0 order by abs((e->'centre'->>c.i)::int-90.0*(k.o+.5)/k.n) limit 1;
  return zigu.joue(p,'poser',jsonb_build_object('c',m.c,'p',m.k)); end $$;

-- ---------- ce que le navigateur peut appeler ----------
create function public.zg_creer(p_jeton text, p_options jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); c text; p zigu.parties; al text:='ABCDEFGHJKMNPQRSTUVWXYZ23456789'; b bytea;
begin
  if u is null then return jeu.err('session'); end if;
  if jeu.trop('zg:'||u,20,'1 hour') then return jeu.err('Trop de parties créées d''un coup. Réessaie dans un moment.'); end if;
  delete from zigu.parties where maj<now()-interval '18 hours';
  loop b:=extensions.gen_random_bytes(5); select string_agg(substr(al,get_byte(b,i)%31+1,1),'') into c from generate_series(0,4) i;
    exit when not exists(select 1 from zigu.parties where code=c) and not exists(select 1 from jeu.parties where code=c); end loop;
  insert into zigu.parties(code,hote,etat,secret) values(c,u,jsonb_build_object('phase','salon','opt',zigu.opt(p_options),'n',0,'j',jsonb_build_array(jsonb_build_object('nom',(select pseudo from jeu.joueurs where id=u),'total',0,'etoiles',0,'manches','[]'::jsonb))),jsonb_build_object('proprio',jsonb_build_object(u::text,0))) returning * into p;
  return zigu.vue(p)||'{"moi":0}'; end $$;
create function public.zg_rejoindre(p_jeton text, p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p zigu.parties; n int; s int;
begin
  if u is null then return jeu.err('session'); end if;
  if jeu.trop('zgr:'||jeu.ip(),60,'10 minutes') then return jeu.err('Trop d''essais. Attends quelques minutes.'); end if;
  select * into p from zigu.parties where code=upper(trim(p_code)) for update; if not found then return jeu.err('Aucune partie avec ce code.'); end if;
  s:=zigu.siege(p,u);
  if s is not null then if coalesce((p.etat->'j'->s->>'parti')::boolean,false) then p.etat:=jsonb_set(p.etat,array['j',s::text],(p.etat->'j'->s)-'parti'); if (p.etat->>'tour')::int=s then p:=zigu.chrono(p); end if; return zigu.garde(p,u); end if; return zigu.vue(p)||jsonb_build_object('moi',s); end if;
  if p.etat->>'phase'<>'salon' then return jeu.err('La partie a déjà commencé.'); end if;
  n:=jsonb_array_length(p.etat->'j'); if n>=6 then return jeu.err('La partie est complète : 6 joueurs maximum.'); end if;
  p.etat:=jsonb_set(p.etat,'{j}',(p.etat->'j')||jsonb_build_array(jsonb_build_object('nom',(select pseudo from jeu.joueurs where id=u),'total',0,'etoiles',0,'manches','[]'::jsonb)));
  p.secret:=jsonb_set(p.secret,array['proprio',u::text],to_jsonb(n)); return zigu.garde(p,u); end $$;
create function public.zg_lire(p_code text, p_jeton text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare p zigu.parties; begin select * into p from zigu.parties where code=upper(p_code); if not found then return jeu.err('fini'); end if; return zigu.vue(p)||jsonb_build_object('moi',zigu.siege(p,jeu.qui(p_jeton))); end $$;
create function public.zg_avancer(p_code text, p_jeton text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare p zigu.parties; q zigu.parties; u uuid:=jeu.qui(p_jeton);
begin select * into p from zigu.parties where code=upper(p_code) for update; if not found then return jeu.err('fini'); end if;
  if p.fin is not null and p.fin<=now() then q:=zigu.auto(p); if q.code is not null then return zigu.garde(q,u); end if; end if;
  return zigu.vue(p)||jsonb_build_object('moi',zigu.siege(p,u)); end $$;
create function public.zg_action(p_jeton text, p_code text, p_quoi text, p_a jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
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
  elsif p_quoi='lancer' then if chef and p.etat->>'phase' in ('salon','manche') then
      if jsonb_array_length(p.etat->'j')<2 then return jeu.err('Il faut au moins 2 joueurs.'); end if;
      d:=zigu.distribue(p.etat,p.secret); p.etat:=d->'e'; p.secret:=d->'s'; return zigu.garde(zigu.chrono(p),u); end if;
  elsif p_quoi='rejouer' then if chef and p.etat->>'phase'='fin' then
      -- on repart au salon avec ceux qui sont encore là
      with r as (select k.key,(k.value::text)::int i from jsonb_each(p.secret->'proprio') k where not coalesce((p.etat->'j'->((k.value::text)::int)->>'parti')::boolean,false)), o as (select key,i,row_number() over (order by i)-1 n from r)
        select jsonb_build_object('j',jsonb_agg(jsonb_build_object('nom',p.etat->'j'->i->'nom','total',0,'etoiles',0,'manches','[]'::jsonb) order by n),'p',jsonb_object_agg(key,n)) into d from o;
      p.etat:=jsonb_build_object('phase','salon','opt',p.etat->'opt','n',(p.etat->>'n')::int+1,'j',d->'j'); p.secret:=jsonb_build_object('proprio',d->'p'); p.fin:=null; return zigu.garde(p,u); end if;
  elsif p_quoi in ('poser','garder','tirer','finir') then
    if (p.etat->>'tour')::int is distinct from s then return zigu.vue(p)||jsonb_build_object('moi',s); end if;
    q:=zigu.joue(p,p_quoi,p_a); if q.code is not null then return zigu.garde(q,u); end if;
  end if;
  return zigu.vue(p)||jsonb_build_object('moi',s); end $$;
create function public.zg_classement(p_jeton text default null) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('l',coalesce((select jsonb_agg(jsonb_build_object('nom',nom,'v',victoires,'p',parties,'r',record,'moi',moi) order by victoires desc,record desc,parties) from
    (select j.pseudo nom,s.victoires,s.parties,s.record,j.id=jeu.qui(p_jeton) moi from zigu.scores s join jeu.joueurs j on j.id=s.joueur order by s.victoires desc,s.record desc,s.parties limit 30) z),'[]')) $$;
do $$ declare f record; begin
  for f in select p.oid::regprocedure n,s.nspname s from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='zigu' or s.nspname='public' and p.proname like 'zg\_%' loop
    execute format('revoke all on function %s from public, anon, authenticated',f.n); if f.s='public' then execute format('grant execute on function %s to anon',f.n); end if; end loop; end $$;
