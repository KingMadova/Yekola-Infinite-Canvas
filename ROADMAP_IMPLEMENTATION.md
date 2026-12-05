# Yekola — plan d'implémentation des évolutions

Ce plan consolide la spécification fonctionnelle fournie, les écarts relevés pendant l'audit de Koboyo et les priorités d'architecture déjà retenues pour Yekola. Les évolutions sont livrées par phases indépendantes sur la branche `feat/windows-offline-release`.

## Principes non négociables

- Une fonctionnalité n'est considérée comme terminée que si elle est utilisable dans le canvas, sérialisée dans IndexedDB/JSON, restaurée à l'import et rendue correctement dans les exports concernés.
- Les documents existants restent compatibles : les nouveaux champs sont optionnels ou migrés avec une valeur par défaut.
- Pas de dépendance à un backend pour les fonctions annoncées comme locales/offline.
- Les bibliothèques d'icônes et ressources SVG doivent être utilisées dans les limites de leurs licences et autorisations. L'accord Koboyo a été annoncé par le propriétaire du projet ; avant l'intégration des assets, archiver et vérifier les conditions exactes (redistribution, modification, attribution, usage commercial, distribution de l'application et éventuelles restrictions).
- Les modifications sont regroupées en commits lisibles. Les contrôles finaux (lint, build, tests et essais manuels) sont effectués après les phases, puis corrigés en une passe de stabilisation.

## Phases

### P0 — Performance et stabilité du canvas
- [x] Culling des éléments hors écran avec marge de préchargement, en conservant les éléments sélectionnés/édités et la carte complète nécessaire aux liaisons.
- [x] Préfiltrer le hit-testing par limites géométriques avant le test précis.
- [x] Réduire les candidats de snapping avec l'index spatial uniforme.
- [x] Tester la réutilisation du cache RoughJS et sa limite LRU ; vérifier visuellement l'invalidation pendant déplacement/redimensionnement reste à faire.
- [x] Ajouter des tests de non-régression sur les ancres, les trajets de connecteurs, les limites et l'index spatial.
- [ ] Mesurer les performances en navigateur sur 1 000 à 10 000 éléments réels (le test unitaire 1 000 éléments est ajouté).
- [x] Préserver les waypoints lors du déplacement souris/clavier et du Alt+drag ; préserver les bindings internes lors de la duplication Alt+drag ; ajouter le pas clavier de 100 px avec Ctrl/Cmd+Shift+flèches.
- [x] Utiliser l'index spatial pour réduire les candidats de la sélection rectangulaire (marquee).
- [x] Ajouter un test de réduction des candidats sur 10 000 éléments et un générateur de tableau JSON de benchmark (1 à 50 000 éléments).
- [ ] Éviter la reconstruction des limites et de l'index spatial complet à chaque frame pendant les gestes transitoires : l'audit du flux React a confirmé que les mises à jour live remplacent le tableau d'éléments et invalident les mémos globaux. Une première tentative fondée sur des refs en phase de rendu a été rejetée par les règles React Hooks et retirée ; une solution respectant le cycle React doit être conçue et mesurée.

**Critère de sortie :** les tableaux denses restent manipulables, sans perte d'éléments, de connecteurs liés ou de sélection lors du pan/zoom.

### P1 — Formes et barre d'outils contextuelle
- [x] Étendre le catalogue de formes (parallélogramme, trapèze, hexagone, pentagone, octogone, cœur, croix, document, processus, entrée manuelle, composant, package, cube, acteur, délai, flèches, symboles UML, etc.).
- [x] Enregistrer les nouvelles formes dans le registre et les rendre dans le canvas, la présentation et les exports.
- [x] Ajouter des points d'ancrage polygonaux et des contours échantillonnés pour les formes étoile, cœur, nuage, cylindre, queue et bulle ; les autres contours courbes nécessitent encore une validation géométrique.
- [x] Adapter la barre de propriétés au type : masquer les contrôles sans effet sur images, textes, icônes, connecteurs et embeds ; conserver les commandes dédiées aux connecteurs, tableaux et graphiques. La sélection multiple applique les propriétés au groupe sélectionné.
- [x] Ajouter le menu contextuel sur le canvas et les éléments (édition, duplication, ordre des calques, suppression, création).

**Critère de sortie :** chaque forme est dessinable, sélectionnable, redimensionnable, éditable, exportable et restaurable.

### P2 — Connecteurs avancés
- [x] Styles droit, coudé, courbe et multi-segments.
- [x] Ajouter des waypoints, les poignées de déplacement et le positionnement des libellés le long du trajet.
- [x] Flèches de début/fin, ligne simple, pointillée et libellés.
- [ ] Ancrages fiables sur les formes, recalculés après déplacement, redimensionnement et rotation.
- [x] Création rapide d'un nœud lié avec Tab et points d'ancrage cardinaux visibles au survol avec l'outil connecteur.

**Critère de sortie :** le chemin affiché, le hit-testing, les poignées, l'édition, l'export SVG/PNG et les bindings utilisent la même géométrie.

### P3 — Texte et propriétés précises
- [x] Texte enrichi (gras, italique, souligné, barré, code) via un sous-ensemble Markdown sûr, sans HTML arbitraire ; rendu SVG et présentation.
- [x] Alignement horizontal/vertical, padding, hauteur de ligne et espacement des lettres.
- [x] Opacité, position X/Y, dimensions W/H, rotation et ordre des calques.
- [x] Liens URL éditables et filtrés en HTTP(S) avant ouverture.
- [x] Édition des textes de formes, blocs de texte et libellés de connecteurs ; tables/graphiques édités via TSV.

**Critère de sortie :** les propriétés restent cohérentes après édition, duplication, undo/redo, sauvegarde, import et export.

### P4 — Outils visuels et objets avancés
- [x] Architecture de bibliothèque d'icônes extensible par adaptateurs ; activation du fournisseur Koboyo planifiée en P8 après vérification documentaire de l'accord.
- [x] Tableaux SVG natifs, redimensionnables et éditables via un contenu TSV.
- [x] Graphiques barres, lignes et secteurs avec données TSV modifiables et type sélectionnable.
- [x] Frames téléphone/tablette/navigateur/desktop, swimlanes et frontière.
- [x] Composants wireframe natifs (bouton, input, checkbox, radio, toggle, dropdown, carte, badge, progression, alerte, navbar, tabs, avatar, image placeholder, textarea, modal) et badge d'étape numéroté.
- [x] Intégration web via iframe sandboxée, URL HTTP(S) validée, normalisation YouTube/Maps ; sites qui bloquent l'iframe et accès hors ligne restent dépendants du site.
- [x] Sélection libre au lasso avec intersections de formes et de trajets de connecteurs ; raccourci Q.
- [x] Gomme par glisser-déposer avec suppression groupée en une seule étape undo ; raccourci E et restauration par Échap.
- [x] Import local d'images avec persistance Blob et export autonome (fonction existante, conservée).
- [x] Commentaires locaux éditables, persistants, visibles en présentation et résolubles/rouvrables depuis le menu contextuel (raccourci C).
- [x] Bibliothèque d'images du tableau courant avec recherche par nom, aperçu et réinsertion sans dupliquer le Blob (raccourci Shift+S).

**Critère de sortie :** les objets avancés sont manipulables comme des éléments natifs et ne disparaissent pas lors d'un cycle sauvegarde/export/import.

### P5 — Diagram-as-Code complet
- [x] Syntaxe détaillée documentée dans `docs/DIAGRAM_AS_CODE.md` ; diagnostics avec numéros de ligne, erreurs de blocs non terminés et avertissements sur les champs invalides.
- [x] Flowchart, séquence, ERD, classes/UML, BPMN, mindmap, wireframe, organigramme et machine à états (compilation existante, alias sémantiques ajoutés).
- [x] Graphiques barres/lignes/secteurs alimentés par des lignes label/valeur et compilés en objets éditables.
- [x] Attributs de formes, couleurs, remplissage, typographie et icônes autorisées.
- [x] Mise à jour ciblée d'un groupe de diagramme sans remplacer les autres éléments.
- [x] Sérialisation flowchart existante et aller-retour chart DSL ; sérialisation complète des autres types encore à faire.

**Critère de sortie :** compiler, modifier dans le canvas, resynchroniser le code et recompiler ne détruit pas les éléments hors du groupe.

### P6 — Édition structurée des tableaux/graphiques, présentation, PWA et finition
- [x] Navigation clavier, raccourcis de groupe et de texte, clic droit/drag pan et aide actualisée.
- [x] Bibliothèque « Mes tableaux de travail » : créer, rouvrir, renommer, dupliquer et supprimer des tableaux sauvegardés localement dans IndexedDB ; autosauvegarde du tableau actif et restauration du dernier tableau ouvert au prochain lancement.
- [x] Renforcer la bibliothèque de travail : recherche par nom, tri par modification/nom/nombre d'éléments, aperçu miniature du contenu et confirmation avant suppression. Les erreurs de sauvegarde sont désormais expliquées (quota, accès bloqué, base indisponible) et un avertissement signale une utilisation estimée du stockage navigateur à partir de 80 %. La bibliothèque reste distincte des imports et exports PDF/PNG/SVG/JSON.
- [x] Mode présentation existant, avec rendu des tables, graphiques et embeds ajouté.
- [x] Fiabiliser l'ouverture/fermeture des panneaux contextuels : le panneau de typographie se ferme après une sélection sur le canvas et ne s'ouvre que par clic sur son bouton.
- [x] Remplacer l'édition TSV brute des tableaux par un éditeur structuré en grille : cellules directement éditables, ajout/suppression de lignes et colonnes, navigation clavier, collage multi-cellules et aperçu fidèle au canvas.
- [x] Différencier visuellement les tableaux : style d'en-tête, bordures, alignement, palette d'en-tête et densité sont configurables ; les styles fins par cellule et la largeur individuelle des colonnes restent à compléter.
- [x] Améliorer l'éditeur de graphiques : grille de données, ajout/suppression de séries et catégories, validation explicite et aperçu en direct.
- [x] Donner aux graphiques des présentations distinctes selon le type, avec séries multiples (barres/lignes/aires), axes, légende et couleurs configurables ; les graduations et axes avancés restent à affiner.
- [x] Éviter les pertes silencieuses de données : signaler les valeurs non numériques, les cellules incomplètes et les valeurs incompatibles avec un graphique en secteurs.
- [x] Reproduire le flux de l'outil Koboyo G : un sélecteur flottant en grille 3×3, accessible au raccourci `G`, avec un tableau et huit modèles de graphiques (barres, lignes, aires, dispersion, secteurs, anneau, radar et quadrants).
- [x] Permettre le placement par clic-glisser avec dimensions libres, et conserver le placement centré à dimensions par défaut au simple clic.
- [x] Ajouter les rendus natifs aire, dispersion XY, anneau, radar et quadrants ; partager le même composant SVG entre le canvas et le mode présentation.
- [x] Adapter l'éditeur de données aux graphiques XY (colonnes numériques X/Y), aux radars (minimum trois dimensions) et aux graphiques circulaires (somme strictement positive).
- [x] Préserver les nouveaux types de graphiques lors de l'import JSON et inclure des tests de validation et de restauration.
- [ ] Garantir l'édition et le rendu cohérents des tableaux/graphiques après sauvegarde, duplication, undo/redo, import/export JSON, SVG/PNG et mode présentation.
- [ ] Thèmes, grilles, responsive et accessibilité des contrôles.
- [ ] Vérification manuelle offline après installation, mise à jour du cache Service Worker et restauration après fermeture.
- [x] Le Service Worker exige la mise en cache du shell `/`, prépare les ressources statiques locales rencontrées au chargement et expose l'état de préparation du cache hors ligne.
- [ ] Exports PNG/SVG/JSON et import testés sur les nouveaux types d'objets.
- [ ] Passe finale lint, TypeScript, build, tests automatisés et scénario manuel de bout en bout.

**Critère de sortie :** les panneaux contextuels ne masquent plus le canvas ; tableaux et graphiques disposent d'une édition structurée et d'une identité visuelle propre à leur type ; l'utilisateur peut retrouver et rouvrir un ancien tableau depuis « Mes tableaux de travail » sans passer par un import ou un export ; parcours complet création → édition → autosauvegarde locale → fermeture → restauration → export validé, en ligne et hors ligne pour les fonctions locales.

### P7 — Bibliothèque Lucide étendue et import SVG personnel
- [x] Étendre le catalogue Lucide local à 200 icônes, organisées par catégories et mots-clés de recherche.
- [x] Améliorer la recherche par nom/libellé/catégorie/mots-clés, les filtres par catégorie et la navigation paginée (48 icônes par page).
- [x] Ajouter l'import de fichiers SVG personnels depuis l'ordinateur (limite 512 Ko par fichier).
- [x] Construire un index local dans IndexedDB (identifiant, nom et date d'import) ; les catégories et mots-clés restent à enrichir.
- [ ] Charger les SVG à la demande à la sélection, avec cache local contrôlé (la bibliothèque est actuellement chargée à l'ouverture du sélecteur).
- [x] Valider et assainir les SVG avec une liste d'autorisation stricte d'éléments/attributs ; retirer scripts, gestionnaires d'événements, styles et références externes.
- [x] Préserver les identifiants et le SVG assaini dans les éléments du canvas ; aucun composant React n'est sérialisé.
- [ ] Valider le cycle complet export SVG/PNG/JSON, import JSON et restauration des icônes importées ; la persistance IndexedDB et la duplication sont couvertes par un test.
- [x] Conserver les ressources SVG dans IndexedDB et dans les éléments qui les utilisent, sans téléchargement Internet.
- [x] Placer l'accès à la bibliothèque d'icônes dans la barre latérale gauche, à proximité des outils Image, et réserver la barre inférieure à l'historique et à la navigation.
- [x] Ajouter une recoloration des SVG importés depuis la barre contextuelle après sélection, avec retour aux couleurs originales ; déplacement, redimensionnement, rotation, opacité et libellé restent pilotés par les outils du canvas.\n- [x] Refaire la bibliothèque en panneau latéral avec trois espaces : catalogue, Mes SVG et Importer.\n- [x] Permettre l'import multiple de SVG par sélection de fichiers ou glisser-déposer, avec validation, résultat et erreur par fichier ; stockage local IndexedDB.\n- [x] Ajouter un catalogue d'emojis Unicode embarqué dans l'application, classé par catégories et disponible hors ligne ; les emojis insérés sont des éléments du canvas enregistrés avec le tableau.

**Critère de sortie :** le catalogue Lucide étendu et la bibliothèque SVG personnelle doivent être consultables hors ligne, avec chargement performant, exports/restauration validés et compatibilité avec les anciens tableaux.

### P8 — Intégration Koboyo après validation des droits
- [ ] Vérifier et archiver l'accord Koboyo ainsi que ses limites : usage dans Yekola, redistribution des assets, modification, attribution, usage commercial et distribution publique/privée.
- [ ] Activer l'adaptateur Koboyo sans casser les documents existants ni le fournisseur Lucide.
- [ ] Intégrer l'index local des icônes, catégories, recherche, filtres et favoris ; prévoir une navigation performante du catalogue.
- [ ] Choisir une stratégie de packaging adaptée au volume du catalogue : index léger, modules/SVG locaux chargés à la demande, découpage et cache PWA ; aucune dépendance CDN au rendu.
- [ ] Gérer les SVG comme des ressources vectorielles sûres : validation/sanitisation, dimensions/viewBox, couleurs, styles, aperçu et erreurs de parsing.
- [ ] Permettre l'insertion, le déplacement, le redimensionnement, la rotation et la recoloration lorsque le SVG le permet.
- [ ] Garantir le cycle complet : sauvegarde IndexedDB, duplication, import/export JSON, rendu SVG/PNG, présentation et restauration hors ligne.
- [ ] Ajouter des tests sur la compatibilité des anciens éléments Lucide, les identifiants Koboyo, les SVG invalides et les exports.

**Critère de sortie :** les icônes Koboyo et SVG importés restent nets, éditables et disponibles hors ligne, sans régression sur les tableaux existants ni dépassement des droits accordés.

## État des livraisons

- Base : branche `feat/windows-offline-release`.
- Contrôle qualité : CI étendue aux branches `feat/**`, avec vérification TypeScript, lint, syntaxe du Service Worker, tests canvas/Diagram-as-Code/RoughJS/stockage et build de production. Le test Diagram-as-Code des graphiques a été réaligné sur le modèle natif `chart` ; un test de duplication/restauration des tableaux et graphiques structurés a été ajouté. La CI a validé le commit `2fd2076`; les changements de performance P0 attendent leur propre exécution CI.
- Icônes : architecture multi-fournisseur préparée ; accord Koboyo annoncé par le propriétaire du projet, intégration complète planifiée en P7 après vérification de son périmètre.
- P0 : culling viewport + marge, index spatial uniforme pour culling/hit-testing/snapping, tests LRU RoughJS et requêtes spatiales 1k/10k ; sélection rectangulaire indexée ; index des connecteurs par éléments liés ; générateur de documents et protocole de benchmark navigateur ajoutés. L'audit a identifié une reconstruction O(N) des limites/index pendant les mises à jour live de gestes, optimisation encore ouverte. Le benchmark réel dans le navigateur sur 1k–10k et la vérification visuelle des gestes restent à exécuter.
- P1 : catalogue de formes étendu, registre, menu contextuel et barre de propriétés filtrée selon le type livrés ; ancres échantillonnées ajoutées pour plusieurs contours courbes, d'autres formes organiques restent à valider.
- P2 : connecteurs courbes et multi-points, insertion/déplacement de waypoints, midpoint de libellé, flèches début/fin et prévisualisation des ancres cardinales au survol ; validation complète des contours après resize/rotation encore à faire.
- P3 : Markdown inline sûr, styles de texte, alignements, marges, espacement, opacité, géométrie et URL HTTP(S) ; champs conservés à l'import JSON.
- P4 : tableaux, graphiques, frames appareils/navigateur, swimlanes, composants wireframe, sélection au lasso, gomme, commentaires locaux, bibliothèque d'images réutilisables et aperçu web sandboxé ajoutés ; le contenu iframe n'est pas garanti hors ligne.
- P5 : référence DSL détaillée, diagnostics ligne par ligne, validation des blocs, alias BPMN/state-machine/wireframe, compilation chart vers objet éditable et sérialisation chart/flowchart ; synchronisation ciblée des groupes conservée. Aller-retour multi-types reste incomplet.
- P6 : éditeur structuré en grille, collage TSV multi-cellules, validation des données, styles de tableaux et graphiques multi-séries livrés. Le sélecteur G reprend les neuf modèles de Koboyo ; huit types de graphiques sont rendus dans le canvas et la présentation, avec données XY pour dispersion/quadrants et import JSON compatible. La bibliothèque de travail propose recherche, tri, miniatures et confirmation de suppression. Les erreurs de sauvegarde sont maintenant qualifiées et l'utilisation du quota navigateur est surveillée à titre indicatif. Restent les finitions visuelles des tableaux/graphiques, les essais réels de déconnexion/restauration et les validations manuelles finales.


---

## Décisions de plateforme — version Windows

Les décisions suivantes sont validées pour la livraison desktop de Yekola :

- **Système cible :** Windows 10 et versions ultérieures.
- **Architecture :** processeurs 64 bits x64.
- **Format de livraison :** application Windows installable, avec installateur produisant un exécutable de lancement `Yekola.exe`.
- **Stockage :** données conservées localement sur l'ordinateur ; aucun serveur distant ni compte obligatoire pour les fonctions locales.
- **Sauvegardes :** export vers un emplacement externe choisi par l'utilisateur et restauration depuis une sauvegarde.
- **Hors ligne :** après installation, les tableaux et ressources locales doivent rester accessibles sans connexion Internet.
- **Compatibilité :** préserver les tableaux existants et prévoir une migration vérifiable depuis la version navigateur/IndexedDB vers le stockage de l'application Windows.

## Plan d'exécution de la livraison Windows

Ce plan de livraison complète les phases fonctionnelles P0–P7 détaillées plus haut. Les numéros ci-dessous désignent les étapes de finalisation de la version Windows.

| Phase | Travail | Priorité |
| --- | --- | --- |
| P0–P6 | Terminer les validations et corriger les anomalies restantes | Haute |
| P7 | Bibliothèque Lucide étendue et import SVG personnel | Haute |
| P8 | Intégration Koboyo après validation écrite des droits applicables | Conditionnelle |
| P9 | Migration vers Tauri 2 et application Windows | Critique |
| P10 | Sauvegarde externe et restauration | Critique |
| P11 | Mode hors ligne, installation et migration des anciens tableaux | Critique |
| P12 | Tests finaux et génération de l'installateur `.exe` | Finale |

### Règles de validation de la livraison

- Ne cocher une phase comme terminée qu'après implémentation, tests pertinents et vérification du résultat.
- Ne pas intégrer ni redistribuer les SVG Koboyo avant d'avoir vérifié une autorisation écrite couvrant précisément le cas d'usage et le mode de distribution retenus.
- Ne pas supprimer ni remplacer les données IndexedDB d'origine avant validation d'une migration et d'une sauvegarde restaurable.
- Tester l'installation et le lancement sur Windows 10 x64 et Windows 11 x64.
- Tester un démarrage à froid sans Internet, l'ouverture d'anciens tableaux, l'édition, l'autosauvegarde, l'export externe et la restauration.
- Conserver une branche de travail dédiée et des commits ciblés ; ne fusionner dans `main` qu'après validation.

**Statut initial de ce plan :** décisions Windows enregistrées ; phases P0–P12 à exécuter et valider. Aucune phase de cette nouvelle feuille de livraison n'est déclarée terminée par anticipation.
