-- Les 12 coups de Mehdy : tout ce qui est sensible vit dans le schéma privé "jeu".
-- Les navigateurs n'ont accès à aucune table, seulement aux fonctions de 03_api.sql.
create schema if not exists jeu;
revoke all on schema jeu from public;

create table jeu.joueurs(
  id uuid primary key default gen_random_uuid(),
  pseudo text not null check (char_length(pseudo) between 2 and 14),
  cle text unique,                -- pseudo normalisé, réservé aux comptes (null pour un invité)
  hash text,                      -- bcrypt, null pour un invité
  perso jsonb not null default '{}',
  victoires int not null default 0,
  victoires_mur int not null default 0,
  parties int not null default 0,
  bonnes int not null default 0,
  reponses int not null default 0,
  cree timestamptz not null default now(),
  vu timestamptz not null default now()
);
create index joueurs_classement on jeu.joueurs ((victoires+victoires_mur) desc, bonnes desc) where cle is not null;
create table jeu.sessions(jeton bytea primary key, joueur uuid not null references jeu.joueurs on delete cascade, expire timestamptz not null default now()+interval '180 days');
create index on jeu.sessions(joueur);
create table jeu.essais(cle text not null, quand timestamptz not null default now());
create index on jeu.essais(cle, quand);
create table jeu.themes(id int primary key, nom text not null, sous text not null);
create table jeu.questions(id int primary key, niv int not null, cat text not null, theme int references jeu.themes, q text not null, bonne text not null, mauvaises text[] not null, duree int not null, duree_rep int not null);
create index on jeu.questions(niv, cat) where theme is null;
create index on jeu.questions(theme);
create table jeu.deja(joueur uuid references jeu.joueurs on delete cascade, question int, primary key(joueur, question));
create table jeu.parties(
  code text primary key,
  hote uuid references jeu.joueurs on delete set null,
  phase text not null default 'salon',
  version int not null default 1,
  debut timestamptz not null default now(),
  fin timestamptz,                -- quand la phase se termine toute seule
  etat jsonb not null,            -- visible par tous les joueurs de la partie
  secret jsonb not null default '{}', -- bonne réponse, réponses du mur, propriétaires des sièges
  vues int[] not null default '{}',
  maj timestamptz not null default now()
);
create index on jeu.parties(maj);
do $$ declare t text; begin
  foreach t in array array['joueurs','sessions','essais','themes','questions','deja','parties'] loop
    execute format('alter table jeu.%I enable row level security', t);
  end loop; end $$;
