# CALIPSO, mode d'emploi

CALIPSO (ex-ZIGU) est un jeu de cartes en HTML, CSS et JavaScript.

| Fichier | Contenu |
|---|---|
| `calipso-moteur.js` | les règles, le compte des points et l'ordinateur |
| `calipso.js` | l'affichage, les gestes, les scores, les parties en ligne |
| `lib/calipso3d.js` | les cartes et la pyramide en 3D (three.js, licence MIT) |
| `calipso-son.js` | les musiques et les bruitages |
| `calipso.css` | les couleurs et la mise en page |
| `serveur/12_zigu.sql` puis `serveur/14_calipso.sql` | l'arbitre des parties en ligne |
| `zigu.html` | renvoie les anciens liens vers `calipso.html` |

Après un changement, augmente le numéro `?v=` du fichier dans `calipso.html`.
Si un téléphone ne sait pas faire de 3D, le jeu passe tout seul en version simple. Pour la voir : `calipso.html?2d`.

## Crédits

Polices Montserrat et Russo One (SIL Open Font License). 3D : three.js (MIT). Images, musiques et bruitages fabriqués pour le jeu.
