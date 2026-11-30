# Yekola — Référence Diagram-as-Code

Cette référence décrit la syntaxe actuellement reconnue par le parseur et le comportement du compilateur. Les mots-clés sont insensibles à la casse pour les en-têtes et les formes.

## 1. En-têtes de diagramme

Place un en-tête sur la première ligne non vide :

```text
flowchart
sequence
erd
class
bpmn
mindmap
wireframe
orgchart
statemachine
chart bar
chart line
chart pie
```

Sans en-tête reconnu, le parseur utilise `flowchart`.

## 2. Déclarer des nœuds

Syntaxe principale :

```text
client = Application Web [rectangle, blue]
api = Passerelle API [diamond, purple, bold]
db = Base PostgreSQL [cylinder, green]
```

Les identifiants acceptent les lettres, chiffres, tirets et soulignements. Le libellé peut être entouré de guillemets s'il contient des caractères ambigus.

Syntaxe historique également acceptée :

```text
rect client "Application Web" [blue]
db database "Base PostgreSQL" [green]
```

## 3. Formes, couleurs et styles

Les alias de formes comprennent notamment :

- `rect`, `rectangle`, `box`
- `circle`, `ellipse`, `oval`, `start`, `end`
- `diamond`, `decision`, `gateway`
- `db`, `database`, `cylinder`, `queue`
- `note`, `sticky`, `cloud`, `star`, `bubble`
- `parallelogram`, `trapezoid`, `hexagon`, `pentagon`, `octagon`
- `heart`, `cross`, `plus`, `bolt`, `document`
- `phone`, `tablet`, `browser`, `desktop`
- `swimlane`, `verticalSwimlane`, `boundary`
- Composants wireframe : `button`, `input`, `checkbox`, `radio`, `toggle`, `dropdown`, `cardui`, `badgeui`, `progress`, `alert`, `navbar`, `tabs`, `avatar`, `imageplaceholder`, `textarea`, `modal`.

Les couleurs acceptent les noms de la palette Yekola (par exemple `blue`, `purple`, `green`, `orange`, `teal`) ou une valeur hexadécimale.

Styles de remplissage : `pastel`, `solid`, `outline`, `hachure`. Le mot-clé `bold` augmente l'épaisseur du trait.

Attributs de texte :

```text
titre = Résumé [rectangle, blue, textSize:large, typeface:sans]
code = Fonction [rectangle, teal, textSize:medium, typeface:mono]
```

- `textSize`: `small`, `medium`, `large`, `xl`
- `typeface`: `mono`, `sans`, `hand`, `caveat`
- `icon`: nom d'icône reconnu par le fournisseur Lucide actuel, par exemple `icon:user`, `icon:database`, `icon:cloud`, `icon:aws/lambda`.

## 4. Relations

```text
client -> api: HTTPS
api --> queue: Asynchrone
api - db: Dépendance simple
service <-> worker: Bidirectionnel
```

- `->`: flèche pleine
- `-->`: flèche en tirets
- `-`: ligne sans pointe
- `<->`: flèches aux deux extrémités

Les nœuds référencés par une relation sont créés automatiquement s'ils n'ont pas été déclarés auparavant.

## 5. Blocs ERD et classes

```text
erd

User = Utilisateur [rectangle, blue] {
  id: uuid PK
  email: string
  role: enum
}

Board = Tableau [rectangle, green] {
  id: uuid PK
  owner_id: uuid FK
  title: string
}

User -> Board: 1..N
```

Les champs sont écrits sous la forme `nom: type`. Les signatures de méthodes avec parenthèses sont également acceptées dans les blocs de classes.

## 6. Graphiques

```text
chart bar

Janvier: 42 [blue]
Février: 68 [teal]
Mars: 94 [green]
Avril: 81 [purple]
```

Les valeurs sont numériques. Les variantes `chart line` et `chart pie` sélectionnent respectivement un graphique en ligne ou en secteurs.

## 7. Comportement des dispositions

- `sequence` construit des participants, des lignes de vie et des messages.
- `mindmap` utilise une disposition radiale.
- `orgchart` utilise une disposition hiérarchique.
- `chart bar|line|pie` construit un objet graphique éditable.
- `flowchart`, `erd`, `class`, `bpmn`, `wireframe` et `statemachine` utilisent actuellement une disposition de graphe en couches ; `wireframe` ajoute un cadre.

Les en-têtes BPMN et machine à états reconnaissent les alias de formes correspondants, mais ne constituent pas encore des moteurs de validation BPMN/UML complets.

## 8. Diagnostics

Le panneau affiche les avertissements et erreurs avec leur numéro de ligne :

- accolade fermante sans bloc ouvert : erreur ;
- bloc non terminé en fin de document : erreur ;
- champ de bloc invalide : avertissement ;
- ligne dont la syntaxe n'est pas reconnue : avertissement.

La génération est bloquée lorsqu'une erreur est présente. Les avertissements n'empêchent pas la compilation.

## 9. Limites actuelles de la synchronisation

La génération prend en charge les types de diagrammes listés plus haut. La sérialisation du canevas vers le code reste volontairement approximative : un graphique seul est sérialisé comme graphique ; les autres sélections sont exportées sous forme de flowchart. Les positions exactes, certains styles avancés, les waypoints, les groupes et toutes les propriétés typographiques ne sont donc pas encore garantis dans un aller-retour sans perte.
