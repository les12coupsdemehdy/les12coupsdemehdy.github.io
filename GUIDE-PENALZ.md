# PENALZ

Duel de pénaltys en 3D : penalz.html. Le serveur est dans serveur/15_penalz.sql puis 16_penalz_clubs.sql puis 17_penalz_stades.sql puis 18_penalz_championnat.sql puis 19_penalz_petite_finale.sql, puis `20_penalz_reparation_nouvel_an.sql` (schéma "penalz", fonctions pz_*).

- 5 tirs chacun, 5 endroits, puis mort subite. Le gardien arrête seulement s'il choisit le même endroit. Doré : frappe parfaite, +5 pièces par but. Entre amis : pas de chrono. En ligne : 45 s, et être lent ne fait pas perdre.
- Classement : 3 points par victoire contre un vrai joueur (en ligne, tournoi, entre amis), 12 matchs par jour au plus contre la même personne.
- Championnat du monde : du 1er janvier au 31 décembre à minuit (Paris). Au nouvel an, le premier est sacré, tout est archivé au palmarès et les points repartent à zéro.
- Tournois : 3 points par victoire contre un vrai joueur, et une petite finale pour la 3e place.
- Réussite : à partir de 5 matchs.
- 7 clubs fixes : PARADISIA, LIGHTNING, NECROZ, SOLARIS, DIABLOS, MAGMA, ROSWELL. Le club premier de la semaine donne un Pack Légende à ses buteurs.
- 3 630 objets, 259 stades (14 lieux avec 18 ambiances, et un stade par club). Même club : le 2e joueur est en tenue extérieure. Les packs se gagnent en jouant, rien ne s'achète avec de l'argent.
- compte.js : le compte commun, sur le menu des jeux et CALIPSO.

Crédits
- Corps des joueurs : MakeHuman (CC0).
- Mouvements : The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
- Moteur 3D : three.js (MIT). Police : Barlow Condensed (OFL).
- Musiques : Mehdy, avec Suno. Bruitages : fabriqués pour le jeu.
