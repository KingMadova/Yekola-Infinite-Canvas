import { db } from '@/database/db';
import { sanitizeSvgMarkup } from '@/lib/svgIcons';

export interface CustomIconRecord {
  id: string;
  label: string;
  svg: string;
  createdAt: number;
}

function makeCustomIconId(): string {
  return `custom_icon_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function listCustomIcons(): Promise<CustomIconRecord[]> {
  return db.customIcons.orderBy('label').toArray();
}

export async function importCustomIcon(
  label: string,
  source: string
): Promise<CustomIconRecord | null> {
  const svg = sanitizeSvgMarkup(source);
  if (!svg) return null;

  const icon: CustomIconRecord = {
    id: makeCustomIconId(),
    label: label.trim().slice(0, 80) || 'Icône importée',
    svg,
    createdAt: Date.now(),
  };
  await db.customIcons.put(icon);
  return icon;
}

export async function deleteCustomIcon(id: string): Promise<void> {
  await db.customIcons.delete(id);
}
