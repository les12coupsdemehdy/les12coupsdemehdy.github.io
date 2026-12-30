-- ---------- La Trappe devient un jeu à part (latrappe.html) : 6 formules, bonus, niveaux, trophées, classements ----------
-- Tout s'ajoute à côté ; les 12 coups et le mode seul contre tous ne changent pas.
create or replace function jeu.options(o jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('temps',case when o->>'temps' in ('10','20','30') then (o->>'temps')::int else 20 end,'rythme',case when o->>'rythme'='rapide' then 'rapide' else 'classique' end,'piece',coalesce(o->>'piece','true')<>'false',
    'equipe',case when o->>'formule'='duel' then 'solo' when o->>'equipe' in ('duo','tous') then o->>'equipe' else 'solo' end,
    'formule',case when o->>'formule' in ('express','extreme','sansfilet','infini','duel') then o->>'formule' else 'classique' end,
    'ouverte',coalesce(o->>'ouverte','')='true','enligne',coalesce(o->>'enligne','')='true' or coalesce(o->>'ouverte','')='true') $$;
create function jeu.trappe_formule(e jsonb) returns text language sql immutable set search_path='' as $$ select coalesce(e->'opt'->>'formule','classique') $$;
-- n : nombre de questions (0 = sans fin), s : secondes pour placer son argent
create function jeu.trappe_regle(f text) returns jsonb language sql immutable set search_path='' as $$
  select case f when 'express' then '{"n":5,"s":15}' when 'extreme' then '{"n":10,"s":30}' when 'sansfilet' then '{"n":10,"s":25}' when 'infini' then '{"n":0,"s":25}' else '{"n":8,"s":30}' end::jsonb $$;
create function jeu.trappe_nb(f text, n int) returns int language sql immutable set search_path='' as $$
  select case f when 'express' then case when n<=3 then 4 when n=4 then 3 else 2 end when 'extreme' then case when n<=6 then 4 when n<=9 then 3 else 2 end
    when 'sansfilet' then 4 when 'infini' then 4 else case when n<=4 then 4 when n<=7 then 3 else 2 end end $$;
create function jeu.trappe_niv(f text, n int) returns int language sql volatile set search_path='' as $$
  select greatest(1,least(5,floor(random()*.9+case f when 'express' then 1+(n-1)*.75 when 'extreme' then 3+(n-1)*.23 when 'sansfilet' then 1+(n-1)*.42 when 'infini' then 1+(n-1)*.25 else 1+(n-1)*3.2/7 end)))::int $$;

-- progression de chaque joueur
create table jeu.trappe_joueurs(joueur uuid primary key references jeu.joueurs on delete cascade, xp int not null default 0, parties int not null default 0, victoires int not null default 0, gagnes bigint not null default 0,
  records jsonb not null default '{}', trophees text[] not null default '{}', maj timestamptz not null default now());
alter table jeu.trappe_joueurs enable row level security;
create index on jeu.trappe_joueurs(xp desc);
insert into jeu.trappe_joueurs(joueur,parties,victoires,records) select id,1,victoires_trappe,jsonb_build_object('classique',jsonb_build_object('m',record_trappe,'k',1)) from jeu.joueurs where record_trappe>0;

create or replace function jeu.trappe_q(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare n int:=(p.etat->'trappe'->>'n')::int+1; f text:=jeu.trappe_formule(p.etat); g jsonb:=jeu.trappe_regle(f); nb int:=jeu.trappe_nb(f,n); b text; reps text[]; niv int:=jeu.trappe_niv(f,n); tel int;
begin
  if not exists(select 1 from jsonb_array_elements(p.etat->'j') x where (x->>'vivant')::boolean and not coalesce((x->>'junior')::boolean,false)) then niv:=least(niv,2); end if;
  p:=jeu.pose(p,null,niv);
  -- on ne garde que le nombre de trappes voulu, toujours avec la bonne
  b:=p.etat->'q'->'reps'->>(p.secret->>'bonne')::int;
  select array_agg(x order by random()) into reps from (select b x union all (select y from jsonb_array_elements_text(p.etat->'q'->'reps') y where y<>b order by random() limit nb-1)) z;
  p.etat:=jsonb_set(p.etat,'{q,reps}',to_jsonb(reps));
  p.secret:=p.secret||jsonb_build_object('bonne',array_position(reps,b)-1,'mises','{}'::jsonb,'aide','{}'::jsonb);
  p.etat:=jsonb_set(p.etat,'{trappe}',(p.etat->'trappe')||jsonb_build_object('n',n,'mises',null,'tombes','[]'::jsonb,'sauves','[]'::jsonb));
  -- plusieurs joueurs sur un même téléphone jouent l'un après l'autre : on laisse le temps à chacun
  select coalesce(max(c),1) into tel from (select count(*) c from jsonb_each_text(p.secret->'proprio') where key=any(jeu.vivants(p.etat)) group by value) z;
  return jeu.va(p,'trappe_question',(case when n=(g->>'n')::int then 2600 else 700 end)+(p.etat->'q'->>'duree')::int+(g->>'s')::int*1000*least(tel,6));
end $$;

-- un joueur valide ses mises : billets de 25 000 €, jamais plus que son argent, et une trappe doit rester vide (sans filet : tout sur une seule)
create or replace function jeu.trappe_mise(p jeu.parties, u uuid, a jsonb) returns jeu.parties language plpgsql set search_path='' as $$
declare s text:=a->>'siege'; m jsonb:=a->'m'; k int:=jsonb_array_length(p.etat->'q'->'reps'); tot bigint; j jsonb:=jeu.j(p.etat,s);
begin
  if p.phase<>'trappe_question' or j is null or p.secret->'proprio'->>s is distinct from u::text or not (j->>'vivant')::boolean or p.secret->'mises' ? s
    or a->>'q' is distinct from p.etat->'q'->>'id' or p.fin is null or clock_timestamp()>p.fin+interval '900 milliseconds' then return p; end if;
  if jsonb_typeof(m) is distinct from 'array' or jsonb_array_length(m)<>k then return p; end if;
  if exists(select 1 from jsonb_array_elements(m) x where jsonb_typeof(x)<>'number' or x::text !~ '^[0-9]{1,7}$') then return p; end if;
  if exists(select 1 from jsonb_array_elements(m) x where x::text::int%25000<>0) or not m @> '[0]' then return p; end if;
  if jeu.trappe_formule(p.etat)='sansfilet' and (select count(*) from jsonb_array_elements(m) x where x::text::int>0)>1 then return p; end if;
  select sum(x::text::int) into tot from jsonb_array_elements(m) x; if tot>(j->>'argent')::int then return p; end if;
  p.secret:=jsonb_set(p.secret,array['mises',s],m); p.etat:=jsonb_set(p.etat,'{repondu}',(p.etat->'repondu')||to_jsonb(s));
  if not jeu.trappe_attend(p) then p:=jeu.va(p,'trappe_suspense',2200); end if;
  return jeu.garde(p);
end $$;

-- les quatre bonus, une fois par partie et par équipe : 50/50, +15 secondes, avis du public, bouclier
create function jeu.trappe_bonus(p jeu.parties, u uuid, a jsonb) returns jeu.parties language plpgsql set search_path='' as $$
declare s text:=a->>'siege'; k text:=a->>'k'; q text; b int:=(p.secret->>'bonne')::int; nb int:=jsonb_array_length(p.etat->'q'->'reps'); v numeric; w numeric[]; t numeric; i int; r int[]; reste int;
begin
  if p.phase<>'trappe_question' or p.secret->'proprio'->>s is distinct from u::text or not coalesce((jeu.j(p.etat,s)->>'vivant')::boolean,false) or p.secret->'mises' ? s
    or a->>'q' is distinct from p.etat->'q'->>'id' or p.fin is null or clock_timestamp()>p.fin then return p; end if;
  q:=jeu.eq(jeu.j(p.etat,s));
  if k is null or not coalesce((p.etat->'trappe'->'bonus'->q->>k)::boolean,false) or (k='moitie' and nb<3) then return p; end if;
  p.etat:=jsonb_set(p.etat,array['trappe','bonus',q,k],'false');
  if k='temps' then p.fin:=p.fin+interval '15 seconds';
  else
    if not (p.secret->'aide' ? q) then p.secret:=jsonb_set(p.secret,array['aide',q],'{}'); end if;
    if k='moitie' then
      p.secret:=jsonb_set(p.secret,array['aide',q,'masque'],(select jsonb_agg(x) from (select x from generate_series(0,nb-1) x where x<>b order by random() limit nb/2) z));
    elsif k='bouclier' then p.secret:=jsonb_set(p.secret,array['aide',q,'bouclier'],'true');
    else -- le public se trompe parfois, surtout quand c'est dur
      v:=greatest(.3,.86-.09*(p.etat->'q'->>'niv')::int+random()*.16-.08); if random()<.05*(p.etat->'q'->>'niv')::int then v:=.12+random()*.18; end if;
      for i in 0..nb-1 loop w[i+1]:=case when coalesce(p.secret->'aide'->q->'masque','[]') @> to_jsonb(i) then 0 when i=b then 0 else .15+random() end; end loop;
      select sum(x) into t from unnest(w) x; reste:=100;
      for i in 0..nb-1 loop r[i+1]:=case when i=b then 0 else floor(100*(1-v)*w[i+1]/nullif(t,0)) end; reste:=reste-coalesce(r[i+1],0); end loop; r[b+1]:=reste;
      p.secret:=jsonb_set(p.secret,array['aide',q,'public'],to_jsonb(r)); end if;
  end if;
  p.etat:=jsonb_set(p.etat,'{trappe,dernier}',jsonb_build_object('s',s,'k',k,'n',p.etat->'trappe'->'n'));
  return jeu.garde(p);
end $$;
-- ce que seule mon équipe voit
create function jeu.trappe_prive(p jeu.parties, mes jsonb) returns jsonb language sql stable set search_path='' as $$
  select coalesce((select p.secret->'aide'->jeu.eq(jeu.j(p.etat,x)) from jsonb_array_elements_text(mes) x where p.secret->'aide' ? jeu.eq(jeu.j(p.etat,x)) limit 1),'{}') $$;

-- fin : argent, expérience, records et trophées
create or replace function jeu.trappe_fin(p jeu.parties, g text) returns jeu.parties language plpgsql set search_path='' as $$
declare r record; f text:=jeu.trappe_formule(p.etat); ge text:=jeu.eq(jeu.j(p.etat,g)); t jeu.trappe_joueurs; m int; o jsonb; pt int; gagne boolean; tr text[]; n int:=(p.etat->'trappe'->>'n')::int;
  contre boolean:=(select count(distinct value) from jsonb_each_text(p.secret->'proprio'))>1 and (select count(distinct jeu.eq(x)) from jsonb_array_elements(p.etat->'j') x)>1;
begin
  p.etat:=p.etat||jsonb_build_object('gagnant',g,'q',null,'compte',false,'nouveau_maitre',false);
  for r in select jeu.eq(x) eq,(x->>'argent')::int a,coalesce((x->>'bonnes')::int,0) ok,coalesce((x->>'aide')::boolean,false) aide,(p.secret->'proprio'->>(x->>'id'))::uuid u,(select count(*) from jsonb_array_elements(p.etat->'j') y where jeu.eq(y)=jeu.eq(x))>1 duo from jsonb_array_elements(p.etat->'j') x where not coalesce((x->>'local')::boolean,false) loop
    if not exists(select 1 from jeu.joueurs where id=r.u) then continue; end if;
    gagne:=contre and r.eq=ge;
    update jeu.joueurs set parties=parties+1,record_trappe=case when f='classique' then greatest(record_trappe,r.a) else record_trappe end,victoires_trappe=victoires_trappe+gagne::int where id=r.u;
    insert into jeu.trappe_joueurs(joueur) values(r.u) on conflict do nothing;
    select * into t from jeu.trappe_joueurs where joueur=r.u for update;
    pt:=r.ok*20+r.a/10000+case when gagne then 60 else 0 end; if f='extreme' then pt:=pt*3/2; end if;
    t.xp:=t.xp+pt; t.parties:=t.parties+1; t.victoires:=t.victoires+gagne::int; t.gagnes:=t.gagnes+r.a;
    -- les records se jouent sans coéquipier
    if not r.duo and f<>'duel' then
      m:=case when f in ('sansfilet','infini') then r.ok else r.a end; o:=t.records->f;
      if m>0 then t.records:=t.records||jsonb_build_object(f,case when o is null or m>(o->>'m')::int then jsonb_build_object('m',m,'k',1) when m=(o->>'m')::int then o||jsonb_build_object('k',(o->>'k')::int+1) else o end); end if; end if;
    tr:=array_remove(array['premiere',
      case when f='classique' and r.a=1000000 and not r.duo then 'million' end, case when r.a>=500000 and f<>'infini' then 'gros' end, case when r.a=25000 and f<>'infini' then 'dernier' end,
      case when f='express' and r.a>0 then 'eclair' end, case when f='extreme' and r.a>0 then 'dur' end, case when f='sansfilet' and r.a>0 and n>=10 then 'filet' end,
      case when f='infini' and r.ok>=10 then 'dix' end, case when f='infini' and r.ok>=20 then 'vingt' end, case when gagne then 'duel' end,
      case when r.duo and r.a>0 then 'equipe' end, case when f='classique' and r.a>0 and not r.aide then 'pur' end, case when t.gagnes>=10000000 then 'dixm' end],null);
    update jeu.trappe_joueurs set xp=t.xp,parties=t.parties,victoires=t.victoires,gagnes=t.gagnes,records=t.records,trophees=(select array_agg(distinct x) from unnest(t.trophees||tr) x),maj=case when t.records<>records then now() else maj end where joueur=r.u;
  end loop;
  return jeu.va(p,'fin',null);
end $$;

create or replace function jeu.trappe_suite(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; f text:=jeu.trappe_formule(p.etat); total int:=(jeu.trappe_regle(f)->>'n')::int; b int:=(p.secret->>'bonne')::int; s text; m jsonb; reste int; av int; tombes text[]:='{}'; sauves text[]:='{}'; montre jsonb:='{}'; n int:=(e->'trappe'->>'n')::int; g text; q record; enjeu int;
begin
  p.maj:=now();
  case p.phase
  when 'generique' then return jeu.va(p,'trappe_intro',9000);
  when 'trappe_intro' then
    p.etat:=jeu.trappe_partage(e,0);
    p.etat:=jsonb_set(p.etat,'{trappe}',(p.etat->'trappe')||jsonb_build_object('bonus',(select jsonb_object_agg(jeu.eq(x),case when f='sansfilet' then '{}'::jsonb else '{"moitie":true,"temps":true,"public":true,"bouclier":true}'::jsonb end) from jsonb_array_elements(p.etat->'j') x)));
    return jeu.trappe_q(p);
  when 'trappe_question' then return jeu.va(p,'trappe_suspense',2200);
  when 'trappe_suspense' then
    foreach s in array jeu.vivants(e) loop
      m:=coalesce(p.secret->'mises'->s,(select jsonb_agg(0) from jsonb_array_elements(e->'q'->'reps'))); montre:=montre||jsonb_build_object(s,m);
      reste:=(m->>b)::int; av:=(jeu.j(e,s)->>'argent')::int; if av>0 then perform jeu.stat(p,s,reste>0); end if;
      p.etat:=jeu.mj(p.etat,s,jsonb_build_object('argent',reste,'avant',av));
    end loop;
    for q in select jeu.eq(x) eq,array_agg(x->>'id') l,sum((x->>'argent')::int) a,sum((x->>'avant')::int) av from jsonb_array_elements(p.etat->'j') x where (x->>'vivant')::boolean group by 1 loop
      if q.a<q.av and coalesce((p.secret->'aide'->q.eq->>'bouclier')::boolean,false) then -- le bouclier rattrape tout ce qui tombe
        sauves:=sauves||q.eq; q.a:=q.av;
        foreach s in array q.l loop p.etat:=jeu.mj(p.etat,s,jsonb_build_object('argent',(jeu.j(p.etat,s)->>'avant')::int)); end loop;
      elsif q.a<q.av and f='sansfilet' then q.a:=0; foreach s in array q.l loop p.etat:=jeu.mj(p.etat,s,'{"argent":0}'); end loop; end if;
      -- une équipe tombe quand elle n'a plus rien du tout
      foreach s in array q.l loop
        if q.a=0 then p.etat:=jeu.mj(p.etat,s,jsonb_build_object('vivant',false,'tombe_a',n)); tombes:=tombes||s;
        else p.etat:=jeu.mj(p.etat,s,jsonb_build_object('bonnes',coalesce((jeu.j(p.etat,s)->>'bonnes')::int,0)+1,'aide',exists(select 1 from jsonb_each_text(p.etat->'trappe'->'bonus'->q.eq) where value='false'))); end if; end loop;
    end loop;
    p.etat:=p.etat||jsonb_build_object('bonne',b,'nb',n);
    p.etat:=jsonb_set(p.etat,'{trappe}',(p.etat->'trappe')||jsonb_build_object('mises',montre,'tombes',to_jsonb(tombes),'sauves',to_jsonb(sauves)));
    return jeu.va(p,'trappe_verdict',900+1100*(jsonb_array_length(e->'q'->'reps')-1)+2700+case when cardinality(tombes)>0 then 1200+(p.secret->>'rep')::int else 0 end);
  when 'trappe_verdict' then
    -- un joueur parti ne bloque pas les autres : sa part va à son équipe
    p.etat:=jeu.trappe_partage(e,n);
    select count(distinct jeu.eq(x)) filter (where (x->>'vivant')::boolean),count(distinct jeu.eq(x)) into reste,enjeu from jsonb_array_elements(p.etat->'j') x;
    if reste=0 or (total>0 and n>=total) or (reste=1 and enjeu>1) then
      -- la plus riche gagne ; si tout le monde est à zéro, c'est celle qui a tenu le plus longtemps avec le plus d'argent
      select (array_agg(x->>'id' order by (x->>'vivant')::boolean desc,coalesce((x->>'parti')::boolean,false)))[1] into g from jsonb_array_elements(p.etat->'j') x group by jeu.eq(x)
        order by sum((x->>'argent')::int) desc,max(coalesce((x->>'tombe_a')::int,0)) desc,sum(coalesce((x->>'avant')::int,0)) desc,bool_and(coalesce((x->>'parti')::boolean,false)),random() limit 1;
      return jeu.trappe_fin(p,g);
    end if;
    return jeu.trappe_q(p);
  else return p; end case;
end $$;

-- un duel se joue à deux
create function jeu.trappe_plein(e jsonb) returns boolean language sql immutable set search_path='' as $$ select e->>'mode'='trappe' and e->'opt'->>'formule'='duel' and jsonb_array_length(e->'j')>=2 $$;

-- ---------- ce que la page peut demander ----------
create function public.trappe_profil(p_jeton text) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); begin if u is null then return jeu.err('session'); end if;
  return coalesce((select jsonb_build_object('xp',xp,'parties',parties,'victoires',victoires,'gagnes',gagnes,'records',records,'trophees',to_jsonb(trophees)) from jeu.trappe_joueurs where joueur=u),
    '{"xp":0,"parties":0,"victoires":0,"gagnes":0,"records":{},"trophees":[]}'); end $$;
create function public.trappe_classement(p_formule text, p_jeton text default null) returns jsonb language sql stable security definer set search_path='' as $$
  with a as (select j.id,j.pseudo,j.perso,t.xp,t.maj,case when p_formule='niveau' then t.xp when p_formule='duel' then t.victoires else coalesce((t.records->p_formule->>'m')::int,0) end m,case when p_formule in ('niveau','duel') then 0 else coalesce((t.records->p_formule->>'k')::int,0) end k
      from jeu.trappe_joueurs t join jeu.joueurs j on j.id=t.joueur where j.cle is not null),
  b as (select row_number() over(order by m desc,k desc,maj) rang,* from a where m>0)
  select jsonb_build_object('l',coalesce((select jsonb_agg(jsonb_build_object('rang',rang,'pseudo',pseudo,'perso',perso,'m',m,'k',k,'xp',xp) order by rang) from b where rang<=50),'[]'),
    'moi',(select jsonb_build_object('rang',rang,'m',m,'k',k) from b where id=jeu.qui(p_jeton))) $$;

-- ---------- aiguillages dans les fonctions existantes ----------
create function jeu.branche(f regprocedure, avant text, apres text) returns void language plpgsql set search_path='' as $$
declare d text:=pg_get_functiondef(f); begin
  if (length(d)-length(replace(d,avant,'')))/length(avant)<>1 then raise exception 'aiguillage introuvable : % / %',f,avant; end if;
  execute replace(d,avant,apres); end $$;
do $$ declare a regprocedure:='public.partie_action(text,text,text,jsonb)'; m regprocedure:='jeu.moi(jeu.parties,uuid)'; l regprocedure:='public.enligne_liste(text,boolean)'; begin
  perform jeu.branche(a,'  elsif p_quoi=''miser'' then','  elsif p_quoi=''bonus'' then p:=jeu.trappe_bonus(p,u,p_a);'||E'\n'||'  elsif p_quoi=''miser'' then');
  perform jeu.branche(a,'''total'',jeu.trappe_total()','''total'',jeu.trappe_regle(jeu.trappe_formule(e))->''n'',''formule'',jeu.trappe_formule(e)');
  -- pas de générique des 12 coups : on entre directement sur le plateau
  perform jeu.branche(a,'19750,22150])','19750,22150,7400])');
  perform jeu.branche(a,'jeu.va(p,''generique'',','jeu.va(p,case when e->>''mode''=''trappe'' then ''trappe_intro'' else ''generique'' end,');
  perform jeu.branche(a,'    t:=floor(random()*9)::int;','    if e->>''mode''=''trappe'' and e->''opt''->>''formule''=''duel'' and jsonb_array_length(e->''j'')<>2 then return jeu.err(''Un duel se joue à deux.''); end if;'||E'\n'||'    t:=case when e->>''mode''=''trappe'' then 9 else floor(random()*9)::int end;');
  perform jeu.branche(a,'if p.phase<>''salon'' then return jeu.reponse(p,u); end if; x:=','if p.phase<>''salon'' then return jeu.reponse(p,u); end if; if jeu.trappe_plein(e) then return jeu.err(''Un duel se joue à deux.''); end if; x:=');
  perform jeu.branche(a,'(y-''tombe_a''-''parti'')','(y-''tombe_a''-''parti''-''bonnes''-''aide'')');
  perform jeu.branche('public.partie_rejoindre(text,text,boolean)','  if jsonb_array_length(p.etat->''j'')>=100 then','  if jeu.trappe_plein(p.etat) then return jeu.err(''Ce duel a déjà ses deux joueurs.''); end if;'||E'\n'||'  if jsonb_array_length(p.etat->''j'')>=100 then');
  perform jeu.branche(m,'  return jsonb_build_object(''sieges'',mes','  if p.phase in (''trappe_question'',''trappe_suspense'') then pr:=pr||jeu.trappe_prive(p,mes); end if;'||E'\n'||'  return jsonb_build_object(''sieges'',mes');
  perform jeu.branche(l,'''mode'',p.etat->>''mode'',''n''','''mode'',p.etat->>''mode'',''formule'',jeu.trappe_formule(p.etat),''n''');
  perform jeu.branche(l,'''mode'',p.etat->>''mode'') into i','''mode'',p.etat->>''mode'',''formule'',jeu.trappe_formule(p.etat)) into i');
  perform jeu.branche(l,'jsonb_array_length(p.etat->''j'')<100','jsonb_array_length(p.etat->''j'')<100 and not jeu.trappe_plein(p.etat)');
end $$;
drop function jeu.branche(regprocedure,text,text);
do $$ declare f record; begin
  for f in select p.oid::regprocedure n,s.nspname s from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='jeu' and (p.proname like 'trappe%' or p.proname='options') or s.nspname='public' and p.proname in ('trappe_profil','trappe_classement') loop
    execute format('revoke all on function %s from public, anon, authenticated',f.n); if f.s='public' then execute format('grant execute on function %s to anon',f.n); end if; end loop; end $$;
