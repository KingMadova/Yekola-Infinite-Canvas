import React from 'react';
import * as Lucide from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface IconEntry {
  name: string;
  label: string;
  category: string;
  Component: LucideIcon;
}

function humanizeIconName(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .trim();
}

function categorizeIcon(name: string): string {
  const value = name.toLowerCase();
  if (/server|database|cloud|cpu|harddrive|network|wifi|globe|shield|lock|key|router|ethernet|terminal|container|docker|cloud|activity|gauge|workflow/.test(value)) return 'Infra';
  if (/code|bracket|bug|git|github|command|terminal|filecode|binary|variable|function|webhook|api|package|blocks|layers|component|braces|laptop|monitor|keyboard|mouse|bot|brain/.test(value)) return 'Dev';
  if (/user|users|contact|smartphone|tablet|monitor|creditcard|bell|mail|message|chat|search|filter|file|folder|inbox|send|calendar|clock|settings|shopping|cart|wallet|map|pin|navigation|home|building/.test(value)) return 'Produit';
  if (/check|alert|warning|info|circlehelp|circlecheck|circlex|badge|star|heart|lightbulb|rocket|sparkle|thumb|flag|shieldcheck|ban|loader/.test(value)) return 'Statut';
  return 'Divers';
}

const iconExports = Lucide as unknown as Record<string, LucideIcon>;

// Build the catalog from the complete installed Lucide package instead of
// maintaining a small hand-picked list. Lucide components are forwardRef objects.
export const ICON_CATALOG: IconEntry[] = Object.entries(iconExports)
  .filter(([name, component]) =>
    /^[A-Z]/.test(name) &&
    name !== 'Icon' &&
    component !== null &&
    (typeof component === 'function' || typeof component === 'object')
  )
  .map(([name, Component]) => ({
    name,
    label: humanizeIconName(name),
    category: categorizeIcon(name),
    Component,
  }))
  .sort((a, b) => a.label.localeCompare(b.label, 'fr'));

export const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  ICON_CATALOG.map((entry) => [entry.name, entry.Component])
);

export function CanvasIconSvg({
  name,
  size,
  color,
  strokeWidth = 2,
}: {
  name?: string;
  size: number;
  color: string;
  strokeWidth?: number;
}) {
  const Icon = (name && ICON_MAP[name]) || Lucide.Box;
  return <Icon width={size} height={size} color={color} strokeWidth={strokeWidth} />;
}
