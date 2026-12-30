-- ---------- La Trappe : 1 000 000 € (fictifs) à placer sur les réponses, les mauvaises trappes s'ouvrent ----------
-- Troisième mode du quiz. Les deux autres ne changent pas : on ajoute des fonctions à part et on branche seulement les aiguillages.
alter table jeu.joueurs add column record_trappe int not null default 0, add column victoires_trappe int not null default 0;

create function jeu.trappe_total() returns int language sql immutable set search_path='' as $$ select 8 $$;
-- ceux qui jouent encore et qui n'ont pas validé
create function jeu.trappe_attend(p jeu.parties) returns boolean language sql stable set search_path='' as $$
  select exists(select 1 from unnest(jeu.vivants(p.etat)) s where not (p.secret->'mises' ? s) and not coalesce((jeu.j(p.etat,s)->>'parti')::boolean,false)) $$;

create function jeu.trappe_q(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare n int:=(p.etat->'trappe'->>'n')::int+1; nb int; b text; reps text[]; niv int; tel int;
begin
  nb:=case when n<=4 then 4 when n<=7 then 3 else 2 end;
  niv:=floor(1+(n-1)*3.2/7+random()*.9)::int;
  if not exists(select 1 from jsonb_array_elements(p.etat->'j') x where (x->>'vivant')::boolean and not coalesce((x->>'junior')::boolean,false)) then niv:=least(niv,2); end if;
  p:=jeu.pose(p,null,niv);
  -- on ne garde que le nombre de trappes voulu, toujours avec la bonne
  b:=p.etat->'q'->'reps'->>(p.secret->>'bonne')::int;
  select array_agg(x order by random()) into reps from (select b x union all (select y from jsonb_array_elements_text(p.etat->'q'->'reps') y where y<>b order by random() limit nb-1)) z;
  p.etat:=jsonb_set(p.etat,'{q,reps}',to_jsonb(reps));
  p.secret:=p.secret||jsonb_build_object('bonne',array_position(reps,b)-1,'mises','{}'::jsonb);
  p.etat:=jsonb_set(p.etat,'{trappe}',(p.etat->'trappe')||jsonb_build_object('n',n,'mises',null,'tombes','[]'::jsonb));
  -- plusieurs joueurs sur un même téléphone jouent l'un après l'autre : on laisse le temps à chacun
  select coalesce(max(c),1) into tel from (select count(*) c from jsonb_each_text(p.secret->'proprio') where key=any(jeu.vivants(p.etat)) group by value) z;
  return jeu.va(p,'trappe_question',(case when n=jeu.trappe_total() then 4800 else 800 end)+(p.etat->'q'->>'duree')::int+((p.etat->'opt'->>'temps')::int+15)*1000*least(tel,6));
end $$;

create function jeu.trappe_fin(p jeu.parties, g text) returns jeu.parties language plpgsql set search_path='' as $$
declare r record; plusieurs boolean:=(select count(distinct value) from jsonb_each_text(p.secret->'proprio'))>1;
begin
  p.etat:=p.etat||jsonb_build_object('gagnant',g,'q',null,'compte',false,'nouveau_maitre',false);
  for r in select x->>'id' s,(x->>'argent')::int a,(p.secret->'proprio'->>(x->>'id'))::uuid u from jsonb_array_elements(p.etat->'j') x where not coalesce((x->>'local')::boolean,false) loop
    update jeu.joueurs set parties=parties+1,record_trappe=greatest(record_trappe,r.a),victoires_trappe=victoires_trappe+(plusieurs and r.s=g)::int where id=r.u;
  end loop;
  return jeu.va(p,'fin',null);
end $$;

create function jeu.trappe_suite(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; b int:=(p.secret->>'bonne')::int; s text; m jsonb; reste int; tombes text[]:='{}'; montre jsonb:='{}'; v text[]; n int:=(e->'trappe'->>'n')::int; g text;
begin
  p.maj:=now();
  case p.phase
  when 'generique' then return jeu.va(p,'trappe_intro',12800);
  when 'trappe_intro' then return jeu.trappe_q(p);
  when 'trappe_question' then return jeu.va(p,'trappe_suspense',2600);
  when 'trappe_suspense' then
    foreach s in array jeu.vivants(e) loop
      m:=coalesce(p.secret->'mises'->s,(select jsonb_agg(0) from jsonb_array_elements(e->'q'->'reps'))); montre:=montre||jsonb_build_object(s,m);
      reste:=(m->>b)::int; perform jeu.stat(p,s,reste>0);
      p.etat:=jeu.mj(p.etat,s,jsonb_build_object('argent',reste,'avant',(jeu.j(e,s)->>'argent')::int,'vivant',reste>0)||case when reste=0 then jsonb_build_object('tombe_a',n) else '{}'::jsonb end);
      if reste=0 then tombes:=tombes||s; end if;
    end loop;
    p.etat:=p.etat||jsonb_build_object('bonne',b,'nb',n);
    p.etat:=jsonb_set(p.etat,'{trappe}',(p.etat->'trappe')||jsonb_build_object('mises',montre,'tombes',to_jsonb(tombes)));
    return jeu.va(p,'trappe_verdict',2600+1500*(jsonb_array_length(e->'q'->'reps')-1)+2600+(p.secret->>'rep')::int);
  when 'trappe_verdict' then
    -- un joueur parti ne bloque pas les autres
    for s in select x->>'id' from jsonb_array_elements(e->'j') x where (x->>'vivant')::boolean and coalesce((x->>'parti')::boolean,false) loop p.etat:=jeu.mj(p.etat,s,jsonb_build_object('vivant',false,'tombe_a',n,'argent',0)); end loop;
    v:=jeu.vivants(p.etat);
    if cardinality(v)=0 or n>=jeu.trappe_total() or (cardinality(v)=1 and jsonb_array_length(e->'j')>1) then
      -- le plus riche gagne ; si tout le monde est à zéro, c'est celui qui a tenu le plus longtemps avec le plus d'argent
      select x->>'id' into g from jsonb_array_elements(p.etat->'j') x order by (x->>'argent')::int desc,coalesce((x->>'tombe_a')::int,99) desc,coalesce((x->>'avant')::int,0) desc,coalesce((x->>'parti')::boolean,false),random() limit 1;
      return jeu.trappe_fin(p,g);
    end if;
    return jeu.trappe_q(p);
  else return p; end case;
end $$;

-- un joueur valide ses mises : billets de 25 000 €, jamais plus que son argent, et une trappe doit rester vide
create function jeu.trappe_mise(p jeu.parties, u uuid, a jsonb) returns jeu.parties language plpgsql set search_path='' as $$
declare s text:=a->>'siege'; m jsonb:=a->'m'; k int:=jsonb_array_length(p.etat->'q'->'reps'); tot bigint; j jsonb:=jeu.j(p.etat,s);
begin
  if p.phase<>'trappe_question' or j is null or p.secret->'proprio'->>s is distinct from u::text or not (j->>'vivant')::boolean or p.secret->'mises' ? s
    or a->>'q' is distinct from p.etat->'q'->>'id' or p.fin is null or clock_timestamp()>p.fin+interval '900 milliseconds' then return p; end if;
  if jsonb_typeof(m) is distinct from 'array' or jsonb_array_length(m)<>k then return p; end if;
  if exists(select 1 from jsonb_array_elements(m) x where jsonb_typeof(x)<>'number' or x::text !~ '^[0-9]{1,7}$') then return p; end if;
  if exists(select 1 from jsonb_array_elements(m) x where x::text::int%25000<>0) or not m @> '[0]' then return p; end if;
  select sum(x::text::int) into tot from jsonb_array_elements(m) x; if tot>(j->>'argent')::int then return p; end if;
  p.secret:=jsonb_set(p.secret,array['mises',s],m); p.etat:=jsonb_set(p.etat,'{repondu}',(p.etat->'repondu')||to_jsonb(s));
  if not jeu.trappe_attend(p) then p:=jeu.va(p,'trappe_suspense',2600); end if;
  return jeu.garde(p);
end $$;

-- ---------- aiguillages dans les fonctions existantes (rien d'autre n'y change) ----------
create function jeu.branche(f regprocedure, avant text, apres text) returns void language plpgsql set search_path='' as $$
declare d text:=pg_get_functiondef(f); begin
  if (length(d)-length(replace(d,avant,'')))/length(avant)<>1 then raise exception 'aiguillage introuvable : % / %',f,avant; end if;
  execute replace(d,avant,apres); end $$;
do $$ declare a text:='public.partie_action(text,text,text,jsonb)'; m text:='jeu.moi(jeu.parties,uuid)'; begin
  perform jeu.branche('jeu.suite(jeu.parties)','  p.maj:=now();','  p.maj:=now();'||E'\n'||'  if e->>''mode''=''trappe'' then return jeu.trappe_suite(p); end if;');
  perform jeu.branche('public.partie_creer(text,text,jsonb)','case when p_mode=''mur'' then ''mur'' else ''coups'' end','case when p_mode in (''mur'',''trappe'') then p_mode else ''coups'' end');
  perform jeu.branche(a::regprocedure,'case when p_a->>''mode''=''mur'' then ''mur'' else ''coups'' end','case when p_a->>''mode'' in (''mur'',''trappe'') then p_a->>''mode'' else ''coups'' end');
  perform jeu.branche(a::regprocedure,'''mur_intro'',''finale_intro''','''mur_intro'',''finale_intro'',''trappe_intro''');
  perform jeu.branche(a::regprocedure,'  elsif p_quoi=''adversaire'' then','  elsif p_quoi=''miser'' then p:=jeu.trappe_mise(p,u,p_a);'||E'\n'||'  elsif p_quoi=''adversaire'' then');
  perform jeu.branche(a::regprocedure,'if jsonb_array_length(e->''j'')<2 then','if jsonb_array_length(e->''j'')<(case when e->>''mode''=''trappe'' then 1 else 2 end) then');
  -- chacun démarre avec un million ; on efface aussi les traces de la partie d'avant
  perform jeu.branche(a::regprocedure,'    if e->>''mode''=''mur'' then'||E'\n','    if e->>''mode''=''trappe'' then p.etat:=p.etat||jsonb_build_object(''trappe'',jsonb_build_object(''n'',0,''total'',jeu.trappe_total(),''mises'',null,''tombes'',''[]''::jsonb),''j'',(select jsonb_agg((y-''avant'')||''{"argent":1000000}'') from jsonb_array_elements(p.etat->''j'') y)); end if;'||E'\n'||'    if e->>''mode''=''mur'' then'||E'\n');
  perform jeu.branche(m::regprocedure,'  return jsonb_build_object(''sieges'',mes','  if p.phase in (''trappe_question'',''trappe_suspense'') then pr:=jsonb_build_object(''mises'',(select coalesce(jsonb_object_agg(key,value),''{}'') from jsonb_each(p.secret->''mises'') where mes ? key)); end if;'||E'\n'||'  return jsonb_build_object(''sieges'',mes');
  perform jeu.branche('jeu.part(jeu.parties,text)','  return p;'||E'\n'||'end','  if p.phase=''trappe_question'' and p.fin is not null and not jeu.trappe_attend(p) then p.fin:=least(p.fin,clock_timestamp()+interval ''1 second''); end if;'||E'\n'||'  return p;'||E'\n'||'end');
  perform jeu.branche('jeu.profil(uuid)','''parties'',parties','''record_trappe'',record_trappe,''victoires_trappe'',victoires_trappe,''parties'',parties');
  perform jeu.branche('public.partie_message(text,text,text)','(''question'',''mur_question'')','(''question'',''mur_question'',''trappe_question'')');
end $$;
drop function jeu.branche(regprocedure,text,text);
do $$ declare f record; begin
  for f in select p.oid::regprocedure n from pg_proc p join pg_namespace s on s.oid=p.pronamespace where s.nspname='jeu' and p.proname like 'trappe%' loop execute format('revoke all on function %s from public, anon, authenticated',f.n); end loop; end $$;
