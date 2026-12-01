# Icon provider integration

Yekola uses a provider-based icon architecture. Canvas elements store a stable provider ID and icon name; they do not store React component references.

## Current providers

| Provider | Status | Notes |
| --- | --- | --- |
| `lucide` | Enabled | Existing bundled Lucide catalog; works offline with the app bundle |
| `koboyo` | Planned for P7 | Provider slot only. The project owner reports that permission has been obtained; exact terms must be archived and checked before assets are bundled |

## Provider contract

The contract currently lives in `lib/iconRegistry.tsx`:

- `IconProviderId`: stable provider identifier stored on canvas elements
- `IconProviderAdapter.search(query, category)`: returns searchable icon metadata
- `IconProviderAdapter.resolve(name)`: resolves an icon by its stable name
- `IconProviderAdapter.getCategories()`: exposes the provider's categories
- `ICON_PROVIDER_INFO`: user-facing provider metadata and enabled state
- `ICON_PROVIDER_ADAPTERS`: adapters actually available to the app

To add a permitted provider:

1. Add its stable ID to `IconProviderId`.
2. Implement an adapter that resolves icons from local, bundled assets.
3. Add provider metadata and enable it only after its usage rights are confirmed.
4. Keep icon names stable across releases, or provide an explicit migration map.
5. Test rendering, duplication, save/reload, JSON import/export, SVG/PNG export and cold offline startup.

## Persistence and backwards compatibility

- `CanvasElement.iconProvider` is optional.
- Missing provider IDs are interpreted as `lucide`, preserving existing boards and exported documents.
- JSON import accepts only known provider IDs.
- The provider ID and icon name are serialized with the element; no component code is serialized.
- An unavailable provider currently renders the generic fallback icon rather than triggering a network request.

## Offline requirements

A production provider must resolve every icon from local app assets. Do not load icon SVGs from a remote CDN at render time. If a provider ships a large catalog, use a locally bundled index and lazy-load local SVG modules or sprite chunks. Confirm that the service worker caches every required chunk for a first launch without a network connection.

## Koboyo activation gate

The project owner reports that an agreement has been obtained. Before copying or bundling assets, archive the agreement and verify that it explicitly covers the intended Yekola use and distribution model, including redistribution of SVG files, modification, attribution, commercial use, and public/private application distribution. Do not assume that permission for one deployment mode automatically covers another.

P7 will implement the adapter using the same provider contract only within the verified scope. The picker remains disabled until that check is complete.
