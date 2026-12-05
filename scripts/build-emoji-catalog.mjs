// Génère lib/emojiCatalog.ts depuis emojibase-data (MIT), locale FR.
// Source : https://github.com/milesj/emojibase (Unicode / CLDR).
// Usage : npm i -D emojibase-data && node scripts/build-emoji-catalog.mjs
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const data = require('emojibase-data/fr/data.json');

// Groupes emojibase -> catégories FR (le groupe 2 = composants, exclu).
const CATEGORIES = {
  0: 'Smileys', 1: 'Personnes', 3: 'Animaux & nature', 4: 'Nourriture',
  5: 'Voyages', 6: 'Activités', 7: 'Objets', 8: 'Symboles', 9: 'Drapeaux',
};

const seen = new Set();
const entries = [];
for (const e of data) {
  if (typeof e.group !== 'number' || !(e.group in CATEGORIES)) continue;
  if (!e.emoji || seen.has(e.emoji)) continue;
  seen.add(e.emoji);
  const label = String(e.label || '').trim();
  const tags = Array.isArray(e.tags) ? e.tags : [];
  const keywords = [...new Set([label, ...tags].map((s) => String(s).toLocaleLowerCase('fr').trim()).filter(Boolean))];
  entries.push({ emoji: e.emoji, label, category: CATEGORIES[e.group], keywords });
}

const categories = ['Tous', ...Object.values(CATEGORIES)];
const header = [
  '// Fichier généré par scripts/build-emoji-catalog.mjs — NE PAS éditer à la main.',
  '// Source : emojibase-data (MIT), locale fr — Unicode 17 / CLDR.',
  `// ${entries.length} emojis, ${categories.length - 1} catégories.`,
  '',
].join('\n');
const rows = entries.map((e) => `  ${JSON.stringify(e)},`).join('\n');
const out = `${header}
export type EmojiCatalogEntry = {
  emoji: string;
  label: string;
  category: string;
  keywords: string[];
};

export const EMOJI_CATALOG: EmojiCatalogEntry[] = [
${rows}
];

export const EMOJI_CATEGORIES = ${JSON.stringify(categories)};
`;
writeFileSync(new URL('../lib/emojiCatalog.ts', import.meta.url), out, 'utf8');
console.log(`✅ lib/emojiCatalog.ts régénéré : ${entries.length} emojis, ${categories.length - 1} catégories.`);
