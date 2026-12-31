-- PENALZ, saison des clubs : 7 clubs fixes qu'on rejoint d'un geste, guerre des clubs chaque semaine, matchs entre amis classés, 3630 objets, 252 stades.
-- À lancer après 15_penalz.sql.
create table penalz.guerre(sem date not null, club uuid not null references penalz.clubs on delete cascade, pts int not null default 0, v int not null default 0, primary key(sem,club));
alter table penalz.guerre enable row level security;
alter table penalz.clubs add column rang int;
alter table penalz.joueurs add column prime date;
insert into penalz.clubs(id,nom,cle,tag,blason,kit,ouvert,rang)
  select ('c1b00000-0000-4000-8000-00000000000'||n)::uuid,nom,'club-'||f,tag,jsonb_build_object('logo',f),jsonb_build_object('forme',f),true,n
  from (values(1,'PARADISIA','paradisia','P1'),(2,'LIGHTNING','lightning','L2'),(3,'NECROZ','necroz','N3'),(4,'SOLARIS','solaris','S4'),(5,'DIABLOS','diablos','D5'),(6,'MAGMA','magma','M6'),(7,'ROSWELL','roswell','R7')) x(n,nom,f,tag);
-- l'ancien club Paradisia rejoint le nouveau, avec ses joueurs et ses points ; il n'y a plus de clubs créés à la main
update penalz.clubs c set pts=c.pts+o.pts,v=c.v+o.v,d=c.d+o.d from penalz.clubs o where c.rang=1 and o.rang is null and lower(o.nom)='paradisia';
update penalz.joueurs j set club='c1b00000-0000-4000-8000-000000000001' from penalz.clubs o where j.club=o.id and o.rang is null and lower(o.nom)='paradisia';
delete from penalz.clubs where rang is null;
update penalz.clubs c set tag=t from (values(1,'PRDS'),(2,'LGHT'),(3,'NCRZ'),(4,'SOLR'),(5,'DBLS'),(6,'MGMA'),(7,'RSWL')) x(n,t) where c.rang=n;
update penalz.joueurs set tenue=tenue||'{"club":true}' where club is not null and tenue<>'{}';

create function penalz.semaine(j date default current_date) returns date language sql stable set search_path='' as $$ select date_trunc('week',j::timestamp)::date $$;
create or replace function penalz.genres() returns jsonb language sql immutable set search_path='' as $$ select '{"m":900,"s":500,"b":400,"c":500,"g":400,"t":240,"h":30,"a":120,"o":400,"f":120,"d":20}'::jsonb $$;
-- club d'un objet (1 à 7) ou null : même calcul que penalz-objets.js
create function penalz.objet_club(g text, i int) returns int language sql immutable set search_path='' as $$
  select case when i>=n0 and n%4=3 then 1+((n-3)/4)%7 end from (select n0,case when i%10<5 then d*5+i%10 when i%10<8 then d*3+i%10-5 else d end n from (select n0,i/10-n0/10 d from (select ('{"m":70,"s":40,"b":30,"c":40,"g":40,"t":40,"h":30,"a":30,"o":50,"f":20,"d":20}'::jsonb->>g)::int n0) a) b) c $$;
-- le gardien n'arrête que s'il choisit le bon endroit. jauge : rouge (moins de 12, plus de 92) = raté ; doré (66 à 74) = imparable
create or replace function penalz.resout(z int, k int, g int) returns text language sql immutable set search_path='' as $$
  select case when g<12 or g>92 then case when z in (3,4) then 'poteau' else 'dehors' end when g between 66 and 74 then 'but' when z=k then 'arret' else 'but' end $$;
-- un match ne peut pas durer sans fin : au bout de 60 tirs à égalité, celui qui tirait en second gagne
create or replace function penalz.gagnant(e jsonb) returns int language plpgsql immutable set search_path='' as $$
declare n int:=(e->>'n')::int; pr int:=(e->>'premier')::int; s0 int:=(e->'score'->>0)::int; s1 int:=(e->'score'->>1)::int; r0 int; r1 int; begin
  if n>=10 then if n%2=0 and s0<>s1 then return case when s0>s1 then 0 else 1 end; end if; if n>=60 then return 1-pr; end if; return null; end if;
  r0:=5-(n+case when pr=0 then 1 else 0 end)/2; r1:=5-(n+case when pr=1 then 1 else 0 end)/2;
  if s0>s1+r1 then return 0; elsif s1>s0+r0 then return 1; end if; return null; end $$;
create or replace function penalz.bot_choix(p penalz.parties, s int) returns jsonb language plpgsql set search_path='' as $$
declare niv int:=(p.etat->'j'->s->>'bot')::int; tire boolean:=((p.etat->>'premier')::int+(p.etat->>'n')::int)%2=s; z int:=floor(random()*5)::int; f int; begin
  if tire then return jsonb_build_object('z',z,'g',case when random()<(array[.04,.12,.24])[niv] then 70 when random()<(array[.20,.10,.04])[niv] then 96 else 25+floor(random()*35)::int end); end if;
  -- plus il est fort, plus il lit tes habitudes
  if random()<(array[0,.22,.45])[niv] then select (x->>'z')::int into f from jsonb_array_elements(p.etat->'tirs') x where (x->>'t')::int<>s group by 1 order by count(*) desc, random() limit 1; z:=coalesce(f,z); end if;
  return jsonb_build_object('z',z); end $$;
create or replace function penalz.robot(niv int) returns jsonb language plpgsql set search_path='' as $$
declare g jsonb:=penalz.genres(); t jsonb:='{}'; k text; n int; c penalz.clubs; begin
  for k,n in select key,value::text::int from jsonb_each(g) loop t:=t||jsonb_build_object(k,k||floor(random()*n)::int); end loop; select * into c from penalz.clubs order by random() limit 1;
  return jsonb_build_object('bot',greatest(1,least(3,niv)),'nom','Bot '||(array['Rocco','Zoé','Malik','Nina','Enzo','Lina','Tony','Kenza','Diego','Yuki','Sacha','Moussa'])[1+floor(random()*12)::int],'club',jsonb_build_object('id',c.id,'nom',c.nom,'tag',c.tag,'blason',c.blason,'kit',c.kit),'T',t||jsonb_build_object('peau',floor(random()*10)::int,'tif',floor(random()*15)::int,'num',1+floor(random()*99)::int,'club',random()<.85)); end $$;
-- un match sur deux se joue sur la planète d'un des deux clubs
create function penalz.stade(u1 uuid, u2 uuid) returns int language sql volatile set search_path='' as $$
  select coalesce((select (array[8,9,10,11,12,5,13])[c.rang]+14*floor(random()*18)::int from penalz.joueurs j join penalz.clubs c on c.id=j.club where j.joueur in (u1,u2) and random()<.4 order by random() limit 1),floor(random()*252)::int) $$;
create or replace function penalz.ouvre(g text, u1 uuid, u2 uuid, bot jsonb default null, t text default null, pl int[] default null) returns penalz.parties language plpgsql set search_path='' as $$
declare p penalz.parties; begin
  if random()<.05 then delete from penalz.parties where maj<now()-interval '1 day'; delete from penalz.tournois where maj<now()-interval '2 days'; end if;
  insert into penalz.parties(code,genre,a,b,tournoi,place,fin,etat) values(penalz.code(),g,u1,u2,t,pl,now()+case when g='bot' then interval '100 seconds' else interval '18 seconds' end,penalz.demarre(jsonb_build_object('stade',penalz.stade(u1,u2),'j',jsonb_build_array(penalz.fiche(u1),coalesce(bot,penalz.fiche(u2)))))) returning * into p; return p; end $$;
create or replace function penalz.paye(u uuid, gagne boolean, g text, adv uuid, e jsonb, s int) returns jsonb language plpgsql set search_path='' as $$
declare c penalz.joueurs; nt int:=jsonb_array_length(e->'tirs'); clt boolean:=adv is not null and (g in ('classe','tournoi') or g='amis' and nt>=4); pi int:=0; pk jsonb:='{}'; ti int; bu int; ar int; k text; deja boolean; begin
  if u is null then return null; end if; perform penalz.moi(u);
  select count(*) filter(where (x->>'t')::int=s),count(*) filter(where (x->>'t')::int=s and x->>'r'='but'),count(*) filter(where (x->>'t')::int<>s and x->>'r'='arret') into ti,bu,ar from jsonb_array_elements(e->'tirs') x;
  if clt then deja:=jeu.trop('pz:'||u||adv,12,'1 day'); clt:=not deja; end if; -- 12 matchs classés par jour contre la même personne
  if clt then
    pi:=case when gagne then 100 else 30 end; if gagne then pk:='{"rue":1}'; end if;
  elsif g='bot' and nt>=4 and not jeu.trop('pzs:'||u,20,'1 day') then pi:=case when gagne then 10+15*(e->'j'->(1-s)->>'bot')::int else 8 end; end if;
  update penalz.joueurs set tirs=tirs+ti,buts=buts+bu,arrets=arrets+ar,pts=pts+case when clt and gagne then 3 else 0 end,v=v+(clt and gagne)::int,d=d+(clt and not gagne)::int,serie=case when not clt then serie when gagne then serie+1 else 0 end,record=greatest(record,case when clt and gagne then serie+1 else 0 end),apport=apport+case when clt and gagne and club is not null then 3 else 0 end,pieces=pieces+pi where joueur=u returning * into c;
  if clt and gagne then if c.v%10=0 then pk:=pk||'{"legende":1}'; elsif c.v%5=0 then pk:=pk||'{"pro":1}'; end if; end if;
  for k in select jsonb_object_keys(pk) loop update penalz.joueurs set packs=packs||jsonb_build_object(k,coalesce((packs->>k)::int,0)+1) where joueur=u; end loop;
  if clt and c.club is not null then update penalz.clubs set pts=pts+case when gagne then 3 else 0 end,v=v+gagne::int,d=d+(not gagne)::int where id=c.club;
    if gagne then insert into penalz.guerre(sem,club,pts,v) values(penalz.semaine(),c.club,3,1) on conflict(sem,club) do update set pts=penalz.guerre.pts+3,v=penalz.guerre.v+1; end if; end if;
  return jsonb_build_object('pieces',pi,'packs',pk,'pts',case when clt and gagne then 3 else 0 end,'classe',clt,'serie',c.serie,'deja',coalesce(deja,false)); end $$;
-- le club champion de la semaine passée
create function penalz.champion() returns uuid language sql stable set search_path='' as $$ select g.club from penalz.guerre g join penalz.clubs c on c.id=g.club where g.sem=penalz.semaine()-7 and g.pts>0 order by g.pts desc,g.v desc,c.pts desc,c.rang limit 1 $$;

create or replace function public.pz_moi(p_jeton text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); r jsonb; w int; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u);
  -- un Pack Légende pour chaque joueur qui a marqué des points pour le club champion
  update penalz.joueurs set prime=penalz.semaine(),packs=packs||jsonb_build_object('legende',coalesce((packs->>'legende')::int,0)+1) where joueur=u and club=penalz.champion() and apport>0 and prime is distinct from penalz.semaine(); get diagnostics w=row_count;
  select penalz.fiche(u)||jsonb_build_object('invite',(select hash is null from jeu.joueurs where id=u),'pieces',p.pieces,'packs',p.packs,'serie',p.serie,'cadeau',p.cadeau is distinct from current_date,'prime',w>0,'objets',(select coalesce(jsonb_agg(objet order by quand),'[]') from penalz.objets where joueur=u),
    'rang',case when p.v+p.d>0 then (select 1+count(*) from penalz.joueurs x where (x.pts,x.v,-x.d)>(p.pts,p.v,-p.d)) end,
    'enligne',(select count(*) from penalz.joueurs where vu>now()-interval '45 seconds'),'match',(select code from penalz.parties where (a=u or b=u) and etat->>'phase'='choix' and maj>now()-interval '90 seconds' order by maj desc limit 1)) into r from penalz.joueurs p where p.joueur=u; return r; end $$;
create or replace function public.pz_pack(p_jeton text, p_sorte text, p_quoi text default 'ouvrir') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); c penalz.joueurs; pr int:=(jsonb_build_object('rue',120,'pro',350,'legende',900)->>p_sorte)::int; pb float[]; nb int; i int; x float; r int; k text; n int; o text; l jsonb:='[]'; ne boolean; g jsonb:=penalz.genres(); rb int; cl int; begin
  if u is null then return jeu.err('session'); end if; perform penalz.moi(u); select * into c from penalz.joueurs where joueur=u for update; select rang into cl from penalz.clubs where id=c.club;
  if p_quoi='cadeau' then if c.cadeau is not distinct from current_date then return jeu.err('Ton cadeau du jour est déjà pris. Reviens demain !'); end if; update penalz.joueurs set cadeau=current_date,packs=packs||jsonb_build_object('rue',coalesce((packs->>'rue')::int,0)+1) where joueur=u returning * into c; return jsonb_build_object('ok',true,'pieces',c.pieces,'packs',c.packs); end if;
  if pr is null then return jeu.err('Pack inconnu.'); end if;
  if p_quoi='acheter' then if c.pieces<pr then return jeu.err('Il te manque des pièces.'); end if; update penalz.joueurs set pieces=pieces-pr,packs=packs||jsonb_build_object(p_sorte,coalesce((packs->>p_sorte)::int,0)+1) where joueur=u returning * into c; return jsonb_build_object('ok',true,'pieces',c.pieces,'packs',c.packs); end if;
  if coalesce((c.packs->>p_sorte)::int,0)<1 then return jeu.err('Tu n''as pas ce pack.'); end if;
  if p_sorte='rue' then pb:=array[.72,.94,.99]; nb:=3; elsif p_sorte='pro' then pb:=array[.45,.83,.96]; nb:=4; else pb:=array[.20,.65,.90]; nb:=5; end if;
  for i in 1..nb loop
    x:=random(); if i=1 and p_sorte='pro' then x:=pb[1]+x*(1-pb[1]); elsif i=1 and p_sorte='legende' then x:=pb[2]+x*(1-pb[2]); end if; r:=case when x<pb[1] then 0 when x<pb[2] then 1 when x<pb[3] then 2 else 3 end;
    select key,value::text::int into k,n from jsonb_each(g) order by -ln(1-random())/sqrt(value::text::int) limit 1; o:=null;
    -- un objet sur quatre vient du vestiaire de ton club
    if cl is not null and random()<.25 then select k||v into o from generate_series(3,n-1) v where penalz.rarete(v)=r and penalz.objet_club(k,v)=cl order by random() limit 1; end if;
    if o is null then select k||v into o from generate_series(3,n-1) v where penalz.rarete(v)=r order by random() limit 1; end if;
    insert into penalz.objets(joueur,objet) values(u,o) on conflict do nothing; ne:=found; rb:=case when ne then 0 else (array[10,25,70,200])[r+1] end; if not ne then update penalz.joueurs set pieces=pieces+rb where joueur=u; end if;
    l:=l||jsonb_build_object('o',o,'n',ne,'p',rb); end loop;
  update penalz.joueurs set packs=packs||jsonb_build_object(p_sorte,(packs->>p_sorte)::int-1) where joueur=u returning * into c; return jsonb_build_object('objets',l,'pieces',c.pieces,'packs',c.packs); end $$;
create or replace function public.pz_classement(p_quoi text, p_jeton text default null) returns jsonb language sql stable security definer set search_path='' as $$
  select case when p_quoi='clubs' then (select coalesce(jsonb_agg(x order by x.r),'[]') from (select row_number() over (order by c.pts desc,c.v desc,c.d,c.rang) r,c.id,c.nom,c.tag,c.blason,c.pts,c.v,c.d,coalesce(w.pts,0) sem,c.id=penalz.champion() champion,(select count(*) from penalz.joueurs j where j.club=c.id) n,(select jsonb_build_object('nom',k.pseudo,'apport',j.apport) from penalz.joueurs j join jeu.joueurs k on k.id=j.joueur where j.club=c.id and j.apport>0 order by j.apport desc limit 1) star,c.id=(select club from penalz.joueurs where joueur=jeu.qui(p_jeton)) moi from penalz.clubs c left join penalz.guerre w on w.club=c.id and w.sem=penalz.semaine()) x)
  else (select coalesce(jsonb_agg(x order by x.r),'[]') from (select * from (select row_number() over (order by case when p_quoi='ratio' then p.v::float/greatest(1,p.v+p.d) else p.pts end desc,p.v desc,p.d,p.buts desc,p.joueur) r,p.joueur id,j.pseudo nom,p.pts,p.v,p.d,p.record,c.tag,c.blason,p.joueur=jeu.qui(p_jeton) moi from penalz.joueurs p join jeu.joueurs j on j.id=p.joueur left join penalz.clubs c on c.id=p.club where case when p_quoi='ratio' then p.v+p.d>=5 else p.v+p.d>0 or p.tirs>0 end) y where y.r<=100 or y.moi) x) end $$;
create or replace function penalz.club_vue(c uuid, u uuid) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',c.id,'nom',c.nom,'tag',c.tag,'blason',c.blason,'kit',c.kit,'pts',c.pts,'v',c.v,'d',c.d,'sem',coalesce((select w.pts from penalz.guerre w where w.club=c.id and w.sem=penalz.semaine()),0),'champion',c.id=penalz.champion(),'rang',(select 1+count(*) from penalz.clubs x where (x.pts,x.v,-x.d,-x.rang)>(c.pts,c.v,-c.d,-c.rang)),'membre',exists(select 1 from penalz.joueurs where joueur=u and club=c.id),'n',(select count(*) from penalz.joueurs where club=c.id),
    'membres',(select coalesce(jsonb_agg(m),'[]') from (select j.joueur id,k.pseudo nom,j.pts,j.v,j.d,j.apport,j.vu>now()-interval '45 seconds' enligne from penalz.joueurs j join jeu.joueurs k on k.id=j.joueur where j.club=c.id order by j.apport desc,j.vu desc limit 100) m)) from penalz.clubs c where c.id=club_vue.c $$;
create or replace function public.pz_club(p_jeton text, p_quoi text, p_a jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); j penalz.joueurs; i uuid; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u); select * into j from penalz.joueurs where joueur=u;
  if p_a->>'id' ~ '^[0-9a-f-]{36}$' then i:=(p_a->>'id')::uuid; end if;
  if p_quoi='lire' then return coalesce(penalz.club_vue(coalesce(i,j.club),u),'{"aucun":true}');
  elsif p_quoi='rejoindre' then if not exists(select 1 from penalz.clubs where id=i) then return jeu.err('Ce club n''existe pas.'); end if; if j.club is not distinct from i then return penalz.club_vue(i,u); end if;
    if j.club is not null and jeu.trop('pzclub:'||u,6,'1 day') then return jeu.err('Tu as déjà beaucoup changé de club aujourd''hui. Reviens demain !'); end if;
    update penalz.joueurs set club=i,apport=0,tenue=case when tenue='{}' then tenue else tenue||'{"club":true}' end where joueur=u; return penalz.club_vue(i,u);
  elsif p_quoi='quitter' then update penalz.joueurs set club=null,apport=0 where joueur=u; return '{"aucun":true}'; end if;
  return jeu.err('Impossible.'); end $$;
-- petites retouches des autres fonctions : numéros d'objets à 3 chiffres, 252 stades, stade d'une planète à la revanche
do $$ declare f text; begin
  f:=pg_get_functiondef('public.pz_tenue(text,jsonb)'::regprocedure); f:=replace(f,'[0-9]{1,2}$','[0-9]{1,3}$'); execute f;
  f:=pg_get_functiondef('public.pz_action(text,text,text,jsonb)'::regprocedure); f:=replace(replace(f,'floor(random()*8)::int','penalz.stade(p.a,p.b)'),'penalz.ent(p_a->>''i'',7)','penalz.ent(p_a->>''i'',251)'); execute f;
  f:=pg_get_functiondef('public.pz_creer(text,text,jsonb)'::regprocedure); f:=replace(f,'floor(random()*8)::int','penalz.stade(u,null)'); execute f; end $$;
drop function public.pz_boite(text); drop function penalz.gros(text); drop function penalz.blason_ok(jsonb); drop function penalz.kit_ok(jsonb);
delete from penalz.boite;
-- les derniers matchs entre amis, joués avant qu'ils comptent, entrent au classement
do $$ declare p penalz.parties; g uuid; q uuid; begin for p in select * from penalz.parties where genre='amis' and etat->>'phase'='fin' and a is not null and b is not null and jsonb_array_length(etat->'tirs')>=4 loop
  g:=case when (p.etat->>'gagnant')::int=0 then p.a else p.b end; q:=case when g=p.a then p.b else p.a end;
  update penalz.joueurs set pts=pts+3,v=v+1,serie=serie+1,record=greatest(record,serie+1),apport=apport+case when club is not null then 3 else 0 end where joueur=g; update penalz.joueurs set d=d+1,serie=0 where joueur=q;
  update penalz.clubs set pts=pts+3,v=v+1 where id=(select club from penalz.joueurs where joueur=g); update penalz.clubs set d=d+1 where id=(select club from penalz.joueurs where joueur=q);
  insert into penalz.guerre(sem,club,pts,v) select penalz.semaine(),club,3,1 from penalz.joueurs where joueur=g and club is not null on conflict(sem,club) do update set pts=penalz.guerre.pts+3,v=penalz.guerre.v+1; end loop; end $$;
revoke all on all functions in schema penalz from public;
do $$ declare f regprocedure; begin for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'pz\_%' loop execute format('revoke all on function %s from public, authenticated',f); execute format('grant execute on function %s to anon',f); end loop; end $$;
