-- ---------- La Trappe en équipe, messages vocaux, et qui regarde encore ----------
-- opt.equipe : 'solo' (chacun son million), 'duo' (deux par deux), 'tous' (tout le monde ensemble). Une équipe a UN million, partagé à parts égales avant chaque question.
create or replace function jeu.options(o jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_build_object('temps',case when o->>'temps' in ('10','20','30') then (o->>'temps')::int else 20 end,'rythme',case when o->>'rythme'='rapide' then 'rapide' else 'classique' end,'piece',coalesce(o->>'piece','true')<>'false',
    'equipe',case when o->>'equipe' in ('duo','tous') then o->>'equipe' else 'solo' end,
    'ouverte',coalesce(o->>'ouverte','')='true','enligne',coalesce(o->>'enligne','')='true' or coalesce(o->>'ouverte','')='true') $$;

-- le numéro d'équipe d'un siège ; en solo, chacun est sa propre équipe
create function jeu.eq(x jsonb) returns text language sql immutable set search_path='' as $$ select coalesce(x->>'eq',x->>'id') $$;
-- au lancement : d'abord les duos choisis, puis les autres deux par deux dans l'ordre d'arrivée (trappe.js affiche la même chose dans le salon)
create function jeu.trappe_equipes(l jsonb, sorte text) returns jsonb language plpgsql immutable set search_path='' as $$
declare x jsonb; m jsonb:='{}'; n int:=0; s text; a text; seul text:=null;
begin
  if sorte not in ('duo','tous') then return (select jsonb_agg(y-'eq') from jsonb_array_elements(l) y); end if;
  if sorte='tous' then return (select jsonb_agg(y||'{"eq":1}') from jsonb_array_elements(l) y); end if;
  for x in select * from jsonb_array_elements(l) loop s:=x->>'id'; a:=x->>'avec';
    if a is not null and not (m ? s) and not (m ? a) and exists(select 1 from jsonb_array_elements(l) y where y->>'id'=a and y->>'avec'=s) then n:=n+1; m:=m||jsonb_build_object(s,n,a,n); end if; end loop;
  for x in select * from jsonb_array_elements(l) loop s:=x->>'id';
    if m ? s then continue; end if;
    if seul is null then n:=n+1; seul:=s; m:=m||jsonb_build_object(s,n); else m:=m||jsonb_build_object(s,n); seul:=null; end if; end loop;
  return (select jsonb_agg(y||jsonb_build_object('eq',m->(y->>'id'))) from jsonb_array_elements(l) y);
end $$;
-- chacun prend son équipe ; le million est donné une fois par équipe, trappe_partage le répartit juste après
create function jeu.trappe_pose(l jsonb, eqs jsonb) returns jsonb language sql immutable set search_path='' as $$
  select jsonb_agg((y-'avant')||jsonb_build_object('argent',case when r=1 then 1000000 else 0 end) order by o) from
    (select y,o,row_number() over (partition by jeu.eq(y) order by o) r from
      (select (w-'eq')||case when z ? 'eq' then jsonb_build_object('eq',z->'eq') else '{}'::jsonb end y,o from jsonb_array_elements(l) with ordinality t(w,o) join jsonb_array_elements(eqs) z on z->>'id'=w->>'id') a) b $$;
-- a et b jouent ensemble ; ceux qu'ils quittent se retrouvent ensemble
create function jeu.trappe_duo(e jsonb, a text, b text) returns jsonb language plpgsql immutable set search_path='' as $$
declare l jsonb:=jeu.trappe_equipes(e->'j','duo'); x text; y text;
begin
  if a=b or jeu.j(e,a) is null or jeu.j(e,b) is null then return e; end if;
  select z->>'id' into x from jsonb_array_elements(l) z where z->>'id'<>a and z->'eq'=(select w->'eq' from jsonb_array_elements(l) w where w->>'id'=a);
  select z->>'id' into y from jsonb_array_elements(l) z where z->>'id'<>b and z->'eq'=(select w->'eq' from jsonb_array_elements(l) w where w->>'id'=b);
  if x is distinct from b then
    -- on fige les autres duos pour qu'ils ne bougent pas
    e:=jsonb_set(e,'{j}',(select jsonb_agg((z-'eq')||jsonb_build_object('avec',(select w->>'id' from jsonb_array_elements(l) w where w->'eq'=z->'eq' and w->>'id'<>z->>'id'))) from jsonb_array_elements(l) z));
    if x is not null then e:=jeu.mj(e,x,jsonb_build_object('avec',y)); end if; if y is not null then e:=jeu.mj(e,y,jsonb_build_object('avec',x)); end if;
  end if;
  return jeu.mj(jeu.mj(e,a,jsonb_build_object('avec',b)),b,jsonb_build_object('avec',a));
end $$;
-- partage l'argent de chaque équipe entre ceux qui sont encore là ; un joueur parti laisse sa part aux autres
create function jeu.trappe_partage(e jsonb, n int) returns jsonb language plpgsql set search_path='' as $$
declare q record; s text; k int; i int; part int; r int;
begin
  for q in select jeu.eq(x) eq,sum((x->>'argent')::int)::int pot,array_agg(x->>'id' order by substr(x->>'id',2)::int) filter (where not coalesce((x->>'parti')::boolean,false)) la,array_agg(x->>'id') filter (where coalesce((x->>'parti')::boolean,false)) partis
    from jsonb_array_elements(e->'j') x group by 1 loop
    foreach s in array coalesce(q.partis,'{}') loop
      if (jeu.j(e,s)->>'vivant')::boolean then e:=jeu.mj(e,s,jsonb_build_object('vivant',false,'argent',0)||case when q.la is null then jsonb_build_object('tombe_a',greatest(n,1)) else '{}'::jsonb end); end if; end loop;
    k:=cardinality(q.la); if k is null or q.pot=0 then continue; end if;
    part:=q.pot/25000/k; r:=q.pot/25000%k; i:=0;
    -- le billet en trop ne va pas toujours au même
    foreach s in array q.la loop e:=jeu.mj(e,s,jsonb_build_object('argent',25000*(part+((i+n)%k<r)::int))); i:=i+1; end loop;
  end loop;
  return e;
end $$;
-- ceux qui ont de l'argent à placer et qui n'ont pas validé
create or replace function jeu.trappe_attend(p jeu.parties) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from jsonb_array_elements(p.etat->'j') x where (x->>'vivant')::boolean and (x->>'argent')::int>0 and not (p.secret->'mises' ? (x->>'id')) and not coalesce((x->>'parti')::boolean,false)) $$;

create or replace function jeu.trappe_fin(p jeu.parties, g text) returns jeu.parties language plpgsql set search_path='' as $$
declare r record; ge text:=jeu.eq(jeu.j(p.etat,g)); plusieurs boolean:=(select count(distinct value) from jsonb_each_text(p.secret->'proprio'))>1 and (select count(distinct jeu.eq(x)) from jsonb_array_elements(p.etat->'j') x)>1;
begin
  p.etat:=p.etat||jsonb_build_object('gagnant',g,'q',null,'compte',false,'nouveau_maitre',false);
  for r in select jeu.eq(x) eq,(x->>'argent')::int a,(p.secret->'proprio'->>(x->>'id'))::uuid u from jsonb_array_elements(p.etat->'j') x where not coalesce((x->>'local')::boolean,false) loop
    update jeu.joueurs set parties=parties+1,record_trappe=greatest(record_trappe,r.a),victoires_trappe=victoires_trappe+(plusieurs and r.eq=ge)::int where id=r.u;
  end loop;
  return jeu.va(p,'fin',null);
end $$;

create or replace function jeu.trappe_suite(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; b int:=(p.secret->>'bonne')::int; s text; m jsonb; reste int; av int; tombes text[]:='{}'; montre jsonb:='{}'; n int:=(e->'trappe'->>'n')::int; g text; q record; enjeu int;
begin
  p.maj:=now();
  case p.phase
  when 'generique' then return jeu.va(p,'trappe_intro',12800);
  when 'trappe_intro' then p.etat:=jeu.trappe_partage(e,0); return jeu.trappe_q(p);
  when 'trappe_question' then return jeu.va(p,'trappe_suspense',2600);
  when 'trappe_suspense' then
    foreach s in array jeu.vivants(e) loop
      m:=coalesce(p.secret->'mises'->s,(select jsonb_agg(0) from jsonb_array_elements(e->'q'->'reps'))); montre:=montre||jsonb_build_object(s,m);
      reste:=(m->>b)::int; av:=(jeu.j(e,s)->>'argent')::int; if av>0 then perform jeu.stat(p,s,reste>0); end if;
      p.etat:=jeu.mj(p.etat,s,jsonb_build_object('argent',reste,'avant',av));
    end loop;
    -- une équipe tombe quand elle n'a plus rien du tout
    for q in select jeu.eq(x) eq,array_agg(x->>'id') l from jsonb_array_elements(p.etat->'j') x where (x->>'vivant')::boolean group by 1 having sum((x->>'argent')::int)=0 loop
      foreach s in array q.l loop p.etat:=jeu.mj(p.etat,s,jsonb_build_object('vivant',false,'tombe_a',n)); tombes:=tombes||s; end loop; end loop;
    p.etat:=p.etat||jsonb_build_object('bonne',b,'nb',n);
    p.etat:=jsonb_set(p.etat,'{trappe}',(p.etat->'trappe')||jsonb_build_object('mises',montre,'tombes',to_jsonb(tombes)));
    return jeu.va(p,'trappe_verdict',2600+1500*(jsonb_array_length(e->'q'->'reps')-1)+2600+(p.secret->>'rep')::int);
  when 'trappe_verdict' then
    -- un joueur parti ne bloque pas les autres : sa part va à son équipe
    p.etat:=jeu.trappe_partage(e,n);
    select count(distinct jeu.eq(x)) filter (where (x->>'vivant')::boolean),count(distinct jeu.eq(x)) into reste,enjeu from jsonb_array_elements(p.etat->'j') x;
    if reste=0 or n>=jeu.trappe_total() or (reste=1 and enjeu>1) then
      -- la plus riche gagne ; si tout le monde est à zéro, c'est celle qui a tenu le plus longtemps avec le plus d'argent
      select (array_agg(x->>'id' order by (x->>'vivant')::boolean desc,coalesce((x->>'parti')::boolean,false)))[1] into g from jsonb_array_elements(p.etat->'j') x group by jeu.eq(x)
        order by sum((x->>'argent')::int) desc,max(coalesce((x->>'tombe_a')::int,0)) desc,sum(coalesce((x->>'avant')::int,0)) desc,bool_and(coalesce((x->>'parti')::boolean,false)),random() limit 1;
      return jeu.trappe_fin(p,g);
    end if;
    return jeu.trappe_q(p);
  else return p; end case;
end $$;

-- ---------- les vocaux : 8 secondes au plus, effacés au fil de l'eau ----------
-- "eq" : pendant une question en duo, un message ne s'affiche que chez le coéquipier.
alter table jeu.messages add column eq text, add column ms int;
create table jeu.vocaux(id bigint primary key references jeu.messages on delete cascade, son text not null, quand timestamptz not null default now());
create index on jeu.vocaux(quand);
alter table jeu.vocaux enable row level security;
create function jeu.msg_equipe(p jeu.parties, s text) returns text language sql stable set search_path='' as $$
  select case when p.etat->>'mode'='trappe' and p.phase='trappe_question' and p.etat->'opt'->>'equipe' in ('duo','tous') then jeu.eq(jeu.j(p.etat,s)) end $$;
create function public.partie_vocal(p_jeton text, p_code text, p_son text, p_ms int) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=jeu.qui(p_jeton); p jeu.parties; s text; r jeu.messages; j jsonb; e text;
begin
  if u is null then return jeu.err('session'); end if;
  if p_ms is null or p_ms not between 300 and 8600 or p_son is null or char_length(p_son) not between 100 and 95000 or p_son !~ '^[A-Za-z0-9+/]+=*$' then return jeu.err('Ce vocal ne passe pas. Réessaie.'); end if;
  select * into p from jeu.parties where code=upper(p_code); if not found then return jeu.err('fini'); end if;
  select key into s from jsonb_each_text(p.secret->'proprio') where value=u::text and jeu.j(p.etat,key) is not null order by substr(key,2)::int limit 1;
  if s is null then return jeu.err('Seuls les joueurs de la partie peuvent parler.'); end if;
  if p.etat->'opt'->>'enligne'='true' then return jeu.err('Les vocaux marchent seulement entre proches, avec le code.'); end if;
  e:=jeu.msg_equipe(p,s);
  if p.phase in ('question','mur_question','trappe_question') and e is null then return jeu.err('Attends la fin de la question pour parler.'); end if;
  if jeu.trop('voc:'||u,6,'30 seconds') then return jeu.err('Doucement ! Attends quelques secondes.'); end if;
  delete from jeu.vocaux where quand<now()-interval '10 minutes';
  insert into jeu.messages(code,siege,nom,txt,eq,ms) values(p.code,s,jeu.j(p.etat,s)->>'nom','🎤',e,p_ms) returning * into r;
  insert into jeu.vocaux(id,son) values(r.id,p_son);
  j:=jsonb_build_object('id',r.id,'s',r.siege,'nom',r.nom,'txt',r.txt,'eq',r.eq,'ms',r.ms);
  perform realtime.send(j,'tchat','p:'||p.code,true);
  return jsonb_build_object('m',j);
end $$;
create function public.partie_ecouter(p_code text, p_id bigint) returns jsonb language sql stable security definer set search_path='' as $$
  select coalesce((select jsonb_build_object('son',v.son) from jeu.vocaux v join jeu.messages m on m.id=v.id where v.id=p_id and m.code=upper(p_code)),jeu.err('Ce vocal a été effacé.')) $$;
create or replace function public.partie_messages(p_code text, p_depuis bigint default 0) returns jsonb language sql stable security definer set search_path='' as $$
  select jsonb_build_object('l',coalesce(jsonb_agg(jsonb_build_object('id',id,'s',siege,'nom',nom,'txt',txt,'eq',eq,'ms',ms) order by id),'[]')) from
    (select * from jeu.messages where code=upper(p_code) and id>coalesce(p_depuis,0) order by id desc limit 60) z $$;

-- ---------- aiguillages dans les fonctions existantes ----------
create function jeu.branche(f regprocedure, avant text, apres text) returns void language plpgsql set search_path='' as $$
declare d text:=pg_get_functiondef(f); begin
  if (length(d)-length(replace(d,avant,'')))/length(avant)<>1 then raise exception 'aiguillage introuvable : % / %',f,avant; end if;
  execute replace(d,avant,apres); end $$;
do $$ declare a regprocedure:='public.partie_action(text,text,text,jsonb)'; m regprocedure:='jeu.moi(jeu.parties,uuid)'; t regprocedure:='public.partie_message(text,text,text)'; begin
  perform jeu.branche(a,'(select jsonb_agg((y-''avant'')||''{"argent":1000000}'') from jsonb_array_elements(p.etat->''j'') y)',
    'jeu.trappe_pose(p.etat->''j'',jeu.trappe_equipes(e->''j'',e->''opt''->>''equipe''))');
  perform jeu.branche(a,'  elsif p_quoi=''miser'' then','  elsif p_quoi=''duo'' then if p.phase=''salon'' and (chef or mien) then p.etat:=jeu.trappe_duo(e,s,p_a->>''avec''); p:=jeu.garde(p); end if;'||E'\n'||'  elsif p_quoi=''miser'' then');
  -- on voit les mises de son équipe dès qu'elles sont validées
  perform jeu.branche(m,'jsonb_each(p.secret->''mises'') where mes ? key)','jsonb_each(p.secret->''mises'') where mes ? key or p.etat->''opt''->>''equipe'' in (''duo'',''tous'') and exists(select 1 from jsonb_array_elements_text(mes) w where jeu.eq(jeu.j(p.etat,w))=jeu.eq(jeu.j(p.etat,key))))');
  -- les joueurs dont le téléphone ne répond plus : ils ne comptent pas parmi ceux qui regardent
  perform jeu.branche(m,'''prive'',pr)','''prive'',pr,''absents'',(select coalesce(jsonb_agg(w.key),''[]'') from jsonb_each_text(coalesce(p.secret->''proprio'',''{}'')) w left join jeu.joueurs v on v.id=w.value::uuid where v.vu is null or v.vu<now()-interval ''35 seconds''))');
  -- entre coéquipiers, on a le droit de se parler des réponses
  perform jeu.branche(t,'if p.phase in (''question'',''mur_question'',''trappe_question'') and','if jeu.msg_equipe(p,s) is null and p.phase in (''question'',''mur_question'',''trappe_question'') and');
  perform jeu.branche(t,'insert into jeu.messages(code,siege,nom,txt) values(p.code,s,jeu.j(p.etat,s)->>''nom'',m)','insert into jeu.messages(code,siege,nom,txt,eq) values(p.code,s,jeu.j(p.etat,s)->>''nom'',m,jeu.msg_equipe(p,s))');
  perform jeu.branche(t,'''txt'',r.txt)','''txt'',r.txt,''eq'',r.eq)');
end $$;
drop function jeu.branche(regprocedure,text,text);
do $$ declare f record; begin
  for f in select p.oid::regprocedure n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='jeu' and (p.proname like 'trappe%' or p.proname in ('eq','msg_equipe','options')) or s.nspname='public' and p.proname in ('partie_vocal','partie_ecouter') loop
    execute format('revoke all on function %s from public, anon, authenticated',f.n); end loop;
  grant execute on function public.partie_vocal(text,text,text,int), public.partie_ecouter(text,bigint) to anon; end $$;
