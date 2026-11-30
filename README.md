# Yekola | Infinite Canvas

Application web de tableau blanc infini (**Infinite Canvas**) au rendu dessiné à la main (*hand-drawn*), conçue selon une architecture **Offline-First** et installable en tant que **Progressive Web App (PWA)**.

## Fonctionnalités principales

- **Canvas infini vectoriel (SVG + RoughJS)** : zoom fluide centré sur le curseur (`15%` – `400%`), déplacement (outil Main, clic molette, `Espace + Glisser`), grille de points adaptative, modes **Clair** et **Sombre**.
- **Formes & dessin libre** : rectangle, ellipse, losange, triangle, cylindre, file d'attente, note adhésive, nuage, étoile, bulle de dialogue, texte, stylo, surligneur, pointeur laser, icônes Lucide et import d'images.
- **Connecteurs intelligents** : connecteurs droits ou orthogonaux (*elbow*) avec ancrage dynamique sur les bords des formes et mise à jour lors du déplacement ou redimensionnement.
- **Diagram-as-Code** : éditeur latéral bidirectionnel (`Alt+D`) permettant de générer et mettre à jour des schémas à partir d'une syntaxe textuelle simple.
- **Multi-tableaux Offline-First** : persistance locale dans **IndexedDB** via **Dexie.js** (tableaux + blobs d'images), préférences UI dans `localStorage`, duplication transactionnelle et nettoyage des ressources orphelines.
- **Exports autonomes** : export **SVG** (polices `@fontsource` et images embarquées en Base64), **PNG** haute densité (`2x`) et **JSON** (export et import validé).
- **Mode Présentation & PWA** : mode plein écran sans barres d'outils, Service Worker natif (`public/sw.js`), cache complet des polices locales et installation bureau/mobile.

## Stack technique

- **Framework** : Next.js 16.4.6 (App Router) + React 19.2.1 + TypeScript 5.9.3 (`strict: true`)
- **Rendu & Style** : RoughJS 4.6.6, Tailwind CSS 4, Lucide React
- **Stockage & Polices** : Dexie.js 4.4.7 (IndexedDB), `@fontsource/*` (Balsamiq Sans, Shantell Sans, Kalam, Caveat, Nanum Pen Script, Inter, JetBrains Mono)

## Scripts disponibles

```bash
# Développement local (port 3000)
npm run dev

# Vérification TypeScript & ESLint
npx tsc --noEmit
npm run lint

# Tests unitaires et d'intégration
npx --yes tsx --test lib/canvas.test.ts diagram/diagram.test.ts lib/roughRenderer.test.ts services/storageService.test.ts

# Build de production
npm run build
npm run start
```

## Architecture des dossiers

- `app/` : entrée App Router (`layout.tsx`, `manifest.ts`, `page.tsx`, `globals.css`)
- `components/` : orchestrateur `WhiteboardApp.tsx`, moteur `CanvasBoard.tsx`, couches SVG sous `components/canvas/`, modales et barres d'outils flottantes
- `lib/` : géométrie (`geometry.ts`), rendu RoughJS avec cache LRU (`roughRenderer.ts`), registre d'éléments (`elementRegistry.ts`), exports (`exportUtils.ts`), registre d'icônes (`iconRegistry.tsx`)
- `diagram/` : parseur et sérialiseur Diagram-as-Code
- `database/` & `services/` : schéma IndexedDB Dexie (`db.ts`) et gestion du stockage/validation (`storageService.ts`)
- `hooks/` & `public/` : hooks PWA/réseau et Service Worker (`sw.js`) + icônes
