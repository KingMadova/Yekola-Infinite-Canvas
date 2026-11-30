import React from 'react';
import type { IconProviderId } from '@/types/canvas';
import {
  Activity,
  AlertTriangle,
  Archive,
  Bell,
  BookOpen,
  Box,
  Briefcase,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  Cloud,
  Code2,
  Cpu,
  CreditCard,
  Database,
  FileText,
  Filter,
  Folder,
  Globe,
  HardDrive,
  Heart,
  Home,
  Inbox,
  Key,
  Layers,
  LayoutGrid,
  Lightbulb,
  Link2,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Monitor,
  Network,
  Package,
  Rocket,
  Search,
  Send,
  Server,
  Settings,
  Shield,
  Smartphone,
  Sparkles,
  Star,
  Terminal,
  Truck,
  User,
  Users,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react';

export interface IconEntry {
  name: string;
  label: string;
  category: string;
  Component: LucideIcon;
}

export const ICON_CATALOG: IconEntry[] = [
  { name: 'Server', label: 'Serveur', category: 'Infra', Component: Server },
  { name: 'Database', label: 'Base SQL', category: 'Infra', Component: Database },
  { name: 'Cloud', label: 'Cloud', category: 'Infra', Component: Cloud },
  { name: 'Cpu', label: 'Processeur', category: 'Infra', Component: Cpu },
  { name: 'HardDrive', label: 'Stockage', category: 'Infra', Component: HardDrive },
  { name: 'Network', label: 'Réseau', category: 'Infra', Component: Network },
  { name: 'Wifi', label: 'Wi-Fi', category: 'Infra', Component: Wifi },
  { name: 'Globe', label: 'Web / CDN', category: 'Infra', Component: Globe },
  { name: 'Shield', label: 'Sécurité', category: 'Infra', Component: Shield },
  { name: 'Lock', label: 'Auth / Lock', category: 'Infra', Component: Lock },
  { name: 'Key', label: 'Clé API', category: 'Infra', Component: Key },
  { name: 'Code2', label: 'Code', category: 'Dev', Component: Code2 },
  { name: 'Terminal', label: 'CLI', category: 'Dev', Component: Terminal },
  { name: 'Box', label: 'Conteneur', category: 'Dev', Component: Box },
  { name: 'Package', label: 'Paquet', category: 'Dev', Component: Package },
  { name: 'Layers', label: 'Couches', category: 'Dev', Component: Layers },
  { name: 'LayoutGrid', label: 'Interface', category: 'Dev', Component: LayoutGrid },
  { name: 'Zap', label: 'Événement', category: 'Dev', Component: Zap },
  { name: 'Activity', label: 'Métriques', category: 'Dev', Component: Activity },
  { name: 'User', label: 'Utilisateur', category: 'Produit', Component: User },
  { name: 'Users', label: 'Équipe', category: 'Produit', Component: Users },
  { name: 'Smartphone', label: 'Mobile', category: 'Produit', Component: Smartphone },
  { name: 'Monitor', label: 'Desktop', category: 'Produit', Component: Monitor },
  { name: 'CreditCard', label: 'Paiement', category: 'Produit', Component: CreditCard },
  { name: 'Bell', label: 'Alerte', category: 'Produit', Component: Bell },
  { name: 'Mail', label: 'E-mail', category: 'Produit', Component: Mail },
  { name: 'MessageSquare', label: 'Chat', category: 'Produit', Component: MessageSquare },
  { name: 'Search', label: 'Recherche', category: 'Produit', Component: Search },
  { name: 'Filter', label: 'Filtre', category: 'Produit', Component: Filter },
  { name: 'FileText', label: 'Document', category: 'Produit', Component: FileText },
  { name: 'Folder', label: 'Dossier', category: 'Produit', Component: Folder },
  { name: 'Inbox', label: 'Boîte', category: 'Produit', Component: Inbox },
  { name: 'Send', label: 'Envoi', category: 'Produit', Component: Send },
  { name: 'Calendar', label: 'Calendrier', category: 'Produit', Component: Calendar },
  { name: 'Clock', label: 'Timer', category: 'Produit', Component: Clock },
  { name: 'CheckCircle2', label: 'Validé', category: 'Statut', Component: CheckCircle2 },
  { name: 'AlertTriangle', label: 'Attention', category: 'Statut', Component: AlertTriangle },
  { name: 'Lightbulb', label: 'Idée', category: 'Statut', Component: Lightbulb },
  { name: 'Rocket', label: 'Lancement', category: 'Statut', Component: Rocket },
  { name: 'Star', label: 'Favori', category: 'Statut', Component: Star },
  { name: 'Heart', label: 'Santé', category: 'Statut', Component: Heart },
  { name: 'Sparkles', label: 'Magie', category: 'Statut', Component: Sparkles },
  { name: 'Settings', label: 'Réglages', category: 'Statut', Component: Settings },
  { name: 'Link2', label: 'Lien', category: 'Statut', Component: Link2 },
  { name: 'MapPin', label: 'Lieu', category: 'Divers', Component: MapPin },
  { name: 'Truck', label: 'Livraison', category: 'Divers', Component: Truck },
  { name: 'Briefcase', label: 'Business', category: 'Divers', Component: Briefcase },
  { name: 'BookOpen', label: 'Docs', category: 'Divers', Component: BookOpen },
  { name: 'Camera', label: 'Média', category: 'Divers', Component: Camera },
  { name: 'Archive', label: 'Archive', category: 'Divers', Component: Archive },
  { name: 'Home', label: 'Accueil', category: 'Divers', Component: Home },
];


/**
 * Provider metadata is deliberately separate from icon assets. A provider can be
 * enabled by registering a local adapter without changing canvas rendering or
 * persistence. Koboyo remains unregistered until written permission covers this
 * whiteboard/diagram use case.
 */
export interface IconProviderInfo {
  id: IconProviderId;
  label: string;
  description: string;
  enabled: boolean;
}

export interface IconProviderAdapter {
  id: IconProviderId;
  search: (query: string, category: string) => IconEntry[];
  resolve: (name: string) => IconEntry | undefined;
  getCategories: () => string[];
}

export const ICON_PROVIDER_INFO: IconProviderInfo[] = [
  {
    id: 'lucide',
    label: 'Lucide',
    description: 'Icônes locales incluses dans Yekola',
    enabled: true,
  },
  {
    id: 'koboyo',
    label: 'Koboyo',
    description: 'Disponible après autorisation écrite pour Yekola',
    enabled: false,
  },
];

const lucideProvider: IconProviderAdapter = {
  id: 'lucide',
  search: (query, category) => {
    const normalized = query.trim().toLocaleLowerCase();
    return ICON_CATALOG.filter((item) => {
      const categoryMatches = category === 'Tous' || item.category === category;
      const queryMatches =
        !normalized ||
        item.label.toLocaleLowerCase().includes(normalized) ||
        item.name.toLocaleLowerCase().includes(normalized) ||
        item.category.toLocaleLowerCase().includes(normalized);
      return categoryMatches && queryMatches;
    });
  },
  resolve: (name) => ICON_CATALOG.find((item) => item.name === name),
  getCategories: () => ['Tous', ...new Set(ICON_CATALOG.map((item) => item.category))],
};

export const ICON_PROVIDER_ADAPTERS: Partial<Record<IconProviderId, IconProviderAdapter>> = {
  lucide: lucideProvider,
};

export function getIconProviderAdapter(
  provider: IconProviderId = 'lucide'
): IconProviderAdapter | undefined {
  return ICON_PROVIDER_ADAPTERS[provider];
}

export const ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  ICON_CATALOG.map((entry) => [entry.name, entry.Component])
);

export function CanvasIconSvg({
  name,
  provider = 'lucide',
  size,
  color,
  strokeWidth = 2,
}: {
  name?: string;
  provider?: IconProviderId;
  size: number;
  color: string;
  strokeWidth?: number;
}) {
  const Icon = (name && getIconProviderAdapter(provider)?.resolve(name)?.Component) || Box;
  return <Icon width={size} height={size} color={color} strokeWidth={strokeWidth} />;
}
