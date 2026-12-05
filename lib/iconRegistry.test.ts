import test from 'node:test';
import assert from 'node:assert/strict';
import { getIconProviderAdapter, ICON_CATALOG, ICON_MAP, loadIconProvider } from './iconRegistry';

test('Lucide catalog contains the complete installed icon set without duplicate names', () => {
  const names = ICON_CATALOG.map((icon) => icon.name);

  assert.ok(ICON_CATALOG.length > 1_000, `Expected a full Lucide catalog, received ${ICON_CATALOG.length}`);
  assert.equal(new Set(names).size, names.length, 'Icon names must be unique');
  assert.equal(Object.keys(ICON_MAP).length, ICON_CATALOG.length);
});

test('curated French labels and keywords remain available in the expanded catalog', () => {
  const server = ICON_CATALOG.find((icon) => icon.name === 'Server');
  const adapter = getIconProviderAdapter('lucide');

  assert.equal(server?.label, 'Serveur');
  assert.equal(server?.category, 'Infrastructure');
  assert.ok(adapter?.search('SQL', 'Infrastructure').some((icon) => icon.name === 'Database'));
});

test('Lucide adapter resolves generated icons and exposes all catalog categories', () => {
  const adapter = getIconProviderAdapter('lucide');
  const generated = ICON_CATALOG.find((icon) => icon.name === 'Accessibility');

  assert.ok(adapter);
  assert.ok(generated, 'Expected an icon beyond the curated seed list');
  assert.equal(adapter.resolve(generated.name)?.name, generated.name);
  assert.ok(adapter.getCategories().includes(generated.category));
  assert.equal(getIconProviderAdapter('koboyo'), undefined);
});


test('Tabler provider loads on demand and exposes its icon catalog', async () => {
  const adapter = await loadIconProvider('tabler');

  assert.ok(adapter);
  assert.ok(adapter.getCategories().length > 1);
  assert.ok(adapter.search('activity', 'Tous').some((icon) => icon.name === 'IconActivity'));
  assert.ok(adapter.search('', 'Tous').length > 1_000);
});

test('Phosphor provider loads on demand and exposes its icon catalog', async () => {
  const adapter = await loadIconProvider('phosphor');

  assert.ok(adapter);
  assert.ok(adapter.getCategories().length > 1);
  assert.ok(adapter.search('house', 'Tous').some((icon) => icon.name === 'HouseIcon'));
  assert.ok(adapter.search('', 'Tous').length > 1_000);
});
