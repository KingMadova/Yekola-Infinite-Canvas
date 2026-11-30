# Yekola — plan d'implémentation des évolutions

Ce plan consolide la spécification fonctionnelle fournie, les écarts relevés pendant l'audit de Koboyo et les priorités d'architecture déjà retenues pour Yekola. Les évolutions sont livrées par phases indépendantes sur la branche `fix/p0-canvas-safety`.

## Principes non négociables

- Une fonctionnalité n'est considérée comme terminée que si elle est utilisable dans le canvas, sérialisée dans IndexedDB/JSON, restaurée à l'import et rendue correctement dans les exports concernés.
- Les documents existants restent compatibles : les nouveaux champs sont optionnels ou migrés avec une valeur par défaut.
- Pas de dépendance à un backend pour les fonctions annoncées comme locales/offline.
- Les bibliothèques d'icônes doivent avoir une licence compatible. Le pack Koboyo reste désactivé tant qu'une autorisation écrite spécifique à Yekola n'a pas été obtenue ; la disponibilité du dépôt GitHub ne vaut pas autorisation de redistribution dans un whiteboard concurrent.
- Les modifications sont regroupées en commits lisibles. Les contrôles finaux (lint, build, tests et essais manuels) sont effectués après les phases, puis corrigés en une passe de stabilisation.

## Phases

### P0 — Performance et stabilité du canvas
- [x] Culling des éléments hors écran avec marge de préchargement, en conservant les éléments sélectionnés/édités et la carte complète nécessaire aux liaisons.
- [ ] Mesurer et optimiser le hit-testing et le snapping sur les grands tableaux.
- [ ] Vérifier les caches RoughJS, leur invalidation et les rendus pendant déplacement/redimensionnement.
- [ ] Ajouter des tests de non-régression sur les opérations géométriques et les documents volumineux.

**Critère de sortie :** les tableaux denses restent manipulables, sans perte d'éléments, de connecteurs liés ou de sélection lors du pan/zoom.

### P1 — Formes et barre d'outils contextuelle
- [ ] Étendre le catalogue de formes (parallélogramme, trapèze, hexagone, pentagone, octogone, cœur, croix, document, processus, entrée manuelle, composant, package, cube, acteur, délai, etc.).
- [ ] Unifier rendu SVG, limites, hit-testing, points d'ancrage et sérialisation via le registre d'éléments.
- [ ] Adapter la barre de propriétés au type et à la sélection : forme, texte, connecteur, image, icône et sélection multiple.
- [ ] Ajouter le menu contextuel sur le canvas et les éléments.

**Critère de sortie :** chaque forme est dessinable, sélectionnable, redimensionnable, éditable, exportable et restaurable.

### P2 — Connecteurs avancés
- [ ] Styles droit, coudé, courbe et multi-segments.
- [ ] Points de contrôle et poignées manipulables pour les connecteurs multi-points.
- [ ] Flèches de début/fin, ligne simple, pointillée et libellés.
- [ ] Ancrages fiables sur les formes, recalculés après déplacement, redimensionnement et rotation.
- [ ] Création rapide d'un nœud lié avec Tab et points d'ancrage visibles au survol.

**Critère de sortie :** le chemin affiché, le hit-testing, les poignées, l'édition, l'export SVG/PNG et les bindings utilisent la même géométrie.

### P3 — Texte et propriétés précises
- [ ] Texte enrichi (gras, italique, souligné, barré) sans HTML arbitraire ; prise en charge dans le rendu SVG et les exports.
- [ ] Alignement horizontal/vertical, padding, hauteur de ligne et espacement des lettres.
- [ ] Opacité, position X/Y, dimensions W/H, rotation et ordre des calques.
- [ ] Liens URL éditables et vérifiables.
- [ ] Édition adaptée aux formes, blocs de texte et libellés de connecteurs.

**Critère de sortie :** les propriétés restent cohérentes après édition, duplication, undo/redo, sauvegarde, import et export.

### P4 — Outils visuels et objets avancés
- [ ] Bibliothèque d'icônes locale, consultable et extensible par adaptateurs de fournisseurs autorisés.
- [ ] Tableaux éditables.
- [ ] Graphiques barres, lignes et secteurs avec données modifiables.
- [ ] Frames (téléphone, tablette, navigateur, desktop), swimlanes et wireframes.
- [ ] Intégration web clairement signalée comme dépendante du réseau et non garantie hors ligne.
- [ ] Import local d'images avec persistance Blob et export autonome.

**Critère de sortie :** les objets avancés sont manipulables comme des éléments natifs et ne disparaissent pas lors d'un cycle sauvegarde/export/import.

### P5 — Diagram-as-Code complet
- [ ] Syntaxe documentée et validation avec erreurs de ligne compréhensibles.
- [ ] Flowchart, séquence, ERD, classes/UML, BPMN, mindmap, wireframe, organigramme et machine à états.
- [ ] Graphiques barres/lignes/secteurs alimentés par des données structurées.
- [ ] Attributs de formes, couleurs, remplissage, typographie et icônes autorisées.
- [ ] Mise à jour ciblée d'un groupe de diagramme sans remplacer les autres éléments.
- [ ] Sérialisation bidirectionnelle aussi fidèle que possible.

**Critère de sortie :** compiler, modifier dans le canvas, resynchroniser le code et recompiler ne détruit pas les éléments hors du groupe.

### P6 — Présentation, raccourcis, PWA et finition
- [ ] Navigation clavier, raccourcis cohérents et aide contextuelle.
- [ ] Mode présentation avec cadrage, navigation et gestion des contenus.
- [ ] Thèmes, grilles, responsive et accessibilité des contrôles.
- [ ] Vérification offline, mise à jour du cache Service Worker et restauration après fermeture.
- [ ] Exports PNG/SVG/JSON et import testés sur les nouveaux types d'objets.
- [ ] Passe finale lint, TypeScript, build, tests automatisés et scénario manuel de bout en bout.

**Critère de sortie :** parcours complet création → édition → sauvegarde → fermeture → restauration → export, en ligne et hors ligne pour les fonctions locales.

## État des livraisons

- Base : branche `fix/p0-canvas-safety`.
- Icônes : architecture multi-fournisseur préparée ; fournisseur Koboyo verrouillé en attente d'autorisation écrite.
- P0 : culling du rendu hors écran ajouté ; reste de la phase à compléter et à valider localement.
