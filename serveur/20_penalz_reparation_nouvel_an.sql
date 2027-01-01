-- PENALZ : réparation du passage au nouvel an. Supabase refuse un UPDATE sans WHERE. À lancer après 19_penalz_petite_finale.sql.
do $$ declare f text; a text; begin
  a:=pg_get_functiondef('penalz.nouvel_an()'::regprocedure); f:=replace(a,'update penalz.clubs set pts=0,v=0,d=0;','update penalz.clubs set pts=0,v=0,d=0 where pts<>0 or v<>0 or d<>0;'); if f=a then raise exception 'nouvel_an'; end if; execute f; end $$;
-- et si un jour le passage à la nouvelle année échoue encore, personne ne reste bloqué dehors : le jeu continue et on réessaie au prochain appel
create or replace function penalz.moi(u uuid) returns void language plpgsql set search_path='' as $$ begin
  begin perform penalz.nouvel_an(); exception when others then raise warning 'nouvel_an : %',sqlerrm; end;
  insert into penalz.joueurs(joueur) values(u) on conflict(joueur) do update set vu=now(); end $$;
revoke all on function penalz.moi(uuid),penalz.nouvel_an() from public;
