# Benchmark navigateur du canvas

Ce protocole vérifie le comportement réel de Yekola avec des tableaux volumineux. Les tests unitaires de l'index spatial ne remplacent pas cette mesure dans un navigateur.

## 1. Générer les tableaux de test

Depuis la racine du dépôt :

```bash
node scripts/generate-canvas-benchmark.mjs 1000
node scripts/generate-canvas-benchmark.mjs 5000
node scripts/generate-canvas-benchmark.mjs 10000
```

Les fichiers sont créés dans `.local-benchmarks/`, dossier ignoré par Git. Le générateur accepte aussi un chemin de sortie explicite. Chaque document contient un mélange de rectangles, ellipses et connecteurs liés, répartis sur une grande surface.

## 2. Importer un tableau

1. Démarrer Yekola avec `npm run dev`.
2. Ouvrir l'application dans Chrome ou Edge.
3. Dans le menu principal, choisir **Ouvrir JSON…** et importer le fichier généré.
4. Vérifier le nombre total avec la console du navigateur :

   ```js
   document.querySelector('main')?.dataset.elementCount
   ```

5. Vérifier que le nombre d'éléments SVG montés est nettement inférieur au total lorsque le zoom est à 100 % :

   ```js
   document.querySelectorAll('[data-element-id]').length
   ```

## 3. Mesurer les gestes

Pour chaque tableau (1k, 5k, 10k), ouvrir DevTools → **Performance**, activer l'enregistrement puis effectuer pendant 10 à 15 secondes :

- pan avec **Espace + glisser** ;
- zoom avec la molette, puis zoom arrière ;
- sélectionner un élément isolé et le déplacer sur une longue distance ;
- redimensionner et faire pivoter un élément ;
- tracer une sélection rectangulaire (marquee) ;
- créer un connecteur entre deux formes, puis déplacer une forme déjà liée pour vérifier que son connecteur reste visible et suit correctement son ancre.

Arrêter l'enregistrement. Relever les longues tâches (plus de 50 ms), les frames lentes, les éventuelles saccades et les erreurs console. Refaire une deuxième passe après le premier rendu pour distinguer le coût initial de génération RoughJS du coût des interactions avec le cache chaud.

## 4. Vérifications fonctionnelles obligatoires

- Aucun élément ne disparaît après pan/zoom ou après la fin d'un geste.
- Les connecteurs liés restent visibles pendant le déplacement, le redimensionnement et la rotation de leur forme.
- La sélection au clic et au marquee cible les bons éléments.
- Les éléments hors écran réapparaissent lorsqu'on revient dans leur zone.
- Le nombre d'éléments reste identique après sauvegarde et rechargement du tableau.

## 5. Rapport à transmettre

Pour chaque taille, noter : navigateur/version, processeur, mémoire, nombre d'éléments importés, nombre d'éléments SVG visibles, plus longue tâche observée, qualité ressentie du pan/zoom et résultat des vérifications fonctionnelles. Joindre si possible une capture du panneau Performance.

**Ne pas cocher la validation navigateur de P0 avant d'avoir effectué ces essais sur la machine cible.**
