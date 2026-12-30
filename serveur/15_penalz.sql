-- PENALZ : pénaltys en ligne, clubs, tournois, packs. Tout vit dans le schéma privé "penalz" ; le navigateur n'a droit qu'aux fonctions public.pz_*.
-- Les comptes (jeu.joueurs, jeu.sessions) sont ceux des autres jeux. Les choix restent secrets sur le serveur jusqu'à ce que les deux aient joué.
create schema penalz;
revoke all on schema penalz from public;
create table penalz.clubs(id uuid primary key default gen_random_uuid(), nom text not null, cle text not null unique, tag text not null unique, blason jsonb not null, kit jsonb not null, capitaine uuid references jeu.joueurs on delete set null, ouvert boolean not null default false, pts int not null default 0, v int not null default 0, d int not null default 0, cree timestamptz not null default now());
create table penalz.joueurs(joueur uuid primary key references jeu.joueurs on delete cascade, pts int not null default 0, v int not null default 0, d int not null default 0, serie int not null default 0, record int not null default 0, tirs int not null default 0, buts int not null default 0, arrets int not null default 0, coupes int not null default 0, pieces int not null default 150, packs jsonb not null default '{"rue":2,"pro":1}', tenue jsonb not null default '{}', club uuid references penalz.clubs on delete set null, apport int not null default 0, cadeau date, vu timestamptz not null default now());
create index on penalz.joueurs(pts desc, v desc); create index on penalz.joueurs(club); create index on penalz.joueurs(vu); create index on penalz.clubs(pts desc);
create table penalz.objets(joueur uuid references jeu.joueurs on delete cascade, objet text, quand timestamptz not null default now(), primary key(joueur,objet));
create table penalz.boite(id bigint generated always as identity primary key, pour uuid not null references jeu.joueurs on delete cascade, genre text not null, de uuid references jeu.joueurs on delete cascade, club uuid references penalz.clubs on delete cascade, lu boolean not null default false, quand timestamptz not null default now());
create index on penalz.boite(pour); create index on penalz.boite(de); create index on penalz.boite(club);
create table penalz.parties(code text primary key, genre text not null, a uuid references jeu.joueurs on delete set null, b uuid references jeu.joueurs on delete set null, tournoi text, place int[], version int not null default 1, fin timestamptz, etat jsonb not null, secret jsonb not null default '{}', maj timestamptz not null default now());
create index on penalz.parties(maj); create index on penalz.parties(a); create index on penalz.parties(b); create index on penalz.parties(tournoi);
create table penalz.file(joueur uuid primary key references jeu.joueurs on delete cascade, depuis timestamptz not null default now(), vu timestamptz not null default now(), code text);
create table penalz.tournois(code text primary key, genre text not null, hote uuid references jeu.joueurs on delete set null, version int not null default 1, etat jsonb not null, secret jsonb not null default '{}', cree timestamptz not null default now(), maj timestamptz not null default now());
create index on penalz.tournois(maj);
do $$ declare t text; begin foreach t in array array['clubs','joueurs','objets','boite','parties','file','tournois'] loop execute format('alter table penalz.%I enable row level security',t); end loop; end $$;

create function penalz.code() returns text language plpgsql set search_path='' as $$
declare c text; b bytea; i int; begin loop b:=extensions.gen_random_bytes(5); c:=''; for i in 0..4 loop c:=c||substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',get_byte(b,i)%32+1,1); end loop;
  exit when not exists(select 1 from penalz.parties where code=c) and not exists(select 1 from penalz.tournois where code=c) and not exists(select 1 from zigu.parties where code=c) and not exists(select 1 from jeu.parties where code=c); end loop; return c; end $$;
create function penalz.moi(u uuid) returns void language sql set search_path='' as $$ insert into penalz.joueurs(joueur) values(u) on conflict(joueur) do update set vu=now() $$;
create function penalz.genres() returns jsonb language sql immutable set search_path='' as $$ select '{"m":70,"s":40,"b":30,"c":40,"g":40,"t":40,"h":30,"a":30,"o":50,"f":20,"d":20}'::jsonb $$;
create function penalz.rarete(i int) returns int language sql immutable set search_path='' as $$ select case when i%10<5 then 0 when i%10<8 then 1 when i%10=8 then 2 else 3 end $$;
create function penalz.coul(c text, d text) returns text language sql immutable set search_path='' as $$ select case when c ~ '^#[0-9a-fA-F]{6}$' then lower(c) else d end $$;
create function penalz.ent(c text, m int) returns int language sql immutable set search_path='' as $$ select case when c ~ '^[0-9]{1,4}$' then least(c::int,m) else 0 end $$;
create function penalz.blason_ok(b jsonb) returns jsonb language sql immutable set search_path='' as $$ select jsonb_build_object('f',penalz.ent(b->>'f',4),'m',penalz.ent(b->>'m',4),'s',penalz.ent(b->>'s',11),'a',penalz.coul(b->>'a','#17171a'),'b',penalz.coul(b->>'b','#ff6a1a'),'c',penalz.coul(b->>'c','#ffffff')) $$;
create function penalz.kit_ok(k jsonb) returns jsonb language sql immutable set search_path='' as $$ select jsonb_build_object('m',case when k->>'m' in ('uni','rayures','cerceaux','bande','moitie','degrade','pinstripe','epaules','damier','chevrons','camouflage','eclats','relief','etoiles','hexagones','bento','tag','peinture','flammes','eclairs') then k->>'m' else 'uni' end,'a',penalz.coul(k->>'a','#17171a'),'b',penalz.coul(k->>'b','#ff6a1a'),'c',penalz.coul(k->>'c','#ffffff'),'n',penalz.coul(k->>'n','#ffffff'),'g',penalz.ent(k->>'g',99)) $$;
-- ce que les autres voient d'un joueur
create function penalz.fiche(u uuid) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',j.id,'nom',j.pseudo,'pts',coalesce(p.pts,0),'v',coalesce(p.v,0),'d',coalesce(p.d,0),'record',coalesce(p.record,0),'buts',coalesce(p.buts,0),'tirs',coalesce(p.tirs,0),'arrets',coalesce(p.arrets,0),'coupes',coalesce(p.coupes,0),'T',coalesce(p.tenue,'{}'),'club',case when c.id is not null then jsonb_build_object('id',c.id,'nom',c.nom,'tag',c.tag,'blason',c.blason,'kit',c.kit) end)
  from jeu.joueurs j left join penalz.joueurs p on p.joueur=j.id left join penalz.clubs c on c.id=p.club where j.id=u $$;
create function penalz.robot(niv int) returns jsonb language plpgsql set search_path='' as $$
declare g jsonb:=penalz.genres(); t jsonb:='{}'; k text; n int; begin
  for k,n in select key,value::text::int from jsonb_each(g) loop t:=t||jsonb_build_object(k,k||floor(random()*n)::int); end loop;
  return jsonb_build_object('bot',greatest(1,least(3,niv)),'nom','Bot '||(array['Rocco','Zoé','Malik','Nina','Enzo','Lina','Tony','Kenza','Diego','Yuki','Sacha','Moussa'])[1+floor(random()*12)::int],'T',t||jsonb_build_object('peau',floor(random()*10)::int,'tif',floor(random()*15)::int,'num',1+floor(random()*99)::int,'club',false)); end $$;

-- ---------- un match ----------
create function penalz.siege(p penalz.parties, u uuid) returns int language sql immutable set search_path='' as $$ select case when p.a=u then 0 when p.b=u then 1 end $$;
create function penalz.vue(p penalz.parties) returns jsonb language sql volatile set search_path='' as $$ select p.etat||jsonb_build_object('g','pz','code',p.code,'genre',p.genre,'v',p.version,'tournoi',p.tournoi,'fin',extract(epoch from p.fin)*1000,'t',extract(epoch from clock_timestamp())*1000) $$;
create function penalz.pour(p penalz.parties, u uuid) returns jsonb language sql volatile set search_path='' as $$
  select penalz.vue(p)||jsonb_build_object('moi',penalz.siege(p,u),'choisi',p.secret->'choix'->(penalz.siege(p,u)::text),'gains',p.secret->'gains'->(penalz.siege(p,u)::text)) $$;
create function penalz.garde(p penalz.parties, u uuid) returns jsonb language plpgsql set search_path='' as $$
begin p.version:=p.version+1; update penalz.parties set etat=p.etat,secret=p.secret,fin=p.fin,a=p.a,b=p.b,version=p.version,maj=now() where code=p.code; perform realtime.send(penalz.vue(p),'etat','p:'||p.code,true); return penalz.pour(p,u); end $$;
create function penalz.demarre(e jsonb) returns jsonb language sql volatile set search_path='' as $$
  select e||jsonb_build_object('phase','choix','tirs','[]'::jsonb,'score','[0,0]'::jsonb,'premier',floor(random()*2)::int,'n',0,'pret','[false,false]'::jsonb,'revanche','[false,false]'::jsonb,'manche',coalesce((e->>'manche')::int,0)+1,'debut',extract(epoch from now()+interval '6 seconds')*1000) $$;
create function penalz.ouvre(g text, u1 uuid, u2 uuid, bot jsonb default null, t text default null, pl int[] default null) returns penalz.parties language plpgsql set search_path='' as $$
declare p penalz.parties; begin
  if random()<.05 then delete from penalz.parties where maj<now()-interval '1 day'; delete from penalz.tournois where maj<now()-interval '2 days'; end if;
  insert into penalz.parties(code,genre,a,b,tournoi,place,fin,etat) values(penalz.code(),g,u1,u2,t,pl,now()+case when g='bot' then interval '100 seconds' else interval '18 seconds' end,penalz.demarre(jsonb_build_object('stade',floor(random()*8)::int,'j',jsonb_build_array(penalz.fiche(u1),coalesce(bot,penalz.fiche(u2)))))) returning * into p; return p; end $$;

-- résultat d'un tir. zones : 0 lucarne gauche, 1 lucarne droite, 2 milieu, 3 ras gauche, 4 ras droite (vu du tireur). g : jauge 0-100.
create function penalz.resout(z int, k int, g int) returns text language sql immutable set search_path='' as $$
  select case when g>92 and z in (0,1) then 'dehors' when g>92 and z in (3,4) then 'poteau' when z=k then 'arret' when z<>2 and k<>2 and z%3=k%3 and g not between 62 and 78 then 'arret' when g<25 and k=2 then 'arret' else 'but' end $$;
-- z%3 : 0 et 3 → gauche (0) ; 1 et 4 → droite (1)
create function penalz.gagnant(e jsonb) returns int language plpgsql immutable set search_path='' as $$
declare n int:=(e->>'n')::int; pr int:=(e->>'premier')::int; s0 int:=(e->'score'->>0)::int; s1 int:=(e->'score'->>1)::int; r0 int; r1 int; begin
  if n>=10 then if n%2=0 and s0<>s1 then return case when s0>s1 then 0 else 1 end; end if; return null; end if;
  r0:=5-(n+case when pr=0 then 1 else 0 end)/2; r1:=5-(n+case when pr=1 then 1 else 0 end)/2;
  if s0>s1+r1 then return 0; elsif s1>s0+r0 then return 1; end if; return null; end $$;
create function penalz.bot_choix(p penalz.parties, s int) returns jsonb language plpgsql set search_path='' as $$
declare niv int:=(p.etat->'j'->s->>'bot')::int; tire boolean:=((p.etat->>'premier')::int+(p.etat->>'n')::int)%2=s; z int:=floor(random()*5)::int; f int; begin
  if tire then return jsonb_build_object('z',z,'g',case when random()<(array[.15,.4,.65])[niv] then 70 when random()<(array[.16,.08,.03])[niv] then 96 else 30+floor(random()*30)::int end); end if;
  -- plus il est fort, plus il lit tes habitudes
  if random()<(array[0,.15,.38])[niv] then select (x->>'z')::int into f from jsonb_array_elements(p.etat->'tirs') x where (x->>'t')::int<>s group by 1 order by count(*) desc, random() limit 1; z:=coalesce(f,z); end if;
  return jsonb_build_object('z',z); end $$;

create function penalz.paye(u uuid, gagne boolean, g text, adv uuid, e jsonb, s int) returns jsonb language plpgsql set search_path='' as $$
declare c penalz.joueurs; clt boolean:=g in ('classe','tournoi') and adv is not null; pi int:=0; pk jsonb:='{}'; ti int; bu int; ar int; k text; deja boolean; begin
  if u is null then return null; end if; perform penalz.moi(u);
  select count(*) filter(where (x->>'t')::int=s),count(*) filter(where (x->>'t')::int=s and x->>'r'='but'),count(*) filter(where (x->>'t')::int<>s and x->>'r'='arret') into ti,bu,ar from jsonb_array_elements(e->'tirs') x;
  if clt then deja:=jeu.trop('pz:'||u||adv,6,'1 day'); clt:=not deja; end if; -- pas de classement gonflé à deux
  if clt then
    pi:=case when gagne then 100 else 30 end; if gagne then pk:='{"rue":1}'; end if;
  elsif g<>'tournoi' and not coalesce(deja,false) and jsonb_array_length(e->'tirs')>=4 and not jeu.trop('pzs:'||u,20,'1 day') then pi:=case when g='bot' then case when gagne then 10+15*(e->'j'->(1-s)->>'bot')::int else 8 end else case when gagne then 50 else 20 end end; end if;
  update penalz.joueurs set tirs=tirs+ti,buts=buts+bu,arrets=arrets+ar,pts=pts+case when clt and gagne then 3 else 0 end,v=v+(clt and gagne)::int,d=d+(clt and not gagne)::int,serie=case when not clt then serie when gagne then serie+1 else 0 end,record=greatest(record,case when clt and gagne then serie+1 else 0 end),apport=apport+case when clt and gagne and club is not null then 3 else 0 end,pieces=pieces+pi where joueur=u returning * into c;
  if clt and gagne then if c.v%10=0 then pk:=pk||'{"legende":1}'; elsif c.v%5=0 then pk:=pk||'{"pro":1}'; end if; end if;
  for k in select jsonb_object_keys(pk) loop update penalz.joueurs set packs=packs||jsonb_build_object(k,coalesce((packs->>k)::int,0)+1) where joueur=u; end loop;
  if clt and c.club is not null then update penalz.clubs set pts=pts+case when gagne then 3 else 0 end,v=v+gagne::int,d=d+(not gagne)::int where id=c.club; end if;
  return jsonb_build_object('pieces',pi,'packs',pk,'pts',case when clt and gagne then 3 else 0 end,'classe',clt,'serie',c.serie,'deja',coalesce(deja,false)); end $$;

create function penalz.finit(p penalz.parties, g int) returns penalz.parties language plpgsql set search_path='' as $$
begin
  p.etat:=p.etat||jsonb_build_object('phase','fin','gagnant',g); p.fin:=null;
  p.secret:=jsonb_build_object('gains',jsonb_build_object('0',penalz.paye(p.a,g=0,p.genre,p.b,p.etat,0),'1',penalz.paye(p.b,g=1,p.genre,p.a,p.etat,1)));
  return p; end $$;
create function penalz.choisit(p penalz.parties, s int, c jsonb) returns penalz.parties language sql immutable set search_path='' as $$
  select (jsonb_populate_record(p,jsonb_build_object('secret',jsonb_set(jsonb_set(p.secret,'{choix}',coalesce(p.secret->'choix','{}')),array['choix',s::text],c),'etat',jsonb_set(p.etat,array['pret',s::text],'true')))).* $$;
create function penalz.tire(p penalz.parties, retard boolean) returns penalz.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; n int:=(e->>'n')::int; t int:=((e->>'premier')::int+n)%2; i int; c jsonb; z int; k int; g int; r text; w int; ab jsonb:=coalesce(p.secret->'absent','[0,0]'); begin
  for i in 0..1 loop if e->'j'->i ? 'bot' and not (e->'pret'->>i)::boolean then p:=penalz.choisit(p,i,penalz.bot_choix(p,i)); end if; end loop; e:=p.etat;
  if not retard and not ((e->'pret'->>0)::boolean and (e->'pret'->>1)::boolean) then return p; end if;
  for i in 0..1 loop
    if (e->'pret'->>i)::boolean then ab:=jsonb_set(ab,array[i::text],'0'); else
      ab:=jsonb_set(ab,array[i::text],to_jsonb((ab->>i)::int+1)); p:=penalz.choisit(p,i,case when i=t then jsonb_build_object('z',floor(random()*5)::int,'g',20) else '{"z":2}'::jsonb end); end if; end loop;
  c:=p.secret->'choix'; z:=(c->(t::text)->>'z')::int; g:=coalesce((c->(t::text)->>'g')::int,50); k:=(c->((1-t)::text)->>'z')::int; r:=penalz.resout(z,k,g);
  e:=e||jsonb_build_object('n',n+1,'tirs',(e->'tirs')||jsonb_build_object('t',t,'z',z,'k',k,'g',g,'r',r),'pret','[false,false]'::jsonb,'debut',extract(epoch from now()+interval '6400 milliseconds')*1000);
  if r='but' then e:=jsonb_set(e,array['score',t::text],to_jsonb((e->'score'->>t)::int+1)); end if;
  p.etat:=e; p.secret:=(p.secret-'choix')||jsonb_build_object('absent',ab); p.fin:=now()+case when p.genre='bot' then interval '100 seconds' else interval '18400 milliseconds' end;
  w:=penalz.gagnant(e); if (ab->>0)::int>=2 and (ab->>1)::int>=2 then w:=coalesce(w,floor(random()*2)::int); elsif (ab->>0)::int>=2 then w:=1; elsif (ab->>1)::int>=2 then w:=0; end if;
  if (ab->>0)::int>=2 or (ab->>1)::int>=2 then p.etat:=p.etat||'{"abandon":true}'; end if;
  if w is not null then p:=penalz.finit(p,w); end if; return p; end $$;

-- ---------- tournois ----------
create function penalz.tvue(t penalz.tournois) returns jsonb language sql volatile set search_path='' as $$ select t.etat||jsonb_build_object('g','pt','code',t.code,'genre',t.genre,'v',t.version,'hote',t.secret->'j'->>(t.hote::text),'t',extract(epoch from clock_timestamp())*1000) $$;
create function penalz.tpour(t penalz.tournois, u uuid) returns jsonb language sql volatile set search_path='' as $$ select penalz.tvue(t)||jsonb_build_object('moi',(t.secret->'j'->>u::text)::int) $$;
create function penalz.tgarde(t penalz.tournois, u uuid) returns jsonb language plpgsql set search_path='' as $$
begin t.version:=t.version+1; update penalz.tournois set etat=t.etat,secret=t.secret,hote=t.hote,version=t.version,maj=now() where code=t.code; perform realtime.send(penalz.tvue(t),'etat','p:'||t.code,true); return penalz.tpour(t,u); end $$;
create function penalz.tqui(t penalz.tournois, i int) returns uuid language sql immutable set search_path='' as $$ select key::uuid from jsonb_each_text(t.secret->'j') where value::int=i $$;
-- inscrit le résultat d'une case puis ouvre la suivante quand ses deux joueurs sont connus
create function penalz.tcase(t penalz.tournois, r int, i int, g int, sc jsonb) returns penalz.tournois language plpgsql set search_path='' as $$
declare e jsonb:=t.etat; w int; m jsonb; nb int:=jsonb_array_length(e->'tours'); a int; b int; p penalz.parties; ua uuid; ub uuid; x int; begin
  m:=e->'tours'->r->i; w:=(m->case when g=0 then 'a' else 'b' end)::int; e:=jsonb_set(e,array['tours',r::text,i::text],m||jsonb_build_object('w',w,'s',sc));
  if r+1>=nb then e:=e||jsonb_build_object('phase','fin','gagnant',w); t.etat:=e; ua:=penalz.tqui(t,w);
    if ua is not null then update penalz.joueurs set coupes=coupes+1,pieces=pieces+(e->>'taille')::int*40,packs=packs||case when (e->>'taille')::int=8 then jsonb_build_object('legende',coalesce((packs->>'legende')::int,0)+1) else jsonb_build_object('pro',coalesce((packs->>'pro')::int,0)+1) end where joueur=ua; end if; return t; end if;
  e:=jsonb_set(e,array['tours',(r+1)::text,(i/2)::text,case when i%2=0 then 'a' else 'b' end],to_jsonb(w)); t.etat:=e; return penalz.tlance(t,r+1,i/2); end $$;
create function penalz.tlance(t penalz.tournois, r int, i int) returns penalz.tournois language plpgsql set search_path='' as $$
declare e jsonb:=t.etat; m jsonb:=e->'tours'->r->i; a int:=(m->>'a')::int; b int:=(m->>'b')::int; ua uuid; ub uuid; p penalz.parties; x int; y int; begin
  if a is null or b is null or m ? 'code' or m ? 'w' then return t; end if; ua:=penalz.tqui(t,a); ub:=penalz.tqui(t,b);
  if ua is null and ub is null then x:=2+floor(random()*3)::int; y:=x-1; return penalz.tcase(t,r,i,case when random()<.5 then 0 else 1 end,case when random()<.5 then jsonb_build_array(x,y) else jsonb_build_array(x,y) end); end if;
  if ua is null then p:=penalz.ouvre('tournoi',ub,null,e->'j'->a,t.code,array[r,i,1]); else p:=penalz.ouvre('tournoi',ua,ub,case when ub is null then e->'j'->b end,t.code,array[r,i,0]); end if;
  t.etat:=jsonb_set(e,array['tours',r::text,i::text],m||jsonb_build_object('code',p.code)); return t; end $$;
create function penalz.tdepart(t penalz.tournois) returns penalz.tournois language plpgsql set search_path='' as $$
declare e jsonb:=t.etat; n int:=(e->>'taille')::int; o int[]; l jsonb:='[]'; q int; i int; begin
  while jsonb_array_length(e->'j')<n loop e:=jsonb_set(e,'{j}',(e->'j')||penalz.robot(1+floor(random()*3)::int)); end loop;
  select array_agg(v order by random()) into o from generate_series(0,n-1) v; q:=n/2;
  while q>=1 loop l:=l||jsonb_build_array((select jsonb_agg(case when q=n/2 then jsonb_build_object('a',o[k*2+1],'b',o[k*2+2]) else '{}'::jsonb end) from generate_series(0,q-1) k)); q:=q/2; end loop;
  t.etat:=e||jsonb_build_object('phase','jeu','tours',l); for i in 0..n/2-1 loop t:=penalz.tlance(t,0,i); end loop; return t; end $$;
create function penalz.apres(p penalz.parties) returns void language plpgsql set search_path='' as $$
declare t penalz.tournois; g int; begin
  if p.tournoi is null or p.etat->>'phase'<>'fin' then return; end if; select * into t from penalz.tournois where code=p.tournoi for update; if not found or t.etat->'tours'->p.place[1]->p.place[2] ? 'w' then return; end if;
  g:=(p.etat->>'gagnant')::int; if p.place[3]=1 then t:=penalz.tcase(t,p.place[1],p.place[2],1-g,jsonb_build_array(p.etat->'score'->1,p.etat->'score'->0)); else t:=penalz.tcase(t,p.place[1],p.place[2],g,p.etat->'score'); end if; perform penalz.tgarde(t,null); end $$;

-- ---------- fonctions ouvertes au navigateur ----------
create function public.pz_moi(p_jeton text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); r jsonb; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u);
  select penalz.fiche(u)||jsonb_build_object('invite',(select hash is null from jeu.joueurs where id=u),'pieces',p.pieces,'packs',p.packs,'serie',p.serie,'cadeau',p.cadeau is distinct from current_date,'objets',(select coalesce(jsonb_agg(objet order by quand),'[]') from penalz.objets where joueur=u),
    'capitaine',exists(select 1 from penalz.clubs where capitaine=u),'boite',(select count(*) from penalz.boite where pour=u and not lu),'rang',case when p.v>0 then (select 1+count(*) from penalz.joueurs x where (x.pts,x.v,-x.d)>(p.pts,p.v,-p.d)) end,
    'enligne',(select count(*) from penalz.joueurs where vu>now()-interval '45 seconds'),'match',(select code from penalz.parties where (a=u or b=u) and etat->>'phase'='choix' and maj>now()-interval '90 seconds' order by maj desc limit 1)) into r from penalz.joueurs p where p.joueur=u; return r; end $$;
create function public.pz_tenue(p_jeton text, p_t jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); g jsonb:=penalz.genres(); k text; n int; t jsonb:='{}'; v text; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u);
  for k,n in select key,value::text::int from jsonb_each(g) loop v:=p_t->>k; if v ~ ('^'||k||'[0-9]{1,2}$') and substr(v,2)::int<n and (substr(v,2)::int<3 or exists(select 1 from penalz.objets where joueur=u and objet=v)) then t:=t||jsonb_build_object(k,v); end if; end loop;
  t:=t||jsonb_build_object('peau',penalz.ent(p_t->>'peau',9),'tif',penalz.ent(p_t->>'tif',14),'num',greatest(1,penalz.ent(p_t->>'num',99)),'club',coalesce(p_t->>'club','true')<>'false'); update penalz.joueurs set tenue=t where joueur=u; return jsonb_build_object('T',t); end $$;
create function public.pz_pack(p_jeton text, p_sorte text, p_quoi text default 'ouvrir') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); c penalz.joueurs; pr int:=(jsonb_build_object('rue',120,'pro',350,'legende',900)->>p_sorte)::int; pb float[]; nb int; i int; x float; r int; k text; n int; o text; l jsonb:='[]'; ne boolean; g jsonb:=penalz.genres(); rb int; begin
  if u is null then return jeu.err('session'); end if; perform penalz.moi(u); select * into c from penalz.joueurs where joueur=u for update;
  if p_quoi='cadeau' then if c.cadeau is not distinct from current_date then return jeu.err('Ton cadeau du jour est déjà pris. Reviens demain !'); end if; update penalz.joueurs set cadeau=current_date,packs=packs||jsonb_build_object('rue',coalesce((packs->>'rue')::int,0)+1) where joueur=u; return '{"ok":true}'; end if;
  if pr is null then return jeu.err('Pack inconnu.'); end if;
  if p_quoi='acheter' then if c.pieces<pr then return jeu.err('Il te manque des pièces.'); end if; update penalz.joueurs set pieces=pieces-pr,packs=packs||jsonb_build_object(p_sorte,coalesce((packs->>p_sorte)::int,0)+1) where joueur=u; return '{"ok":true}'; end if;
  if coalesce((c.packs->>p_sorte)::int,0)<1 then return jeu.err('Tu n''as pas ce pack.'); end if;
  if p_sorte='rue' then pb:=array[.72,.94,.99]; nb:=3; elsif p_sorte='pro' then pb:=array[.45,.83,.96]; nb:=4; else pb:=array[.20,.65,.90]; nb:=5; end if;
  for i in 1..nb loop
    x:=random(); if i=1 and p_sorte='pro' then x:=pb[1]+x*(1-pb[1]); elsif i=1 and p_sorte='legende' then x:=pb[2]+x*(1-pb[2]); end if; r:=case when x<pb[1] then 0 when x<pb[2] then 1 when x<pb[3] then 2 else 3 end;
    select key,value::text::int into k,n from jsonb_each(g) order by -ln(1-random())/value::text::int limit 1;
    select k||v into o from generate_series(3,n-1) v where penalz.rarete(v)=r order by random() limit 1;
    insert into penalz.objets(joueur,objet) values(u,o) on conflict do nothing; ne:=found; rb:=case when ne then 0 else (array[10,25,70,200])[r+1] end; if not ne then update penalz.joueurs set pieces=pieces+rb where joueur=u; end if;
    l:=l||jsonb_build_object('o',o,'n',ne,'p',rb); end loop;
  update penalz.joueurs set packs=packs||jsonb_build_object(p_sorte,(packs->>p_sorte)::int-1) where joueur=u returning * into c; return jsonb_build_object('objets',l,'pieces',c.pieces,'packs',c.packs); end $$;

create function public.pz_chercher(p_jeton text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); f penalz.file; o uuid; p penalz.parties; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u); perform pg_advisory_xact_lock(7815);
  select * into f from penalz.file where joueur=u; if f.code is not null then delete from penalz.file where joueur=u; select * into p from penalz.parties where code=f.code; if p.etat->>'phase'='choix' then return penalz.pour(p,u); end if; end if;
  delete from penalz.file where vu<now()-interval '9 seconds' and joueur<>u;
  select joueur into o from penalz.file where joueur<>u and code is null order by depuis limit 1 for update;
  if o is not null then p:=penalz.ouvre('classe',o,u); update penalz.file set code=p.code,vu=now()+interval '15 seconds' where joueur=o; delete from penalz.file where joueur=u; return penalz.pour(p,u); end if;
  insert into penalz.file(joueur) values(u) on conflict(joueur) do update set vu=now(),code=null; return jsonb_build_object('attente',true,'enligne',(select count(*) from penalz.joueurs where vu>now()-interval '45 seconds')); end $$;
create function public.pz_annuler(p_jeton text) returns jsonb language sql security definer set search_path='' as $$ delete from penalz.file where joueur=jeu.qui(p_jeton) and code is null; select '{"ok":true}'::jsonb $$;
create function public.pz_creer(p_jeton text, p_quoi text, p_a jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p penalz.parties; t penalz.tournois; n int; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u); if jeu.trop('pzc:'||u,120,'1 hour') then return jeu.err('Doucement ! Réessaie dans quelques minutes.'); end if;
  if p_quoi='bot' then p:=penalz.ouvre('bot',u,null,penalz.robot(penalz.ent(p_a->>'niv',3))); return penalz.pour(p,u);
  elsif p_quoi='amis' then insert into penalz.parties(code,genre,a,etat) values(penalz.code(),'amis',u,jsonb_build_object('phase','salon','stade',floor(random()*8)::int,'j',jsonb_build_array(penalz.fiche(u)))) returning * into p; return penalz.pour(p,u);
  elsif p_quoi='tournoi' then n:=case when p_a->>'taille'='8' then 8 else 4 end; insert into penalz.tournois(code,genre,hote,etat,secret) values(penalz.code(),'amis',u,jsonb_build_object('phase','salon','taille',n,'j',jsonb_build_array(penalz.fiche(u))),jsonb_build_object('j',jsonb_build_object(u::text,0))) returning * into t; return penalz.tpour(t,u);
  elsif p_quoi='enligne' then perform pg_advisory_xact_lock(7816); n:=case when p_a->>'taille'='8' then 8 else 4 end;
    select * into t from penalz.tournois where genre='enligne' and etat->>'phase'='salon' and (etat->>'taille')::int=n and maj>now()-interval '2 minutes' order by cree limit 1 for update;
    if not found then insert into penalz.tournois(code,genre,etat,secret) values(penalz.code(),'enligne',jsonb_build_object('phase','salon','taille',n,'j','[]'::jsonb,'depart',extract(epoch from now()+interval '40 seconds')*1000),'{"j":{}}') returning * into t; end if; return penalz.tentre(t,u); end if;
  return jeu.err('Impossible.'); end $$;
create function penalz.tentre(t penalz.tournois, u uuid) returns jsonb language plpgsql set search_path='' as $$
declare n int:=jsonb_array_length(t.etat->'j'); begin
  if t.secret->'j' ? u::text then return penalz.tpour(t,u); end if; if t.etat->>'phase'<>'salon' then return jeu.err('Le tournoi a déjà commencé.'); end if; if n>=(t.etat->>'taille')::int then return jeu.err('Le tournoi est complet.'); end if;
  t.etat:=jsonb_set(t.etat,'{j}',(t.etat->'j')||penalz.fiche(u)); t.secret:=jsonb_set(t.secret,array['j',u::text],to_jsonb(n)); if t.genre='enligne' and n+1=(t.etat->>'taille')::int then t:=penalz.tdepart(t); end if; return penalz.tgarde(t,u); end $$;
create function public.pz_rejoindre(p_jeton text, p_code text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p penalz.parties; t penalz.tournois; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u); if jeu.trop('pzr:'||jeu.ip(),60,'10 minutes') then return jeu.err('Trop d''essais. Attends quelques minutes.'); end if;
  select * into p from penalz.parties where code=upper(trim(p_code)) for update;
  if found then if penalz.siege(p,u) is not null then return penalz.pour(p,u); end if; if p.genre<>'amis' or p.b is not null then return jeu.err('Ce match est déjà complet.'); end if;
    p.b:=u; p.etat:=penalz.demarre(jsonb_set(p.etat,'{j}',(p.etat->'j')||penalz.fiche(u))); p.fin:=now()+interval '18 seconds'; return penalz.garde(p,u); end if;
  select * into t from penalz.tournois where code=upper(trim(p_code)) for update; if found then return penalz.tentre(t,u); end if; return jeu.err('Aucun match avec ce code.'); end $$;
create function public.pz_lire(p_code text, p_jeton text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p penalz.parties; begin select * into p from penalz.parties where code=upper(p_code); if not found then return jeu.err('fini'); end if; return penalz.pour(p,u); end $$;
create function public.pz_avancer(p_code text, p_jeton text default null) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p penalz.parties; r jsonb; begin select * into p from penalz.parties where code=upper(p_code) for update; if not found then return jeu.err('fini'); end if;
  if p.etat->>'phase'<>'choix' or p.fin>now() then return penalz.pour(p,u); end if; p:=penalz.tire(p,true); r:=penalz.garde(p,u); perform penalz.apres(p); return r; end $$;
create function public.pz_action(p_jeton text, p_code text, p_quoi text, p_a jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p penalz.parties; s int; r jsonb; n int; begin if u is null then return jeu.err('session'); end if;
  select * into p from penalz.parties where code=upper(p_code) for update; if not found then return jeu.err('fini'); end if; s:=penalz.siege(p,u); if s is null then return jeu.err('Ce n''est pas ton match.'); end if;
  if p_quoi='choix' and p.etat->>'phase'='choix' then
    if p_a->>'n' is distinct from p.etat->>'n' or (p.etat->'pret'->>s)::boolean or coalesce(p_a->>'z','') !~ '^[0-4]$' then return penalz.pour(p,u); end if;
    n:=((p.etat->>'premier')::int+(p.etat->>'n')::int)%2; p:=penalz.choisit(p,s,jsonb_build_object('z',(p_a->>'z')::int)||case when n=s then jsonb_build_object('g',penalz.ent(p_a->>'g',100)) else '{}'::jsonb end); p:=penalz.tire(p,false); r:=penalz.garde(p,u); perform penalz.apres(p); return r;
  elsif p_quoi='quitter' then
    if p.etat->>'phase'='salon' then delete from penalz.parties where code=p.code; return '{"ok":true}'; end if;
    if p.etat->>'phase'='choix' then p.etat:=p.etat||'{"abandon":true}'; p:=penalz.finit(p,1-s); p.etat:=p.etat||jsonb_build_object('parti',s); r:=penalz.garde(p,u); perform penalz.apres(p); return r; end if;
    p.etat:=p.etat||jsonb_build_object('parti',s); return penalz.garde(p,u);
  elsif p_quoi='revanche' and p.etat->>'phase'='fin' and p.genre in ('amis','bot') and not p.etat ? 'parti' then
    p.etat:=jsonb_set(p.etat,array['revanche',s::text],'true'); if p.genre='bot' or ((p.etat->'revanche'->>0)::boolean and (p.etat->'revanche'->>1)::boolean) then p.etat:=penalz.demarre((p.etat-'gagnant'-'abandon')||jsonb_build_object('stade',floor(random()*8)::int)); p.secret:='{}'; p.fin:=now()+case when p.genre='bot' then interval '100 seconds' else interval '18 seconds' end; end if; return penalz.garde(p,u);
  elsif p_quoi='stade' and p.etat->>'phase'='salon' and p.a=u then p.etat:=p.etat||jsonb_build_object('stade',penalz.ent(p_a->>'i',7)); return penalz.garde(p,u); end if;
  return penalz.pour(p,u); end $$;
create function public.pz_tournoi(p_jeton text, p_code text, p_quoi text default 'lire') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); t penalz.tournois; p penalz.parties; s int; c text; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u);
  if p_quoi='lire' then -- les matchs en retard avancent, même si personne ne les regarde
    for c in select code from penalz.parties where tournoi=upper(p_code) and etat->>'phase'='choix' and fin<now()-interval '1 second' order by code loop select * into p from penalz.parties where code=c for update skip locked; if found and p.fin<now() then p:=penalz.tire(p,true); perform penalz.garde(p,null); perform penalz.apres(p); end if; end loop; end if;
  select * into t from penalz.tournois where code=upper(p_code) for update; if not found then return jeu.err('fini'); end if; s:=(t.secret->'j'->>u::text)::int;
  if t.etat->>'phase'='salon' then
    if t.genre='enligne' and (t.etat->>'depart')::float<extract(epoch from now())*1000 then t:=penalz.tdepart(t); return penalz.tgarde(t,u); end if;
    if p_quoi='lancer' and t.hote=u then t:=penalz.tdepart(t); return penalz.tgarde(t,u); end if;
    if p_quoi='quitter' and s is not null then t.etat:=jsonb_set(t.etat,'{j}',(t.etat->'j')-s); t.secret:=jsonb_set(t.secret,'{j}',(select coalesce(jsonb_object_agg(key,case when value::int>s then value::int-1 else value::int end),'{}') from jsonb_each_text(t.secret->'j') where value::int<>s)); if t.secret->'j'='{}' then delete from penalz.tournois where code=t.code; return '{"ok":true}'; end if; if t.hote=u then t.hote:=penalz.tqui(t,0); end if; return penalz.tgarde(t,u); end if; end if;
  return penalz.tpour(t,u); end $$;

create function public.pz_classement(p_quoi text, p_jeton text default null) returns jsonb language sql stable security definer set search_path='' as $$
  select case when p_quoi='clubs' then (select coalesce(jsonb_agg(x order by x.r),'[]') from (select row_number() over (order by pts desc,v desc,d,cree) r,id,nom,tag,blason,pts,v,d,(select count(*) from penalz.joueurs j where j.club=c.id) n,c.id=(select club from penalz.joueurs where joueur=jeu.qui(p_jeton)) moi from penalz.clubs c order by 1 limit 100) x)
  else (select coalesce(jsonb_agg(x order by x.r),'[]') from (select * from (select row_number() over (order by case when p_quoi='ratio' then p.v::float/(p.v+p.d) else p.pts end desc,p.v desc,p.d,p.joueur) r,p.joueur id,j.pseudo nom,p.pts,p.v,p.d,p.record,c.tag,c.blason,p.joueur=jeu.qui(p_jeton) moi from penalz.joueurs p join jeu.joueurs j on j.id=p.joueur left join penalz.clubs c on c.id=p.club where p.v+p.d>=case when p_quoi='ratio' then 10 else 1 end) y where y.r<=100 or y.moi) x) end $$;
create function public.pz_carte(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $$ select case when exists(select 1 from penalz.joueurs where joueur=p_id) then penalz.fiche(p_id) else jeu.err('Joueur introuvable.') end $$;

create function penalz.club_vue(c uuid, u uuid) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('id',c.id,'nom',c.nom,'tag',c.tag,'blason',c.blason,'kit',c.kit,'ouvert',c.ouvert,'pts',c.pts,'v',c.v,'d',c.d,'rang',(select 1+count(*) from penalz.clubs x where (x.pts,x.v,-x.d)>(c.pts,c.v,-c.d)),'capitaine',c.capitaine=u,'membre',exists(select 1 from penalz.joueurs where joueur=u and club=c.id),'demande',exists(select 1 from penalz.boite where genre='demande' and de=u and boite.club=c.id),
    'membres',(select coalesce(jsonb_agg(jsonb_build_object('id',j.joueur,'nom',k.pseudo,'pts',j.pts,'v',j.v,'d',j.d,'apport',j.apport,'cap',j.joueur=c.capitaine,'enligne',j.vu>now()-interval '45 seconds') order by (j.joueur=c.capitaine) desc,j.apport desc),'[]') from penalz.joueurs j join jeu.joueurs k on k.id=j.joueur where j.club=c.id)) from penalz.clubs c where c.id=club_vue.c $$;
create function public.pz_club(p_jeton text, p_quoi text, p_a jsonb default '{}') returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); j penalz.joueurs; c penalz.clubs; i uuid; m penalz.boite; e text; n int; begin if u is null then return jeu.err('session'); end if; perform penalz.moi(u); select * into j from penalz.joueurs where joueur=u;
  if p_a->>'id' ~ '^[0-9a-f-]{36}$' then i:=(p_a->>'id')::uuid; end if;
  if p_quoi='lire' then return coalesce(penalz.club_vue(coalesce(i,j.club),u),'{"aucun":true}');
  elsif p_quoi='chercher' then return (select coalesce(jsonb_agg(x),'[]') from (select id,nom,tag,blason,pts,v,d,ouvert,(select count(*) from penalz.joueurs q where q.club=k.id) n from penalz.clubs k where coalesce(p_a->>'q','')='' or strpos(k.cle,jeu.cle(p_a->>'q'))>0 or k.tag=upper(trim(p_a->>'q')) order by pts desc,cree limit 30) x);
  elsif p_quoi in ('creer','modifier') then
    if p_quoi='creer' and j.club is not null then return jeu.err('Tu as déjà un club. Quitte-le d''abord.'); end if;
    if p_quoi='modifier' then select * into c from penalz.clubs where capitaine=u; if not found then return jeu.err('Seul le capitaine peut faire ça.'); end if;
      update penalz.clubs set blason=penalz.blason_ok(coalesce(p_a->'blason',blason)),kit=penalz.kit_ok(coalesce(p_a->'kit',kit)),ouvert=coalesce((p_a->>'ouvert')='true',ouvert) where id=c.id; return penalz.club_vue(c.id,u); end if;
    e:=replace(jeu.pseudo_ok(left(p_a->>'nom',14)),'pseudo','nom'); if e is not null then return jeu.err(e); end if; if char_length(trim(p_a->>'nom'))>20 or trim(p_a->>'nom') !~ '^[[:alnum:]À-ÿ _.''-]+$' then return jeu.err('Le nom du club : 20 lettres ou chiffres maximum.'); end if;
    if coalesce(upper(trim(p_a->>'tag')),'') !~ '^[A-Z0-9]{2,4}$' or jeu.pseudo_ok(p_a->>'tag') is not null then return jeu.err('Le sigle : 2 à 4 lettres ou chiffres.'); end if; if jeu.pseudo_ok(left(trim(p_a->>'nom'),14)) is not null or jeu.cle(p_a->>'nom') ~ '(connard|connasse|salope|encule|pute|nazi|hitler|negre|bougnoul|pedophil|bite|nique)' then return jeu.err('Choisis un autre nom.'); end if;
    if jeu.trop('pzclub:'||u,5,'1 day') then return jeu.err('Tu as créé trop de clubs aujourd''hui.'); end if;
    begin insert into penalz.clubs(nom,cle,tag,blason,kit,capitaine,ouvert) values(trim(p_a->>'nom'),jeu.cle(p_a->>'nom'),upper(trim(p_a->>'tag')),penalz.blason_ok(coalesce(p_a->'blason','{}')),penalz.kit_ok(coalesce(p_a->'kit','{}')),u,coalesce(p_a->>'ouvert','')='true') returning * into c; exception when unique_violation then return jeu.err('Ce nom ou ce sigle est déjà pris.'); end;
    update penalz.joueurs set club=c.id,apport=0 where joueur=u; delete from penalz.boite where genre='demande' and de=u; return penalz.club_vue(c.id,u);
  elsif p_quoi='demander' then
    if j.club is not null then return jeu.err('Tu as déjà un club. Quitte-le d''abord.'); end if; select * into c from penalz.clubs where id=i for update; if not found then return jeu.err('Ce club n''existe plus.'); end if; select count(*) into n from penalz.joueurs where club=c.id; if n>=30 then return jeu.err('Ce club est complet (30 joueurs).'); end if;
    if c.ouvert then update penalz.joueurs set club=c.id,apport=0 where joueur=u; delete from penalz.boite where genre='demande' and de=u; if c.capitaine is not null then insert into penalz.boite(pour,genre,de,club) values(c.capitaine,'arrivee',u,c.id); end if; return penalz.club_vue(c.id,u); end if;
    if jeu.trop('pzdem:'||u,20,'1 day') then return jeu.err('Tu as envoyé beaucoup de demandes. Réessaie demain.'); end if; if c.capitaine is null then return jeu.err('Ce club n''a plus de capitaine.'); end if; if not exists(select 1 from penalz.boite where genre='demande' and de=u and club=c.id) then insert into penalz.boite(pour,genre,de,club) values(c.capitaine,'demande',u,c.id); end if; return penalz.club_vue(c.id,u);
  elsif p_quoi in ('accepter','refuser') then select * into m from penalz.boite where id=penalz.gros(p_a->>'m') and pour=u and genre='demande' for update; if not found then return jeu.err('Cette demande n''existe plus.'); end if; select * into c from penalz.clubs where id=m.club and capitaine=u for update; if not found then return jeu.err('Seul le capitaine peut faire ça.'); end if; delete from penalz.boite where id=m.id;
    if p_quoi='refuser' then insert into penalz.boite(pour,genre,club) values(m.de,'refus',c.id); return '{"ok":true}'; end if; select count(*) into n from penalz.joueurs where club=c.id; if n>=30 then return jeu.err('Ton club est complet (30 joueurs).'); end if;
    update penalz.joueurs set club=c.id,apport=0 where joueur=m.de and club is null; if not found then return jeu.err('Ce joueur a rejoint un autre club.'); end if; delete from penalz.boite where genre='demande' and de=m.de; insert into penalz.boite(pour,genre,club) values(m.de,'accepte',c.id); return '{"ok":true}';
  elsif p_quoi='quitter' then if j.club is null then return '{"aucun":true}'; end if; select * into c from penalz.clubs where id=j.club for update; update penalz.joueurs set club=null,apport=0 where joueur=u;
    if c.capitaine is not distinct from u or c.capitaine is null then select joueur into i from penalz.joueurs where club=c.id order by apport desc,vu desc limit 1; if i is null then delete from penalz.clubs where id=c.id; else update penalz.clubs set capitaine=i where id=c.id; update penalz.boite set pour=i where club=c.id and genre='demande'; insert into penalz.boite(pour,genre,club) values(i,'capitaine',c.id); end if; end if; return '{"aucun":true}';
  elsif p_quoi in ('exclure','capitaine') then select * into c from penalz.clubs where capitaine=u for update; if not found then return jeu.err('Seul le capitaine peut faire ça.'); end if; if i=u or not exists(select 1 from penalz.joueurs where joueur=i and club=c.id) then return jeu.err('Impossible.'); end if;
    if p_quoi='exclure' then update penalz.joueurs set club=null,apport=0 where joueur=i; insert into penalz.boite(pour,genre,club) values(i,'exclu',c.id); else update penalz.clubs set capitaine=i where id=c.id; update penalz.boite set pour=i where club=c.id and genre='demande'; insert into penalz.boite(pour,genre,club) values(i,'capitaine',c.id); end if; return penalz.club_vue(c.id,u); end if;
  return jeu.err('Impossible.'); end $$;
create function penalz.gros(t text) returns bigint language sql immutable set search_path='' as $$ select case when t ~ '^[0-9]{1,15}$' then t::bigint end $$;
create function public.pz_boite(p_jeton text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); r jsonb; begin if u is null then return jeu.err('session'); end if; delete from penalz.boite where pour=u and genre<>'demande' and quand<now()-interval '30 days';
  select coalesce(jsonb_agg(x order by x.id desc),'[]') into r from (select b.id,b.genre,b.lu,extract(epoch from b.quand)*1000 q,case when b.de is not null then penalz.fiche(b.de)-'T' end de,c.nom club,c.tag,c.blason from penalz.boite b left join penalz.clubs c on c.id=b.club where b.pour=u order by b.id desc limit 40) x; update penalz.boite set lu=true where pour=u and not lu; return r; end $$;

revoke all on all functions in schema penalz from public;
do $$ declare f regprocedure; begin for f in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'pz\_%' loop execute format('revoke all on function %s from public, authenticated',f); execute format('grant execute on function %s to anon',f); end loop; end $$;
