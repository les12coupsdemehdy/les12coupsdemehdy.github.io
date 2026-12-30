# ZIGU, mode d'emploi

ZIGU est un jeu de cartes en HTML, CSS et JavaScript, sans aucun outil à installer.

## Le mettre en ligne gratuitement

1. Crée un dépôt sur github.com, puis « Add file », « Upload files » et envoie les fichiers.
2. Réglages du dépôt, « Pages », choisis la branche `main`. Le jeu est en ligne en une minute environ, à l'adresse affichée.

Contre l'ordi et sur le même téléphone, rien d'autre n'est nécessaire. Pour les parties en ligne, il faut un projet Supabase (gratuit) : on y lance les fichiers du dossier `serveur/` dans l'ordre des numéros, puis on met l'adresse et la clé publique du projet dans `reseau.js` et l'adresse dans la ligne Content-Security-Policy de `zigu.html`. Sur le site des 12 coups, tout cela est déjà fait.

## Quel fichier fait quoi

| Fichier | Contenu |
|---|---|
| `zigu-moteur.js` | les règles, le compte des points et l'ordinateur |
| `zigu.js` | l'affichage, les gestes, les scores, les parties en ligne |
| `zigu-son.js` | la musique et les bruitages, fabriqués par le code |
| `zigu.css` | les couleurs et la mise en page |
| `serveur/12_zigu.sql` | l'arbitre des parties en ligne |

## Changer quelque chose

- Couleurs des cartes : `--c0` à `--c4`, en haut de `zigu.css`.
- Force de l'ordinateur : fonction `choisit` dans `zigu-moteur.js` (le `bruit` le rend plus distrait).
- Prénoms des adversaires : `NOMS` dans `zigu.js`.
- Une nouvelle façon de marquer : fonction `ligne` dans `zigu-moteur.js` et `zigu.points` dans le fichier SQL, les deux doivent dire la même chose.
- Après un changement, augmente le numéro `?v=` du fichier dans `zigu.html`, sinon les téléphones gardent l'ancien.

## Crédits

Nom, logo, dessins, musique et sons originaux. Police Bricolage Grotesque (licence OFL). Règles inspirées d'IPSO, un jeu d'Alexandre Droit édité par Gigamic ; ZIGU n'a aucun lien avec eux.
