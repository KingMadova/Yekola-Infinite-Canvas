import { cpSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const projectRoot = process.cwd();
const staticSource = resolve(projectRoot, '.next/static');
const standaloneNext = resolve(projectRoot, '.next/standalone/.next');
const publicSource = resolve(projectRoot, 'public');
const standalonePublic = resolve(projectRoot, '.next/standalone/public');

if (!existsSync(staticSource)) {
  throw new Error('Missing .next/static. Run the production build before preparing standalone output.');
}

if (!existsSync(resolve(projectRoot, '.next/standalone/server.js'))) {
  throw new Error('Missing .next/standalone/server.js. Ensure next.config.ts uses output: standalone.');
}

mkdirSync(standaloneNext, { recursive: true });
cpSync(staticSource, resolve(standaloneNext, 'static'), { recursive: true, force: true });

if (existsSync(publicSource)) {
  cpSync(publicSource, standalonePublic, { recursive: true, force: true });
}

console.log('Standalone output prepared: .next/static and public assets copied.');
