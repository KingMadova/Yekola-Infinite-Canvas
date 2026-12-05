import React from 'react';
import type { IconProviderId } from '@/types/canvas';
import {
  Activity, Airplay, AlarmClock, AlertCircle, AlertTriangle, Anchor, Aperture, Archive,
  ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft,
  ArrowUpRight, AtSign, Award, Banknote, BarChart, Battery, Bell, Bike, Bluetooth, Book,
  BookOpen, Bookmark, Bot, Box, Briefcase, Bug, Building, Bus, Calculator, Calendar,
  Camera, Check, CheckCircle, CheckCircle2, CheckSquare, ChevronDown, ChevronLeft,
  ChevronRight, ChevronUp, Circle, Clipboard, ClipboardCheck, Clock, Cloud, CloudDownload,
  CloudUpload, Code, Code2, Coffee, Cog, Compass, Copy, Cpu, CreditCard, Database,
  Download, Edit, ExternalLink, Eye, EyeOff, File, FileCode, FileImage, FileJson,
  FileText, Film, Filter, Fingerprint, Flag, Flame, FlaskConical, Folder, FolderOpen,
  Gamepad2, Gauge, Gift, Github, GitBranch, Globe, GraduationCap, Hammer, HardDrive,
  Hash, Headphones, Heart, HelpCircle, History, Home, Image, Inbox, Info, Key, Layers,
  LayoutDashboard, LayoutGrid, Lightbulb, Link, Link2, List, Loader, Lock, LogIn,
  LogOut, Mail, Map, MapPin, Menu, MessageCircle, MessageSquare, Mic, Microscope,
  Monitor, Moon, Mouse, Move, Music, Network, Newspaper, Package, Palette, Paperclip,
  Pause, Pen, Pencil, Phone, PieChart, Pin, Play, Plug, Plus, Power, Printer,
  Puzzle, QrCode, Radio, RefreshCw, Repeat, Rocket, Rss, Save, Scale, Scan,
  Search, Send, Server, Settings, Share, Shield, ShieldCheck, ShoppingBag,
  ShoppingCart, Shuffle, Signal, SlidersHorizontal, Smartphone, Smile, Sparkles,
  Speaker, Star, Sun, Tablet, Tag, Target, Terminal, ThumbsUp, Ticket, Timer,
  ToggleLeft, ToggleRight, Trash, Trash2, TrendingDown, TrendingUp, Truck,
  Tv, Umbrella, Unlock, Upload, User, UserCheck, UserCog, UserPlus, Users,
  Video, Voicemail, Volume2, Wallet, WandSparkles, Wifi, Wrench, X, XCircle,
  Zap, ZoomIn, ZoomOut, type LucideIcon,
} from 'lucide-react';
import * as LucideAll from 'lucide-react';

export interface IconEntry {
  name: string;
  label: string;
  category: string;
  keywords?: string[];
  Component: React.ElementType;
}

type CatalogSeed = [string, string, string, LucideIcon, string?];

const SEEDS: CatalogSeed[] = [
  ['Activity','Activité','Statut',Activity,'métrique santé mouvement'],
  ['Airplay','Diffusion écran','Appareils',Airplay,'écran partage sans fil'],
  ['AlarmClock','Réveil','Temps',AlarmClock,'alarme heure'],
  ['AlertCircle','Alerte','Statut',AlertCircle,'erreur information'],
  ['AlertTriangle','Attention','Statut',AlertTriangle,'avertissement danger'],
  ['Anchor','Ancre','Divers',Anchor,'maritime'],
  ['Aperture','Ouverture','Média',Aperture,'photo caméra'],
  ['Archive','Archive','Fichiers',Archive,'stockage historique'],
  ['ArrowDown','Flèche bas','Navigation',ArrowDown,'direction'],
  ['ArrowDownLeft','Flèche diagonale bas gauche','Navigation',ArrowDownLeft,'direction'],
  ['ArrowDownRight','Flèche diagonale bas droite','Navigation',ArrowDownRight,'direction'],
  ['ArrowLeft','Flèche gauche','Navigation',ArrowLeft,'direction'],
  ['ArrowRight','Flèche droite','Navigation',ArrowRight,'direction'],
  ['ArrowUp','Flèche haut','Navigation',ArrowUp,'direction'],
  ['ArrowUpLeft','Flèche diagonale haut gauche','Navigation',ArrowUpLeft,'direction'],
  ['ArrowUpRight','Flèche diagonale haut droite','Navigation',ArrowUpRight,'direction'],
  ['AtSign','Arobase','Communication',AtSign,'email courriel'],
  ['Award','Récompense','Statut',Award,'médaille succès'],
  ['Banknote','Billet','Finance',Banknote,'argent paiement cash'],
  ['BarChart','Graphique barres','Données',BarChart,'statistique analytics'],
  ['Battery','Batterie','Appareils',Battery,'énergie charge'],
  ['Bell','Notification','Communication',Bell,'alerte'],
  ['Bike','Vélo','Transport',Bike,'mobilité'],
  ['Bluetooth','Bluetooth','Appareils',Bluetooth,'connexion sans fil'],
  ['Book','Livre','Éducation',Book,'lecture'],
  ['BookOpen','Livre ouvert','Éducation',BookOpen,'documentation guide'],
  ['Bookmark','Signet','Fichiers',Bookmark,'favori marque page'],
  ['Bot','Robot','Technologie',Bot,'automatisation intelligence artificielle'],
  ['Box','Boîte','Objets',Box,'conteneur'],
  ['Briefcase','Mallette','Business',Briefcase,'travail entreprise'],
  ['Bug','Bug','Développement',Bug,'erreur logiciel'],
  ['Building','Bâtiment','Business',Building,'bureau entreprise'],
  ['Bus','Bus','Transport',Bus,'transport public'],
  ['Calculator','Calculatrice','Outils',Calculator,'calcul'],
  ['Calendar','Calendrier','Temps',Calendar,'date planning'],
  ['Camera','Appareil photo','Média',Camera,'photo image'],
  ['Check','Validation','Statut',Check,'ok terminé'],
  ['CheckCircle','Validation cercle','Statut',CheckCircle,'succès terminé'],
  ['CheckCircle2','Validé','Statut',CheckCircle2,'succès terminé'],
  ['CheckSquare','Case cochée','Statut',CheckSquare,'tâche todo'],
  ['ChevronDown','Chevron bas','Navigation',ChevronDown,'déplier'],
  ['ChevronLeft','Chevron gauche','Navigation',ChevronLeft,'retour'],
  ['ChevronRight','Chevron droite','Navigation',ChevronRight,'suivant'],
  ['ChevronUp','Chevron haut','Navigation',ChevronUp,'replier'],
  ['Circle','Cercle','Formes',Circle,'rond'],
  ['Clipboard','Presse-papiers','Fichiers',Clipboard,'copier'],
  ['ClipboardCheck','Liste validée','Statut',ClipboardCheck,'tâches checklist'],
  ['Clock','Horloge','Temps',Clock,'heure durée'],
  ['Cloud','Cloud','Infrastructure',Cloud,'nuage hébergement'],
  ['CloudDownload','Télécharger cloud','Infrastructure',CloudDownload,'téléchargement'],
  ['CloudUpload','Envoyer cloud','Infrastructure',CloudUpload,'sauvegarde'],
  ['Code','Code','Développement',Code,'programmation'],
  ['Code2','Code source','Développement',Code2,'développement'],
  ['Coffee','Café','Divers',Coffee,'pause'],
  ['Cog','Engrenage','Outils',Cog,'configuration'],
  ['Compass','Boussole','Navigation',Compass,'orientation'],
  ['Copy','Copier','Édition',Copy,'dupliquer'],
  ['Cpu','Processeur','Infrastructure',Cpu,'matériel'],
  ['CreditCard','Carte bancaire','Finance',CreditCard,'paiement'],
  ['Database','Base de données','Infrastructure',Database,'SQL stockage'],
  ['Download','Télécharger','Fichiers',Download,'export'],
  ['Edit','Modifier','Édition',Edit,'éditer'],
  ['ExternalLink','Lien externe','Navigation',ExternalLink,'ouvrir lien'],
  ['Eye','Afficher','Interface',Eye,'visible aperçu'],
  ['EyeOff','Masquer','Interface',EyeOff,'invisible cacher'],
  ['File','Fichier','Fichiers',File,'document'],
  ['FileCode','Fichier code','Développement',FileCode,'source'],
  ['FileImage','Fichier image','Média',FileImage,'photo svg png'],
  ['FileJson','Fichier JSON','Développement',FileJson,'données'],
  ['FileText','Document texte','Fichiers',FileText,'note'],
  ['Film','Film','Média',Film,'vidéo'],
  ['Filter','Filtrer','Données',Filter,'tri recherche'],
  ['Fingerprint','Empreinte','Sécurité',Fingerprint,'identité biométrie'],
  ['Flag','Drapeau','Divers',Flag,'repère'],
  ['Flame','Flamme','Divers',Flame,'feu'],
  ['FlaskConical','Laboratoire','Éducation',FlaskConical,'science expérience'],
  ['Folder','Dossier','Fichiers',Folder,'répertoire'],
  ['FolderOpen','Dossier ouvert','Fichiers',FolderOpen,'répertoire'],
  ['Gamepad2','Manette','Média',Gamepad2,'jeu gaming'],
  ['Gauge','Jauge','Données',Gauge,'performance vitesse'],
  ['Gift','Cadeau','Business',Gift,'offre'],
  ['Github','GitHub','Développement',Github,'git dépôt'],
  ['GitBranch','Branche Git','Développement',GitBranch,'version contrôle'],
  ['Globe','Web','Infrastructure',Globe,'internet monde'],
  ['GraduationCap','Diplôme','Éducation',GraduationCap,'école apprentissage'],
  ['Hammer','Marteau','Outils',Hammer,'construction'],
  ['HardDrive','Disque dur','Infrastructure',HardDrive,'stockage mémoire'],
  ['Hash','Hashtag','Données',Hash,'identifiant numéro'],
  ['Headphones','Casque audio','Média',Headphones,'son musique'],
  ['Heart','Cœur','Statut',Heart,'favori santé'],
  ['HelpCircle','Aide','Interface',HelpCircle,'question support'],
  ['History','Historique','Temps',History,'récent'],
  ['Home','Accueil','Navigation',Home,'maison'],
  ['Image','Image','Média',Image,'photo illustration'],
  ['Inbox','Boîte de réception','Communication',Inbox,'messages'],
  ['Info','Information','Statut',Info,'détail'],
  ['Key','Clé','Sécurité',Key,'accès mot de passe'],
  ['Layers','Calques','Édition',Layers,'couches'],
  ['LayoutDashboard','Tableau de bord','Interface',LayoutDashboard,'dashboard'],
  ['LayoutGrid','Grille','Interface',LayoutGrid,'disposition'],
  ['Lightbulb','Idée','Statut',Lightbulb,'ampoule inspiration'],
  ['Link','Lien','Navigation',Link,'url connexion'],
  ['Link2','Lien connecté','Navigation',Link2,'liaison'],
  ['List','Liste','Interface',List,'éléments'],
  ['Loader','Chargement','Interface',Loader,'attente'],
  ['Lock','Verrouillé','Sécurité',Lock,'protection privé'],
  ['LogIn','Connexion','Sécurité',LogIn,'login entrer'],
  ['LogOut','Déconnexion','Sécurité',LogOut,'sortir'],
  ['Mail','E-mail','Communication',Mail,'courriel message'],
  ['Map','Carte','Navigation',Map,'géographie'],
  ['MapPin','Position','Navigation',MapPin,'lieu emplacement'],
  ['Menu','Menu','Interface',Menu,'navigation'],
  ['MessageCircle','Message','Communication',MessageCircle,'chat discussion'],
  ['MessageSquare','Discussion','Communication',MessageSquare,'chat commentaire'],
  ['Mic','Microphone','Média',Mic,'audio voix'],
  ['Microscope','Microscope','Éducation',Microscope,'science recherche'],
  ['Monitor','Ordinateur','Appareils',Monitor,'écran desktop'],
  ['Moon','Lune','Interface',Moon,'nuit sombre'],
  ['Mouse','Souris','Appareils',Mouse,'ordinateur'],
  ['Move','Déplacer','Édition',Move,'mouvement'],
  ['Music','Musique','Média',Music,'son audio'],
  ['Network','Réseau','Infrastructure',Network,'connexion architecture'],
  ['Newspaper','Journal','Communication',Newspaper,'actualité'],
  ['Package','Colis','Objets',Package,'paquet livraison'],
  ['Palette','Palette','Édition',Palette,'couleur design'],
  ['Paperclip','Pièce jointe','Fichiers',Paperclip,'attachement'],
  ['Pause','Pause','Média',Pause,'arrêt lecture'],
  ['Pen','Stylo','Édition',Pen,'dessin'],
  ['Pencil','Crayon','Édition',Pencil,'écriture modifier'],
  ['Phone','Téléphone','Appareils',Phone,'appel'],
  ['PieChart','Graphique circulaire','Données',PieChart,'statistique'],
  ['Pin','Épingle','Interface',Pin,'fixer'],
  ['Play','Lecture','Média',Play,'démarrer'],
  ['Plug','Connecteur','Infrastructure',Plug,'prise intégration'],
  ['Plus','Ajouter','Édition',Plus,'addition nouveau'],
  ['Power','Alimentation','Appareils',Power,'marche arrêt'],
  ['Printer','Imprimante','Appareils',Printer,'impression'],
  ['Puzzle','Puzzle','Objets',Puzzle,'extension module'],
  ['QrCode','QR code','Outils',QrCode,'scanner'],
  ['Radio','Radio','Média',Radio,'diffusion'],
  ['RefreshCw','Actualiser','Navigation',RefreshCw,'recharger synchroniser'],
  ['Repeat','Répéter','Média',Repeat,'boucle'],
  ['Rocket','Lancement','Statut',Rocket,'démarrage'],
  ['Rss','Flux RSS','Communication',Rss,'abonnement'],
  ['Save','Enregistrer','Fichiers',Save,'sauvegarde'],
  ['Scale','Balance','Outils',Scale,'équilibre mesure'],
  ['Scan','Scanner','Outils',Scan,'numériser'],
  ['Search','Recherche','Navigation',Search,'chercher'],
  ['Send','Envoyer','Communication',Send,'partager transmettre'],
  ['Server','Serveur','Infrastructure',Server,'backend hébergement'],
  ['Settings','Paramètres','Outils',Settings,'configuration réglages'],
  ['Share','Partager','Communication',Share,'diffusion'],
  ['Shield','Bouclier','Sécurité',Shield,'protection'],
  ['ShieldCheck','Sécurité validée','Sécurité',ShieldCheck,'sécurisé confiance'],
  ['ShoppingBag','Sac shopping','Business',ShoppingBag,'achat boutique'],
  ['ShoppingCart','Panier','Business',ShoppingCart,'commerce achat'],
  ['Shuffle','Mélanger','Média',Shuffle,'aléatoire'],
  ['Signal','Signal','Appareils',Signal,'réseau réception'],
  ['SlidersHorizontal','Réglages filtres','Outils',SlidersHorizontal,'ajuster options'],
  ['Smartphone','Téléphone mobile','Appareils',Smartphone,'mobile'],
  ['Smile','Sourire','Divers',Smile,'émotion'],
  ['Sparkles','Étincelles','Statut',Sparkles,'nouveau magique'],
  ['Speaker','Haut-parleur','Média',Speaker,'audio son'],
  ['Star','Étoile','Statut',Star,'favori note'],
  ['Sun','Soleil','Interface',Sun,'jour clair'],
  ['Tablet','Tablette','Appareils',Tablet,'ipad'],
  ['Tag','Étiquette','Données',Tag,'catégorie'],
  ['Target','Cible','Outils',Target,'objectif précision'],
  ['Terminal','Terminal','Développement',Terminal,'console cli'],
  ['ThumbsUp','Pouce levé','Statut',ThumbsUp,'like approbation'],
  ['Ticket','Ticket','Business',Ticket,'événement'],
  ['Timer','Chronomètre','Temps',Timer,'durée'],
  ['ToggleLeft','Interrupteur désactivé','Interface',ToggleLeft,'switch off'],
  ['ToggleRight','Interrupteur activé','Interface',ToggleRight,'switch on'],
  ['Trash','Corbeille','Édition',Trash,'supprimer'],
  ['Trash2','Supprimer','Édition',Trash2,'effacer'],
  ['TrendingDown','Tendance baisse','Données',TrendingDown,'statistique diminution'],
  ['TrendingUp','Tendance hausse','Données',TrendingUp,'statistique croissance'],
  ['Truck','Camion','Transport',Truck,'livraison'],
  ['Tv','Télévision','Appareils',Tv,'écran'],
  ['Umbrella','Parapluie','Divers',Umbrella,'pluie'],
  ['Unlock','Déverrouillé','Sécurité',Unlock,'accès ouvert'],
  ['Upload','Importer','Fichiers',Upload,'envoyer fichier'],
  ['User','Utilisateur','Personnes',User,'profil compte'],
  ['UserCheck','Utilisateur validé','Personnes',UserCheck,'profil vérifié'],
  ['UserCog','Utilisateur paramètres','Personnes',UserCog,'compte configuration'],
  ['UserPlus','Ajouter utilisateur','Personnes',UserPlus,'inviter membre'],
  ['Users','Équipe','Personnes',Users,'groupe collaborateurs'],
  ['Video','Vidéo','Média',Video,'caméra film'],
  ['Voicemail','Messagerie vocale','Communication',Voicemail,'téléphone message'],
  ['Volume2','Volume','Média',Volume2,'son audio'],
  ['Wallet','Portefeuille','Finance',Wallet,'argent finance'],
  ['WandSparkles','Assistant magique','Outils',WandSparkles,'automatique ia'],
  ['Wifi','Wi-Fi','Infrastructure',Wifi,'internet sans fil'],
  ['Wrench','Clé outil','Outils',Wrench,'maintenance réparation'],
  ['X','Fermer','Interface',X,'croix annuler'],
  ['XCircle','Refuser','Statut',XCircle,'erreur annuler'],
  ['Zap','Éclair','Statut',Zap,'énergie rapide'],
  ['ZoomIn','Zoom avant','Navigation',ZoomIn,'agrandir'],
  ['ZoomOut','Zoom arrière','Navigation',ZoomOut,'réduire'],
];

const curatedIcons: IconEntry[] = SEEDS.map(([name, label, category, Component, keywords]) => ({
  name,
  label,
  category,
  keywords: keywords?.split(' ') ?? [],
  Component,
}));

function humanizeIconName(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/([A-Z])([A-Z][a-z])/g, '$1 $2')
    .replace(/[-_]/g, ' ')
    .trim();
}

function categorizeIconName(name: string): string {
  const value = name.toLowerCase();

  if (/server|database|cloud|cpu|harddrive|network|wifi|globe|router|ethernet|shield|lock|key|fingerprint|plug/.test(value)) return 'Infrastructure';
  if (/code|bracket|bug|git|github|terminal|filecode|filejson|binary|variable|function|webhook|api|package|blocks|layers|component|braces|laptop|keyboard|mouse|bot|brain/.test(value)) return 'Développement';
  if (/user|users|contact|smartphone|tablet|monitor|bell|mail|message|chat|inbox|send|phone|at sign|voicemail/.test(value)) return 'Communication';
  if (/file|folder|archive|clipboard|paperclip|download|upload|save|newspaper|book|bookmark/.test(value)) return 'Fichiers';
  if (/image|camera|video|film|music|audio|headphones|speaker|mic|palette|aperture/.test(value)) return 'Média';
  if (/calendar|clock|timer|alarm|history|hourglass/.test(value)) return 'Temps';
  if (/arrow|chevron|compass|map|pin|navigation|external link|link|refresh|zoom|move/.test(value)) return 'Navigation';
  if (/check|alert|warning|info|circlehelp|circlecheck|circlex|badge|star|heart|lightbulb|rocket|sparkle|thumb|flag|ban|loader|zap/.test(value)) return 'Statut';
  if (/creditcard|banknote|wallet|shopping|cart|gift|ticket|briefcase|building/.test(value)) return 'Business';
  if (/chart|graph|gauge|trend|bar|pie|database|table|calculator|hash/.test(value)) return 'Données';
  if (/settings|sliders|wrench|hammer|cog|tool|edit|pencil|pen|trash|copy|eraser/.test(value)) return 'Outils';
  if (/monitor|laptop|computer|mouse|keyboard|printer|tv|battery|bluetooth|signal|radio|wifi/.test(value)) return 'Appareils';
  return 'Divers';
}

const curatedNames = new Set(curatedIcons.map((item) => item.name));
const lucideExports = LucideAll as unknown as Record<string, unknown>;

const generatedIcons: IconEntry[] = Object.entries(lucideExports)
  .filter(([name, component]) => {
    if (!/^[A-Z]/.test(name) || name === 'Icon' || curatedNames.has(name) || component == null) return false;
    if (typeof component === 'function') return true;
    return typeof component === 'object' && '$$typeof' in component;
  })
  .map(([name, component]) => {
    const label = humanizeIconName(name);
    const Component = component as LucideIcon;
    return {
      name,
      label,
      category: categorizeIconName(name),
      keywords: [name, ...label.split(' ')].map((word) => word.toLocaleLowerCase()),
      Component,
    };
  });

/** Curated French labels stay first-class; the rest of the installed Lucide exports are added automatically. */
export const ICON_CATALOG: IconEntry[] = [...curatedIcons, ...generatedIcons].sort(
  (a, b) => a.label.localeCompare(b.label, 'fr')
);

/**
 * Provider metadata is deliberately separate from icon assets. Koboyo stays
 * unavailable until written permission covers the whiteboard/diagram use case.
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
  { id: 'lucide', label: 'Lucide', description: 'Catalogue Lucide local, chargé avec Yekola', enabled: true },
  { id: 'tabler', label: 'Tabler', description: 'Catalogue Tabler, chargé à la demande', enabled: true },
  { id: 'phosphor', label: 'Phosphor', description: 'Catalogue Phosphor, chargé à la demande', enabled: true },
  { id: 'koboyo', label: 'Koboyo', description: 'Disponible après autorisation écrite pour Yekola', enabled: false },
];

function createProviderAdapter(id: 'tabler' | 'phosphor', exports: Record<string, unknown>): IconProviderAdapter {
  const entries = Object.entries(exports)
    .filter(([name, component]) => {
      if (component == null || name === 'Icon') return false;
      if (id === 'tabler' && !name.startsWith('Icon')) return false;
      if (id === 'phosphor' && !name.endsWith('Icon')) return false;
      return typeof component === 'function' || (typeof component === 'object' && '$$typeof' in component);
    })
    .map(([exportName, component]) => {
      const name = id === 'tabler' ? exportName.slice(4) : exportName.slice(0, -4);
      const label = humanizeIconName(name);
      return {
        name: exportName,
        label,
        category: categorizeIconName(name),
        keywords: [name, label, exportName].flatMap((value) => value.split(/(?=[A-Z])|[\s_-]+/)).filter(Boolean).map((word) => word.toLocaleLowerCase()),
        Component: component as React.ElementType,
      } satisfies IconEntry;
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'fr'));

  return {
    id,
    search: (query, category) => {
      const normalized = query.trim().toLocaleLowerCase();
      return entries.filter((item) => {
        const categoryMatches = category === 'Tous' || item.category === category;
        const searchable = [item.label, item.name, item.category, ...(item.keywords ?? [])].join(' ').toLocaleLowerCase();
        return categoryMatches && (!normalized || searchable.includes(normalized));
      });
    },
    resolve: (name) => entries.find((item) => item.name === name),
    getCategories: () => ['Tous', ...new Set(entries.map((item) => item.category))],
  };
}

export const ICON_PROVIDER_ADAPTERS: Partial<Record<IconProviderId, IconProviderAdapter>> = {
  lucide: {
    id: 'lucide',
    search: (query, category) => {
      const normalized = query.trim().toLocaleLowerCase();
      return ICON_CATALOG.filter((item) => {
        const categoryMatches = category === 'Tous' || item.category === category;
        const searchable = [item.label, item.name, item.category, ...(item.keywords ?? [])].join(' ').toLocaleLowerCase();
        return categoryMatches && (!normalized || searchable.includes(normalized));
      });
    },
    resolve: (name) => ICON_CATALOG.find((item) => item.name === name),
    getCategories: () => ['Tous', ...new Set(ICON_CATALOG.map((item) => item.category))],
  },
};

const providerLoads: Partial<Record<'tabler' | 'phosphor', Promise<IconProviderAdapter>>> = {};

export async function loadIconProvider(provider: IconProviderId): Promise<IconProviderAdapter | undefined> {
  if (provider === 'lucide' || provider === 'koboyo') return ICON_PROVIDER_ADAPTERS[provider];
  const cached = ICON_PROVIDER_ADAPTERS[provider];
  if (cached) return cached;
  if (!providerLoads[provider]) {
    providerLoads[provider] = (async () => {
      const providerModule = provider === 'tabler'
        ? await import('@tabler/icons-react')
        : await import('@phosphor-icons/react');
      const adapter = createProviderAdapter(provider, providerModule as unknown as Record<string, unknown>);
      ICON_PROVIDER_ADAPTERS[provider] = adapter;
      return adapter;
    })().catch((error: unknown) => {
      delete providerLoads[provider];
      throw error;
    });
  }
  return providerLoads[provider];
}

export function getIconProviderAdapter(provider: IconProviderId = 'lucide'): IconProviderAdapter | undefined {
  return ICON_PROVIDER_ADAPTERS[provider];
}

export const ICON_MAP: Record<string, React.ElementType> = Object.fromEntries(
  ICON_CATALOG.map((entry) => [entry.name, entry.Component])
);

export function CanvasIconSvg({
  name, provider = 'lucide', size, color, strokeWidth = 2,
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
