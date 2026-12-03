# Tech Plan — Évaluation : Ennemi sinusoïdal à tir Spread Shot configurable

## 1. Objectif
Ajouter un second type d'ennemi dans le jeu respectant les critères de `EVALUATION.md` :
- Déplacement en courbe sinusoïdale configurable ;
- Tir en éventail (*Spread Shot*) configurable en nombre de projectiles et en angle total (supportant aussi bien un cône étroit comme 3 balles sur 30° qu'une salve circulaire comme 60 balles sur 360°) ;
- Taux d'apparition (*spawn rate* / poids de sélection et cadence globale) piloté par fichier JSON ;
- Apparence visuelle distincte de l'ennemi de base.

## 2. Approche architecturale (sans code)
L'implémentation s'appuie strictement sur les patterns existants du projet :
1. **Données JSON typées (`Entity / Data`)** :
   - Créer un fichier de configuration JSON dédié aux ennemis, chargé au préchargement dans `HomeScene` sur le même modèle que les vaisseaux joueur (`playerShips.json`), puis lu depuis le cache Phaser par `EntityManager`.
   - Définir des interfaces/types TypeScript stricts décrivant la configuration globale du spawner (intervalle, plafond d'ennemis actifs) et la fiche de chaque type d'ennemi (apparence, vie, vitesse, paramètres sinusoïdaux, poids de spawn, délais de tir, nombre de projectiles, angle de dispersion et caractéristiques des balles).
   - Centraliser les clés d'assets/données et valeurs par défaut dans des constantes nommées (`GameConstants` et constantes statiques de classe).
2. **Séparation stricte Entity / Composants** :
   - **Composant `Movement`** : conserver les déplacements horizontaux/verticaux existants utilisés par le joueur et ajouter une méthode de déplacement sinusoïdal horizontal paramétrable (amplitude et fréquence) pilotée par le temps écoulé de l'entité.
   - **Composant `Weapon`** : conserver la signature de tir existante pour le joueur et enrichir le tir avec une configuration de dispersion (`bulletCount` et `spreadAngleDeg`), gérant automatiquement le cas mono-projectile, les éventails centrés (`< 360°`) et les cercles complets (`360°`) sans chevauchement à la jonction.
   - **Composant `Health`** : permettre la mise à jour de la santé maximale lors de la réutilisation d'un ennemi issu du pool sans déclencher d'événement UI parasite.
3. **Pooling et réinitialisation d'état dans `Enemy`** :
   - Un même pool `Enemy` devant pouvoir incarner différents types d'ennemis au cours d'une partie, la méthode d'activation (`enable`) réinitialise systématiquement : texture, échelle, teinte de base (`setTint` ou `clearTint` selon le JSON), corps physique circulaire, animations en cours, indicateur de flash blanc (remplaçant le test sur `isTinted` pour ne pas entrer en conflit avec la teinte propre à l'ennemi), timer de tir, durée de vie interne et composants (`Health`, `Movement`, `Weapon`).
   - Borner horizontalement l'ennemi à l'écran pendant sa sinusoïde pour éviter qu'il ne sorte par les côtés.
4. **Spawn piloté par données dans `EntityManager`** :
   - Dimensionner le pool de balles ennemies pour absorber sans saturation des salves allant jusqu'à 60 projectiles sur 360°.
   - Sélectionner le type d'ennemi à faire apparaître par tirage pondéré (`spawnWeight`) à partir du JSON et appliquer l'intervalle/plafond configurés.
   - Conserver zéro dépendance de la logique métier vers les scènes UI (`MainUIScene`).

## 3. Fichiers touchés
- `TECH_PLAN.md` : présent document d'architecture.
- `public/assets/Data/enemies.json` : configuration JSON des ennemis (`ufo` de base + nouvel ennemi `sineSpread`) et paramètres de spawn.
- `src/gameData/EnemiesData.ts` : types TypeScript pour la configuration JSON des ennemis.
- `src/GameConstants.ts` : ajout des constantes nommées pour la clé de données JSON et les valeurs par défaut.
- `src/scenes/HomeScene.ts` : chargement du fichier JSON `enemies.json` au `preload`.
- `src/components/Health.ts` : méthode de réinitialisation de la santé maximale pour le pooling multi-types.
- `src/components/Movement.ts` : support des paramètres sinusoïdaux et du déplacement en sinusoïde.
- `src/components/Weapon.ts` : support du *Spread Shot* (nombre de projectiles + angle en degrés) et mise à jour des données de balle.
- `src/entities/Enemy.ts` : configuration complète par données JSON, teinte visuelle persistante distincte du flash d'impact, reset propre pour le pooling et clamping horizontal.
- `src/managers/EntityManager.ts` : lecture du JSON, sélection pondérée par `spawnWeight`, cadence/limite configurables et capacité de pool de balles adaptée.

## 4. Étapes de commits atomiques
1. `docs: add technical plan for configurable enemy evaluation`
2. `feat(data): add JSON configuration, TypeScript types, and constants for enemies`
3. `feat(components): add sinusoidal movement, spread shot, and max health reset`
4. `feat(enemy): configure Enemy visuals, physics, and components from JSON with pool reset`
5. `feat(spawner): drive enemy spawning and type weights from enemies JSON config`

## 5. Vérification et playtest manuel prévus
- Compilation TypeScript stricte (`npx tsc --noEmit`) et build de production sans télémétrie (`npm run build-nolog`).
- Vérification des cas limites du Spread Shot en modifiant uniquement `public/assets/Data/enemies.json` :
  - Configuration nominale (3 projectiles sur 30°, sinusoïde active) ;
  - Configuration extrême mentionnée dans le sujet (60 projectiles sur 360°) ;
  - Modification de `spawnWeight` (ex. `0` puis valeur dominante) pour vérifier l'impact immédiat sans toucher au code ;
  - Vérification de la réutilisation d'instances poolées entre l'ennemi rouge de base et le nouvel ennemi teinté (pas de fuite de teinte, d'échelle, de vitesse ou de cadence de tir).

## 6. Risques identifiés et mitigations
- **Conflit entre teinte permanente et flash blanc d'impact** : le code initial utilise `isTinted` pour savoir si l'ennemi est en train de flasher blanc ; utiliser un booléen dédié `_isHitFlashing` et réappliquer la teinte de base du JSON après le délai de flash résout ce conflit.
- **Saturation du pool de balles ennemies lors de tirs 60 × 360°** : porter la capacité du pool de balles ennemies à une taille suffisante via une constante nommée dans `EntityManager`.
- **Fuite d'état entre deux spawns d'un même objet poolé** : réinitialiser explicitement l'échelle, la teinte, les écouteurs d'animation, les paramètres de `Movement`/`Weapon` et la vie max dans `Enemy.enable`.

## 7. Questions ouvertes
Aucune question bloquante ; les valeurs d'équilibrage par défaut (`spawnWeight`, vitesse, amplitude/fréquence sinusoïdale, 3 projectiles sur 30°) restent ajustables directement dans `public/assets/Data/enemies.json`.
