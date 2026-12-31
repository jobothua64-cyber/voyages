---
name: nouvelle-ville
description: Préparer une ville de A à Z, de son nom à une ville prête à trier sur le téléphone. Pour « on va à Rome », « ajoute Lisbonne », ou reprendre une ville commencée.
---
# Nouvelle ville

**Demande en une fois** ce qui manque : dates ou saison, combien de jours, ce qu'ils ont déjà réservé, ce qu'ils ont envie d'y trouver. Pas de dates ? On prépare la ville quand même.

1. **Poser.** Ajoute la ville à `villes/index.json` (fuseau, cadre). Cadre : tout ce qu'on visite dans la journée, pas la région.
2. **La carte.** cartographe : `rues.json`, `metro.json`, puis `commande.json` pour lancer le robot.
3. **Trouver.** chasseur, puis gourmand. Attends-les avant la suite : ils écrivent dans le même fichier. Repère : 150 lieux et plus pour une grande ville, 60 pour une moyenne. Ce n'est pas un objectif, un lieu faible ne comble pas un trou.
4. **Vérifier l'essentiel.** verificateur sur l'existence et la position de tous, puis horaires et prix des 40 plus cités. citadin en même temps, sur `ville.json`.
5. **Donner envie.** photographe et conteur sur ces 40. moment ensuite, qui a besoin des positions et des horaires.
6. **Contrôler.** `outils/doublons.mjs`, `outils/controle.mjs`, puis critique sur dix fiches au hasard.
7. **Mettre dans l'appli.** `/publier`. Tout arrive « À trier » : personne n'a trié à leur place.

**Rends** : combien de lieux, combien vérifiés, les dix qui sortent du lot avec une raison chacun, les trous connus, et ce qui se réserve tout de suite.

Trop gros pour une conversation ? Coupe après l'étape 4 et note la suite dans `ETAT.md`.
