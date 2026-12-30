-- ---------- petits outils ----------
create function jeu.j(e jsonb, s text) returns jsonb language sql immutable set search_path='' as
$$ select x from jsonb_array_elements(e->'j') x where x->>'id'=s $$;
create function jeu.mj(e jsonb, s text, ch jsonb) returns jsonb language sql immutable set search_path='' as
$$ select jsonb_set(e,'{j}',coalesce(jsonb_agg(case when x->>'id'=s then x||ch else x end order by o),'[]')) from jsonb_array_elements(e->'j') with ordinality t(x,o) $$;
create function jeu.vivants(e jsonb) returns text[] language sql immutable set search_path='' as
$$ select coalesce(array_agg(x->>'id' order by o),'{}') from jsonb_array_elements(e->'j') with ordinality t(x,o) where (x->>'vivant')::boolean $$;
create function jeu.va(p jeu.parties, ph text, ms int) returns jeu.parties language plpgsql set search_path='' as
$$ begin p.phase:=ph; p.debut:=clock_timestamp(); p.fin:=case when ms is null then null else p.debut+ms*interval '1 millisecond' end; return p; end $$;
create function jeu.niveau(e jsonb) returns int language sql volatile set search_path='' as
-- la difficulté grimpe un peu à CHAQUE question (un demi-niveau par tour de table), plus vite quand des joueurs sortent.
-- Entre deux niveaux, on mélange : à 2,3 il y a 70 % de questions de niveau 2 et 30 % de niveau 3. Facile, moyen, corsé, difficile, expert.
$$ select greatest(1,least(5,floor(1+(n-v)/greatest(1,n-2)*1.5+.5*(e->>'nb')::numeric/n+random())))::int
   from (select jsonb_array_length(e->'j')::numeric n, cardinality(jeu.vivants(e))::numeric v) z $$;

-- choisit une question jamais vue, la montre sans la réponse, et cache la réponse dans "secret"
create function jeu.pose(p jeu.parties, siege text, niv int, th int default null) returns jeu.parties language plpgsql set search_path='' as $$
declare n int:=niv; c text; r jeu.questions; reps text[]; seen int[]; jun boolean:=coalesce((jeu.j(p.etat,siege)->>'junior')::boolean,false); noel boolean; tour int;
begin
  if jun then n:=case when th is not null then least(n,2) when random()<.75 then 1 else 2 end;
  end if;
  n:=greatest(1,least(5,n)); noel:=to_char(now(),'MMDD')>='1210' or to_char(now(),'MMDD')<'0107';
  -- ce que n'importe quel joueur de la partie a déjà vu, dans toutes ses parties
  select coalesce(array_agg(distinct x.question),'{}') into seen from jeu.deja x where x.joueur in (select value::uuid from jsonb_each_text(coalesce(p.secret->'proprio','{}')));
  if th is not null then
    select * into r from jeu.questions q where q.theme=th order by (q.id=any(p.vues)), (q.id=any(seen)), abs(q.niv-n), random() limit 1;
  else
    for tour in 1..4 loop
      if tour=2 then -- niveau épuisé : une question jamais vue du niveau le plus proche
        select q.niv into n from jeu.questions q where q.theme is null and q.id<>all(p.vues) and q.id<>all(seen) order by abs(q.niv-n),random() limit 1; n:=coalesce(n,greatest(1,least(5,niv))); end if;
      select q.cat into c from jeu.questions q where q.theme is null and q.niv=n and q.id<>all(p.vues)
        and (tour>2 or q.id<>all(seen))
        group by q.cat order by -ln(1-random())/((case when p.secret->'cats' ? q.cat then .02 else 1 end)*
          (case q.cat when 'Noël' then case when noel then 1.6 else .25 end when 'Calcul' then .35 when 'Dates' then .6 when 'Départements' then .55 else 1 end)) limit 1;
      select * into r from jeu.questions q where q.theme is null and q.niv=n and q.cat=c and q.id<>all(p.vues)
        and (tour>2 or q.id<>all(seen)) order by random() limit 1;
      exit when r.id is not null;
      if tour=3 then p.vues:='{}'; end if;
    end loop;
    p.secret:=jsonb_set(p.secret,'{cats}',(select coalesce(jsonb_agg(x),'[]') from (select x from (select c x,0 o union all select v,i::int from jsonb_array_elements_text(coalesce(p.secret->'cats','[]')) with ordinality t(v,i)) z order by o limit 4) y));
  end if;
  select array_agg(x order by random()) into reps from unnest(r.mauvaises||r.bonne) x;
  p.vues:=p.vues||r.id;
  insert into jeu.deja(joueur,question) select distinct j.id,r.id from jsonb_each_text(coalesce(p.secret->'proprio','{}')) z join jeu.joueurs j on j.id=z.value::uuid on conflict do nothing;
  p.etat:=p.etat||jsonb_build_object('actif',siege,'choix',null,'ok',null,'bonne',null,'repondu','[]'::jsonb,'q',jsonb_build_object('id',r.id,'cat',r.cat,'q',r.q,'reps',to_jsonb(reps),'duree',r.duree,'niv',r.niv));
  p.secret:=p.secret||jsonb_build_object('bonne',array_position(reps,r.bonne)-1,'rep',r.duree_rep,'reponses','{}'::jsonb,'prive','{}'::jsonb);
  return p;
end $$;

create function jeu.stat(p jeu.parties, siege text, ok boolean) returns void language sql set search_path='' as
$$ update jeu.joueurs set reponses=reponses+1, bonnes=bonnes+ok::int where id=(p.secret->'proprio'->>siege)::uuid and not coalesce((jeu.j(p.etat,siege)->>'local')::boolean,false) $$;

-- fin de partie : la victoire ne compte que s'il y avait au moins deux joueurs différents
create function jeu.termine(p jeu.parties, gagnant text, solo boolean default null) returns jeu.parties language plpgsql set search_path='' as $$
declare w uuid:=(p.secret->'proprio'->>gagnant)::uuid; avant uuid; apres uuid; loc boolean:=coalesce((jeu.j(p.etat,gagnant)->>'local')::boolean,false);
begin
  p.etat:=p.etat||jsonb_build_object('gagnant',gagnant,'solo_gagne',solo,'q',null,'compte',false,'nouveau_maitre',false);
  select id into avant from jeu.joueurs where cle is not null and victoires+victoires_mur>0 order by victoires+victoires_mur desc,bonnes desc,cree limit 1;
  if (select count(distinct value) from jsonb_each_text(p.secret->'proprio'))>1 then
    update jeu.joueurs set parties=parties+1 where id in (select distinct value::uuid from jsonb_each_text(p.secret->'proprio'));
    if not loc then
      update jeu.joueurs set victoires=victoires+(p.etat->>'mode'='coups')::int, victoires_mur=victoires_mur+(p.etat->>'mode'='mur')::int where id=w;
      p.etat:=p.etat||jsonb_build_object('compte',exists(select 1 from jeu.joueurs where id=w and cle is not null));
      select id into apres from jeu.joueurs where cle is not null and victoires+victoires_mur>0 order by victoires+victoires_mur desc,bonnes desc,cree limit 1;
      p.etat:=p.etat||jsonb_build_object('nouveau_maitre',apres=w and avant is distinct from apres);
    end if;
  end if;
  return jeu.va(p,'fin',null);
end $$;

create function jeu.sort(p jeu.parties, s text) returns jeu.parties language plpgsql set search_path='' as
$$ begin p.etat:=jeu.mj(p.etat,s,'{"vivant":false}'); p.etat:=jsonb_set(p.etat,'{sorties}',to_jsonb(array[s])||(p.etat->'sorties')); return p; end $$;

create function jeu.prochain(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare s text; v text[]; n int:=jsonb_array_length(p.etat->'j'); t int:=(p.etat->>'tour')::int; i int;
begin
  for s in select x->>'id' from jsonb_array_elements(p.etat->'j') x where (x->>'vivant')::boolean and coalesce((x->>'parti')::boolean,false) loop
    exit when cardinality(jeu.vivants(p.etat))<=1; p:=jeu.sort(p,s); end loop;
  v:=jeu.vivants(p.etat);
  if cardinality(v)=1 then return jeu.termine(p,v[1]); end if;
  if cardinality(v)=2 and n>2 then return jeu.finale(p,null); end if;
  for i in 1..n loop t:=(t+1)%n; s:=p.etat->'j'->t->>'id'; exit when s=any(v); end loop;
  p.etat:=p.etat||jsonb_build_object('tour',t,'actif',s,'q',null,'duel',null,'adieu',null,'choix',null,'bonne',null,'ok',null);
  return jeu.va(p,'tour',case when jeu.j(p.etat,s)->>'etat'='1' then 1700 else 1500 end);
end $$;

create function jeu.finale(p jeu.parties, retard text) returns jeu.parties language plpgsql set search_path='' as $$
declare v text[]:=jeu.vivants(p.etat); s text;
begin
  foreach s in array v loop p.etat:=jeu.mj(p.etat,s,'{"etat":0}'); end loop;
  p.etat:=p.etat||jsonb_build_object('finale',true,'q',null,'duel',null,'adieu',null,'actif',case when retard is null then v[1+floor(random()*2)::int] when v[1]=retard then v[2] else v[1] end,
    'chronos',jsonb_build_object(v[1],case when v[1]=retard then 45000 else 60000 end,v[2],case when v[2]=retard then 45000 else 60000 end),'nf',0);
  return jeu.va(p,'finale_intro',10000);
end $$;
create function jeu.finale_q(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare a text:=p.etat->>'actif'; nf int:=(p.etat->>'nf')::int;
begin p:=jeu.pose(p,a,least(5,floor(3+nf/6.0+random())::int)); p.etat:=p.etat||jsonb_build_object('nf',nf+1);
  return jeu.va(p,'question',500+(p.etat->'q'->>'duree')::int+(p.etat->'chronos'->>a)::int); end $$;

-- ---------- seul contre tous ----------
create function jeu.mur(e jsonb) returns text[] language sql immutable set search_path='' as
$$ select coalesce(array_agg(s),'{}') from unnest(jeu.vivants(e)) s where s<>e->'mur'->>'solo' $$;
create function jeu.mur_q(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare n int:=(p.etat->'mur'->>'n')::int;
begin
  p:=jeu.pose(p,p.etat->'mur'->>'solo',floor(1+n*4/11.0+random()*.999)::int);
  p.etat:=jsonb_set(p.etat,'{mur}',(p.etat->'mur')||jsonb_build_object('n',n+1,'joker',null,'seconde',false,'chance',false,'tombes','[]'::jsonb,'solo_pret',false));
  return jeu.va(p,'mur_question',3000+(p.etat->'q'->>'duree')::int+(p.etat->'opt'->>'temps')::int*1000);
end $$;

-- ---------- avance d'une étape ----------
create function jeu.suite(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
declare e jsonb:=p.etat; a text:=e->>'actif'; v text[]; ok boolean; s text; perd text; b int:=(p.secret->>'bonne')::int; t int; used int; tombes text[]; w text; solo text:=e->'mur'->>'solo'; r record;
begin
  p.maj:=now();
  case p.phase
  when 'generique' then
    if e->>'mode'='mur' then return jeu.va(p,'roue',11000); end if;
    return jeu.va(p,'accueil',12500);
  when 'accueil','niveau','orange' then return jeu.prochain(p);
  when 'tour' then p:=jeu.pose(p,a,jeu.niveau(e)); return jeu.va(p,'question',500+(p.etat->'q'->>'duree')::int+(e->'opt'->>'temps')::int*1000);
  when 'question' then -- plus de temps
    if coalesce((e->>'finale')::boolean,false) then p.etat:=jsonb_set(e,array['chronos',a],'0'); end if;
    p.phase:='suspense'; return jeu.suite(p);
  when 'suspense' then
    ok:=coalesce((e->>'choix')::int=b,false); perform jeu.stat(p,a,ok);
    p.etat:=p.etat||jsonb_build_object('ok',ok,'bonne',b,'nb',(e->>'nb')::int+1);
    if coalesce((e->>'finale')::boolean,false) then
      if not ok and e->>'choix' is not null then p.etat:=jsonb_set(p.etat,array['chronos',a],to_jsonb(greatest(0,(p.etat->'chronos'->>a)::int-5000))); end if;
      return jeu.va(p,'verdict',case when ok then 1300 else 2800 end);
    end if;
    return jeu.va(p,'verdict',case when jsonb_typeof(e->'duel')='object' then case when ok then 4200 else 3700+(p.secret->>'rep')::int end when ok then 2100 else 3600+(p.secret->>'rep')::int end);
  when 'verdict' then
    ok:=(e->>'ok')::boolean;
    if coalesce((e->>'finale')::boolean,false) then
      select x into w from unnest(jeu.vivants(e)) x where x<>a;
      if (e->'chronos'->>a)::int<=0 then p:=jeu.sort(p,a); return jeu.va(p,'zero',3400); end if;
      if ok then p.etat:=jsonb_set(e,'{actif}',to_jsonb(w)); end if;
      return jeu.finale_q(p);
    end if;
    if jsonb_typeof(e->'duel')='object' then
      perd:=case when ok then e->'duel'->>'de' else e->'duel'->>'contre' end; p:=jeu.sort(p,perd);
      p.etat:=p.etat||jsonb_build_object('adieu',perd,'q',null); return jeu.va(p,'sortie',5000);
    end if;
    if ok then return jeu.prochain(p); end if;
    t:=case when e->'opt'->>'rythme'='rapide' then 2 else (jeu.j(e,a)->>'etat')::int+1 end;
    p.etat:=jeu.mj(e,a,jsonb_build_object('etat',t))||'{"q":null}';
    return case when t=1 then jeu.va(p,'orange',2900) else jeu.va(p,'rouge',4700) end;
  when 'rouge' then
    if cardinality(jeu.vivants(e))=2 then return jeu.finale(p,a); end if;
    p.etat:=e||jsonb_build_object('duel',jsonb_build_object('de',a)); return jeu.va(p,'adversaire',25000);
  when 'adversaire' then
    if e->'duel'->>'contre' is null then
      select x into s from unnest(jeu.vivants(e)) x where x<>a order by random() limit 1;
      p.etat:=jsonb_set(e,'{duel,contre}',to_jsonb(s)); end if;
    return jeu.va(p,'versus',4000);
  when 'versus' then p.etat:=e||jsonb_build_object('actif',e->'duel'->>'contre'); return jeu.va(p,'theme',30000);
  when 'theme' then
    if e->'duel'->>'theme' is null then
      select id into t from jeu.themes where not (e->'pris' ? id::text) order by random() limit 1;
      p.etat:=jsonb_set(e,'{duel,theme}',to_jsonb(coalesce(t,0))); end if;
    p.etat:=jsonb_set(p.etat,array['pris',p.etat->'duel'->>'theme'],jeu.j(p.etat,a)->'nom'); return jeu.va(p,'duel_intro',4800);
  when 'duel_intro' then p:=jeu.pose(p,a,jeu.niveau(e),(e->'duel'->>'theme')::int);
    return jeu.va(p,'question',500+(p.etat->'q'->>'duree')::int+greatest(20,(e->'opt'->>'temps')::int)*1000);
  when 'sortie' then
    -- chacun garde sa couleur : un orange reste orange. Seul un rouge qui a gagné son duel redescend à l'orange.
    foreach s in array jeu.vivants(e) loop if (jeu.j(p.etat,s)->>'etat')::int>1 then p.etat:=jeu.mj(p.etat,s,'{"etat":1}'); end if; end loop; p.etat:=p.etat||'{"duel":null,"adieu":null}';
    if cardinality(jeu.vivants(p.etat))=2 then return jeu.finale(p,null); end if;
    return jeu.prochain(p);
  when 'finale_intro' then return jeu.finale_q(p);
  when 'zero' then v:=jeu.vivants(e); return jeu.termine(p,v[1]);
  -- seul contre tous
  when 'roue' then return jeu.va(p,'mur_intro',6800);
  when 'mur_intro' then return jeu.mur_q(p);
  when 'mur_question' then return jeu.va(p,'mur_suspense',3000);
  when 'mur_suspense' then
    ok:=coalesce((p.secret->'reponses'->solo->>'c')::int=b,false);
    if not ok and coalesce((e->'mur'->>'chance')::boolean,false) and not (e->'mur'->>'seconde')::boolean and p.secret->'reponses' ? solo and not coalesce((jeu.j(e,solo)->>'parti')::boolean,false) then
      p.secret:=jsonb_set(jsonb_set(p.secret,'{prive,masque}',coalesce(p.secret->'prive'->'masque','[]')||(p.secret->'reponses'->solo->'c')),'{reponses}',(p.secret->'reponses')-solo);
      p.etat:=jsonb_set(jsonb_set(e,'{mur,seconde}','true'),'{mur,solo_pret}','false'); return jeu.va(p,'mur_question',18000);
    end if;
    tombes:=array(select x from unnest(jeu.mur(e)) x where coalesce((p.secret->'reponses'->x->>'c')::int,-1)<>b);
    for r in select x s from unnest(jeu.mur(e)||solo) x loop perform jeu.stat(p,r.s,(p.secret->'reponses'->r.s->>'c')::int is not distinct from b);
      if r.s<>solo and (p.secret->'reponses'->r.s->>'c')::int=b then p.secret:=jsonb_set(p.secret,array['score',r.s],to_jsonb(coalesce((p.secret->'score'->>r.s)::bigint,0)+100000-least(90000,(p.secret->'reponses'->r.s->>'t')::int))); end if; end loop;
    foreach s in array tombes loop p.etat:=jeu.mj(p.etat,s,jsonb_build_object('vivant',false,'tombe_a',(e->'mur'->>'n')::int)); end loop;
    p.etat:=p.etat||jsonb_build_object('ok',ok,'bonne',b,'choix',p.secret->'reponses'->solo->'c','nb',(e->>'nb')::int+1);
    p.etat:=jsonb_set(p.etat,'{mur}',(p.etat->'mur')||jsonb_build_object('tombes',to_jsonb(tombes),'gains',(e->'mur'->>'gains')::int+ok::int,
      'repartition',(select jsonb_agg((select count(*) from jsonb_each(p.secret->'reponses') z where z.key<>solo and (z.value->>'c')::int=i)) from generate_series(0,3) i)));
    return jeu.va(p,'mur_verdict',case when ok then 5600 else 5400+(p.secret->>'rep')::int end);
  when 'mur_verdict' then
    if not (e->>'ok')::boolean or coalesce((jeu.j(e,solo)->>'parti')::boolean,false) then
      select x->>'id' into w from jsonb_array_elements(e->'j') x where x->>'id'<>solo order by (x->>'vivant')::boolean desc, coalesce((x->>'tombe_a')::int,99) desc, coalesce((p.secret->'score'->>(x->>'id'))::bigint,0) desc limit 1;
      return jeu.termine(p,w,false);
    end if;
    if cardinality(jeu.mur(e))=0 or (e->'mur'->>'gains')::int>=12 then return jeu.termine(p,solo,true); end if;
    return jeu.mur_q(p);
  else return p; end case;
end $$;

-- ce qui part vers les téléphones
create function jeu.vue(p jeu.parties) returns jsonb language sql stable set search_path='' as $$
  select jsonb_build_object('code',p.code,'phase',p.phase,'v',p.version,'debut',floor(extract(epoch from p.debut)*1000),'fin',floor(extract(epoch from p.fin)*1000),'t',floor(extract(epoch from clock_timestamp())*1000),'e',p.etat) $$;
create function jeu.garde(p jeu.parties) returns jeu.parties language plpgsql set search_path='' as $$
begin
  p.version:=p.version+1; p.maj:=now();
  update jeu.parties set hote=p.hote,phase=p.phase,version=p.version,debut=p.debut,fin=p.fin,etat=p.etat,secret=p.secret,vues=p.vues,maj=p.maj where code=p.code;
  perform realtime.send(jeu.vue(p),'etat','p:'||p.code,true);
  return p;
end $$;
