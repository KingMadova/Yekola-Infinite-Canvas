'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  ArrowUpToLine,
  Check,
  ChevronDown,
  Circle,
  Cloud,
  Code2,
  Copy,
  Database,
  Diamond,
  Download,
  Eraser,
  FileJson,
  FilePlus2,
  FolderKanban,
  FolderOpen,
  Grid,
  Globe,
  Hand,
  HelpCircle,
  Highlighter,
  Image as ImageIcon,
  ImageDown,
  Layers,
  Lasso,
  ListEnd,
  Loader2,
  Maximize2,
  Menu,
  MessageCircle,
  Minus,
  MonitorDown,
  Moon,
  MousePointer2,
  Pencil,
  PenTool,
  Play,
  Plus,
  Pointer,
  Redo2,
  RefreshCw,
  Shapes,
  Sparkles,
  Smartphone,
  Tablet,
  PanelTop,
  Monitor,
  Columns3,
  Rows3,
  SquareDashed,
  Square,
  Star,
  StickyNote,
  Sun,
  Trash2,
  Triangle,
  Type,
  Undo2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CanvasElement,
  ConnectorStyle,
  DrawSubTool,
  FONT_OPTIONS,
  FONT_SIZES,
  FillStyle,
  FontFamilyName,
  PALETTE_COLORS,
  STROKE_WIDTHS,
  SaveStatus,
  ShapeType,
  StrokeStyle,
  ThemeMode,
  ToolType,
  ChartKind,
 } from '@/types/canvas';
import { getSafeEmbedUrl, getSafeExternalUrl } from '@/lib/richText';
import { TableChartsMenu } from './canvas/TableChartsMenu';

interface FloatingToolbarsProps {
  title: string;
  theme: ThemeMode;
  showGrid: boolean;
  zoom: number;
  activeTool: ToolType;
  chartKind: ChartKind;
  drawSubTool: DrawSubTool;
  connectorStyle: ConnectorStyle;
  canUndo: boolean;
  canRedo: boolean;
  selectedElements: CanvasElement[];
  codeOpen: boolean;
  saveStatus: SaveStatus;
  saveErrorMessage: string | null;
  storageUsagePercent: number | null;
  isOnline: boolean;
  offlineCacheReady: boolean;
  presentationOpen: boolean;
  boardsCount: number;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  updateAvailable: boolean;
  onTitleChange: (title: string) => void;
  onToggleTheme: () => void;
  onToggleGrid: () => void;
  onNewBoard: () => void;
  onOpenBoards: () => void;
  onImportJson: (raw: string) => void;
  onImportProject: (raw: string) => void;
  onSaveProject: () => void;
  onStartAreaExport: () => void;
  onExportJson: () => void;
  onExportSvg: () => void;
  onExportPng: () => void;
  onInstallApp: () => void;
  onApplyUpdate: () => void;
  onSelectTool: (tool: ToolType) => void;
  onSelectChartKind: (kind: ChartKind) => void;
  onSelectDrawSubTool: (sub: DrawSubTool) => void;
  onSelectConnectorStyle: (style: ConnectorStyle) => void;
  onOpenIcons: () => void;
  onOpenImageLibrary: () => void;
  onImportImageFile: (file: File) => void;
  onCreateEmbed: (url: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onZoomFit: () => void;
  onToggleCode: () => void;
  onStartPresentation: () => void;
  onOpenShortcuts: () => void;
  onUpdateSelectedStyle: (patch: Partial<CanvasElement>) => void;
  onDuplicateSelected: () => void;
  onBringToFront: () => void;
  onSendToBack: () => void;
  onDeleteSelected: () => void;
}

const MORE_SHAPES: { type: ShapeType; label: string; icon: React.ReactNode }[] = [
  { type: 'diamond', label: 'Losange / Diamant', icon: <Diamond className="w-4 h-4" /> },
  { type: 'triangle', label: 'Triangle', icon: <Triangle className="w-4 h-4" /> },
  { type: 'cylinder', label: 'Cylindre (BDD)', icon: <Database className="w-4 h-4" /> },
  { type: 'queue', label: "File d'attente", icon: <ListEnd className="w-4 h-4" /> },
  { type: 'sticky', label: 'Note adhésive', icon: <StickyNote className="w-4 h-4" /> },
  { type: 'cloud', label: 'Nuage', icon: <Cloud className="w-4 h-4" /> },
  { type: 'star', label: 'Étoile', icon: <Star className="w-4 h-4" /> },
  { type: 'speechBubble', label: 'Bulle de dialogue', icon: <MessageCircle className="w-4 h-4" /> },
  { type: 'parallelogram', label: 'Parallélogramme', icon: <ArrowLeftRight className="w-4 h-4" /> },
  { type: 'trapezoid', label: 'Trapèze', icon: <Square className="w-4 h-4" /> },
  { type: 'hexagon', label: 'Hexagone', icon: <Shapes className="w-4 h-4" /> },
  { type: 'pentagon', label: 'Pentagone', icon: <Shapes className="w-4 h-4" /> },
  { type: 'octagon', label: 'Octogone', icon: <Circle className="w-4 h-4" /> },
  { type: 'heart', label: 'Cœur', icon: <Shapes className="w-4 h-4" /> },
  { type: 'cross', label: 'Croix', icon: <Plus className="w-4 h-4" /> },
  { type: 'plus', label: 'Addition', icon: <Plus className="w-4 h-4" /> },
  { type: 'bolt', label: 'Éclair', icon: <ArrowUpRight className="w-4 h-4" /> },
  { type: 'document', label: 'Document', icon: <FileJson className="w-4 h-4" /> },
  { type: 'predefinedProcess', label: 'Processus prédéfini', icon: <Layers className="w-4 h-4" /> },
  { type: 'manualInput', label: 'Entrée manuelle', icon: <ArrowDownToLine className="w-4 h-4" /> },
  { type: 'checkbox', label: 'Case cochée', icon: <Square className="w-4 h-4" /> },
  { type: 'crossbox', label: 'Case barrée', icon: <Square className="w-4 h-4" /> },
  { type: 'arrowUp', label: 'Flèche haut', icon: <ArrowUpToLine className="w-4 h-4" /> },
  { type: 'arrowDown', label: 'Flèche bas', icon: <ArrowDownToLine className="w-4 h-4" /> },
  { type: 'arrowLeft', label: 'Flèche gauche', icon: <ArrowLeftRight className="w-4 h-4" /> },
  { type: 'arrowRight', label: 'Flèche droite', icon: <ArrowRight className="w-4 h-4" /> },
  { type: 'chevron', label: 'Chevron', icon: <ArrowRight className="w-4 h-4" /> },
  { type: 'cube', label: 'Cube', icon: <Shapes className="w-4 h-4" /> },
  { type: 'actor', label: 'Acteur UML', icon: <Circle className="w-4 h-4" /> },
  { type: 'doubleCircle', label: 'Double cercle', icon: <Circle className="w-4 h-4" /> },
  { type: 'card', label: 'Carte', icon: <FileJson className="w-4 h-4" /> },
  { type: 'delay', label: 'Délai', icon: <Circle className="w-4 h-4" /> },
  { type: 'forkJoin', label: 'Fork / Join', icon: <Minus className="w-4 h-4" /> },
  { type: 'multiDocument', label: 'Documents multiples', icon: <FileJson className="w-4 h-4" /> },
  { type: 'multiProcess', label: 'Processus multiple', icon: <Layers className="w-4 h-4" /> },
  { type: 'package', label: 'Package UML', icon: <FolderKanban className="w-4 h-4" /> },
  { type: 'component', label: 'Composant UML', icon: <Shapes className="w-4 h-4" /> },
  { type: 'brace', label: 'Accolade', icon: <Shapes className="w-4 h-4" /> },
  { type: 'phoneFrame', label: 'Cadre téléphone', icon: <Smartphone className="w-4 h-4" /> },
  { type: 'tabletFrame', label: 'Cadre tablette', icon: <Tablet className="w-4 h-4" /> },
  { type: 'browserFrame', label: 'Fenêtre navigateur', icon: <PanelTop className="w-4 h-4" /> },
  { type: 'desktopFrame', label: 'Écran desktop', icon: <Monitor className="w-4 h-4" /> },
  { type: 'swimlane', label: 'Couloir horizontal', icon: <Columns3 className="w-4 h-4" /> },
  { type: 'verticalSwimlane', label: 'Couloir vertical', icon: <Rows3 className="w-4 h-4" /> },
  { type: 'boundary', label: 'Frontière', icon: <SquareDashed className="w-4 h-4" /> },
  { type: 'wireButton', label: 'Bouton wireframe', icon: <Square className="w-4 h-4" /> },
  { type: 'wireInput', label: 'Champ de saisie', icon: <Type className="w-4 h-4" /> },
  { type: 'wireCheckbox', label: 'Case à cocher', icon: <Check className="w-4 h-4" /> },
  { type: 'wireRadio', label: 'Bouton radio', icon: <Circle className="w-4 h-4" /> },
  { type: 'wireToggle', label: 'Interrupteur', icon: <Minus className="w-4 h-4" /> },
  { type: 'wireDropdown', label: 'Liste déroulante', icon: <ChevronDown className="w-4 h-4" /> },
  { type: 'wireCard', label: 'Carte UI', icon: <StickyNote className="w-4 h-4" /> },
  { type: 'wireBadge', label: 'Badge UI', icon: <Star className="w-4 h-4" /> },
  { type: 'wireProgress', label: 'Barre de progression', icon: <Grid className="w-4 h-4" /> },
  { type: 'wireAlert', label: 'Alerte UI', icon: <AlertTriangle className="w-4 h-4" /> },
  { type: 'wireNavbar', label: 'Barre de navigation', icon: <Menu className="w-4 h-4" /> },
  { type: 'wireTabs', label: 'Onglets UI', icon: <ListEnd className="w-4 h-4" /> },
  { type: 'wireAvatar', label: 'Avatar', icon: <Circle className="w-4 h-4" /> },
  { type: 'wireImage', label: 'Image placeholder', icon: <ImageIcon className="w-4 h-4" /> },
  { type: 'wireTextArea', label: 'Zone de texte', icon: <Type className="w-4 h-4" /> },
  { type: 'wireModal', label: 'Fenêtre modale', icon: <Layers className="w-4 h-4" /> },
  { type: 'stepBadge', label: 'Badge numéroté', icon: <Circle className="w-4 h-4" /> },
];

export default function FloatingToolbars({
  title,
  theme,
  showGrid,
  zoom,
  activeTool,
  chartKind,
  drawSubTool,
  connectorStyle,
  canUndo,
  canRedo,
  selectedElements,
  codeOpen,
  saveStatus,
  saveErrorMessage,
  storageUsagePercent,
  isOnline,
  offlineCacheReady,
  presentationOpen,
  boardsCount,
  isInstallable,
  isInstalled,
  isIOS,
  updateAvailable,
  onTitleChange,
  onToggleTheme,
  onToggleGrid,
  onNewBoard,
  onOpenBoards,
  onImportJson,
  onImportProject,
  onSaveProject,
  onStartAreaExport,
  onExportJson,
  onExportSvg,
  onExportPng,
  onInstallApp,
  onApplyUpdate,
  onSelectTool,
  onSelectChartKind,
  onSelectDrawSubTool,
  onSelectConnectorStyle,
  onOpenIcons,
  onOpenImageLibrary,
  onImportImageFile,
  onCreateEmbed,
  onUndo,
  onRedo,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onZoomFit,
  onToggleCode,
  onStartPresentation,
  onOpenShortcuts,
  onUpdateSelectedStyle,
  onDuplicateSelected,
  onBringToFront,
  onSendToBack,
  onDeleteSelected,
}: FloatingToolbarsProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [moreShapesOpen, setMoreShapesOpen] = useState(false);
  const [drawPopoverOpen, setDrawPopoverOpen] = useState(false);
  const [connectorPopoverOpen, setConnectorPopoverOpen] = useState(false);
  const [tableChartsOpen, setTableChartsOpen] = useState(false);
  const tableChartsRef = useRef<HTMLDivElement>(null);
  const [iosGuideOpen, setIosGuideOpen] = useState(false);
  const [embedDialogOpen, setEmbedDialogOpen] = useState(false);
  const [embedUrl, setEmbedUrl] = useState('');
  const [embedError, setEmbedError] = useState('');
  const [activeStylePopover, setActiveStylePopover] = useState<
    null | 'stroke' | 'fill' | 'style' | 'text' | 'geometry' | 'opacity'
  >(null);

  const jsonInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const isMoreShapeActive = MORE_SHAPES.some((s) => s.type === activeTool);
  const primarySelected = selectedElements[0] ?? null;
  const hasConnectorSelected =
    selectedElements.length > 0 && selectedElements.every((e) => e.type === 'connector');
  const hasMixedValue = (key: keyof CanvasElement) =>
    selectedElements.length > 1 &&
    primarySelected !== null &&
    selectedElements.some((element) => element[key] !== primarySelected[key]);
  const mixedStrokeColor = hasMixedValue('strokeColor');
  const mixedFillColor = hasMixedValue('fillColor');
  const mixedStrokeWidth = hasMixedValue('strokeWidth');
  const mixedFontFamily = hasMixedValue('fontFamily');
  const mixedFontSize = hasMixedValue('fontSize');
  const mixedOpacity = hasMixedValue('opacity');
  const hasMixedStyles =
    mixedStrokeColor || mixedFillColor || mixedStrokeWidth || mixedFontFamily ||
    mixedFontSize || mixedOpacity || hasMixedValue('fillStyle') || hasMixedValue('strokeStyle');

  const toolBtnBase =
    'koboyo-btn w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4DA1FF]';
  const toolBtnIdle =
    'text-[#1F2937] dark:text-[#D4D4D8] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]';
  const toolBtnActive =
    'bg-[#4DA1FF]/15 dark:bg-[#4DABF7]/20 text-[#2563EB] dark:text-[#4DABF7] ring-1 ring-[#4DA1FF]/40';

  const closeLeftPopovers = () => {
    setMoreShapesOpen(false);
    setDrawPopoverOpen(false);
    setConnectorPopoverOpen(false);
    setTableChartsOpen(false);
  };

  const renderSaveLabel = () => {
    if (saveStatus === 'saving') {
      return (
        <span className="flex items-center gap-1 text-[11px] opacity-75">
          <Loader2 className="w-3 h-3 animate-spin" />
          <span className="hidden md:inline">Enregistrement…</span>
        </span>
      );
    }
    if (saveStatus === 'dirty') {
      return (
        <span className="text-[11px] opacity-70 hidden md:inline">
          Modifications…
        </span>
      );
    }
    if (saveStatus === 'error') {
      return (
        <span
          className="flex items-center gap-1 text-[11px] text-red-500 font-medium"
          title={saveErrorMessage ?? 'Erreur de sauvegarde locale'}
          role="status"
        >
          <AlertTriangle className="w-3 h-3" />
          <span className="hidden md:inline">Sauvegarde échouée</span>
        </span>
      );
    }
    if (saveStatus === 'saved') {
      return (
        <span
          className="flex items-center gap-1 text-[11px] opacity-65"
          title="Enregistré localement dans IndexedDB"
        >
          <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
          <span className="hidden md:inline">Enregistré</span>
        </span>
      );
    }
    return null;
  };

  useEffect(() => {
    if (presentationOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditableTarget =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isEditableTarget || event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key.toLowerCase() === 'g' && !event.shiftKey) {
        event.preventDefault();
        setMoreShapesOpen(false);
        setDrawPopoverOpen(false);
        setConnectorPopoverOpen(false);
        setTableChartsOpen(true);
        return;
      }
      if (event.key.toLowerCase() === 's' && event.shiftKey) {
        event.preventDefault();
        onOpenImageLibrary();
        return;
      }
      if (event.key.toLowerCase() !== 'w' || event.shiftKey) return;
      event.preventDefault();
      setEmbedError('');
      setEmbedDialogOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onOpenImageLibrary, presentationOpen]);

  useEffect(() => {
    if (!tableChartsOpen) return;
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !tableChartsRef.current?.contains(event.target)) {
        setTableChartsOpen(false);
      }
    };
    window.addEventListener('pointerdown', closeOnOutsidePointer);
    return () => window.removeEventListener('pointerdown', closeOnOutsidePointer);
  }, [tableChartsOpen]);

  // A style popover belongs to the current toolbar interaction. Close it when
  // the user returns to the canvas so it cannot cover the workspace after selection.
  useEffect(() => {
    const closeStylePopover = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest('.koboyo-toolbar')) return;
      setActiveStylePopover(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveStylePopover(null);
        setTableChartsOpen(false);
      }
    };
    window.addEventListener('pointerdown', closeStylePopover);
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('pointerdown', closeStylePopover);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, []);

  const canShowInstall = !isInstalled && (isInstallable || isIOS);

  return (
    <>
      {/* Hidden File Inputs */}
      <input
        ref={jsonInputRef}
        type="file"
        accept="application/json,.json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') {
              onImportJson(reader.result);
            }
          };
          reader.readAsText(file);
          e.target.value = '';
        }}
      />
      <input
        ref={projectInputRef}
        type="file"
        accept=".yekola,application/vnd.yekola.project+json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = () => {
            if (typeof reader.result === 'string') onImportProject(reader.result);
          };
          reader.readAsText(file);
          e.target.value = '';
        }}
      />
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportImageFile(file);
          e.target.value = '';
        }}
      />

      {/* 1. Barre latérale gauche (verticale centrée) */}
      <aside
        aria-label="Outils de dessin"
        className="koboyo-toolbar fixed left-2 sm:left-4 top-1/2 -translate-y-1/2 z-20 p-1 sm:p-1.5 flex flex-col items-center gap-0.5 sm:gap-1 max-h-[calc(100vh-9.5rem)]"
      >
        <button
          type="button"
          aria-label="Sélectionner (V)"
          title="Sélectionner (V)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('select');
          }}
          className={`${toolBtnBase} ${activeTool === 'select' ? toolBtnActive : toolBtnIdle}`}
        >
          <MousePointer2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="Lasso (Q)"
          title="Sélection au lasso (Q)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('lasso');
          }}
          className={`${toolBtnBase} ${activeTool === 'lasso' ? toolBtnActive : toolBtnIdle}`}
        >
          <Lasso className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="Main / Déplacer le canevas (H)"
          title="Main (H)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('hand');
          }}
          className={`${toolBtnBase} ${activeTool === 'hand' ? toolBtnActive : toolBtnIdle}`}
        >
          <Hand className="w-4 h-4" />
        </button>

        <div className="w-6 h-px bg-black/10 dark:bg-white/10 my-0.5" />

        <button
          type="button"
          aria-label="Rectangle (R)"
          title="Rectangle (R)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('rectangle');
          }}
          className={`${toolBtnBase} ${activeTool === 'rectangle' ? toolBtnActive : toolBtnIdle}`}
        >
          <Square className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="Ellipse (O)"
          title="Ellipse (O)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('ellipse');
          }}
          className={`${toolBtnBase} ${activeTool === 'ellipse' ? toolBtnActive : toolBtnIdle}`}
        >
          <Circle className="w-4 h-4" />
        </button>

        {/* More Shapes */}
        <div className="relative">
          <button
            type="button"
            aria-label="Plus de formes"
            title="Plus de formes"
            aria-expanded={moreShapesOpen}
            onClick={() => {
              setDrawPopoverOpen(false);
              setConnectorPopoverOpen(false);
              setMoreShapesOpen((v) => !v);
            }}
            className={`${toolBtnBase} ${isMoreShapeActive || moreShapesOpen ? toolBtnActive : toolBtnIdle}`}
          >
            <Shapes className="w-4 h-4" />
          </button>

          {moreShapesOpen && (
            <div className="koboyo-toolbar absolute left-11 sm:left-12 top-0 p-2 w-56 max-h-[70vh] overflow-y-auto z-30 grid grid-cols-2 gap-1">
              {MORE_SHAPES.map((shape) => (
                <button
                  key={shape.type}
                  type="button"
                  onClick={() => {
                    onSelectTool(shape.type);
                    setMoreShapesOpen(false);
                  }}
                  className={`koboyo-btn flex items-center gap-2 px-2.5 py-2 text-xs text-left transition-colors ${
                    activeTool === shape.type ? toolBtnActive : toolBtnIdle
                  }`}
                >
                  {shape.icon}
                  <span className="truncate">{shape.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Connector */}
        <div className="relative">
          <button
            type="button"
            aria-label="Connecteur / Flèche (A)"
            title="Connecteur (A)"
            onClick={() => {
              setMoreShapesOpen(false);
              setDrawPopoverOpen(false);
              if (activeTool === 'connector') {
                setConnectorPopoverOpen((v) => !v);
              } else {
                onSelectTool('connector');
                setConnectorPopoverOpen(true);
              }
            }}
            className={`${toolBtnBase} ${activeTool === 'connector' ? toolBtnActive : toolBtnIdle}`}
          >
            <ArrowUpRight className="w-4 h-4" />
          </button>

          {connectorPopoverOpen && (
            <div className="koboyo-toolbar absolute left-11 sm:left-12 top-0 p-1.5 w-36 z-30 flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  onSelectConnectorStyle('elbow');
                  onSelectTool('connector');
                  setConnectorPopoverOpen(false);
                }}
                className={`koboyo-btn px-2.5 py-1.5 text-xs text-left ${
                  connectorStyle === 'elbow' ? toolBtnActive : toolBtnIdle
                }`}
              >
                Flèche coudée
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectConnectorStyle('curved');
                  onSelectTool('connector');
                  setConnectorPopoverOpen(false);
                }}
                className={`koboyo-btn px-2.5 py-1.5 text-xs text-left ${
                  connectorStyle === 'curved' ? toolBtnActive : toolBtnIdle
                }`}
              >
                Flèche courbe
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectConnectorStyle('straight');
                  onSelectTool('connector');
                  setConnectorPopoverOpen(false);
                }}
                className={`koboyo-btn px-2.5 py-1.5 text-xs text-left ${
                  connectorStyle === 'straight' ? toolBtnActive : toolBtnIdle
                }`}
              >
                Flèche droite
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label="Texte (T)"
          title="Texte (T)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('text');
          }}
          className={`${toolBtnBase} ${activeTool === 'text' ? toolBtnActive : toolBtnIdle}`}
        >
          <Type className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="Commentaire (C)"
          title="Ajouter un commentaire (C)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('comment');
          }}
          className={`${toolBtnBase} ${activeTool === 'comment' ? toolBtnActive : toolBtnIdle}`}
        >
          <MessageCircle className="w-4 h-4" />
        </button>

        <div className="relative" ref={tableChartsRef}>
          <button
            type="button"
            aria-label="Tableaux et graphiques (G)"
            title="Tableaux et graphiques (G)"
            aria-expanded={tableChartsOpen}
            onClick={() => {
              setMoreShapesOpen(false);
              setDrawPopoverOpen(false);
              setConnectorPopoverOpen(false);
              setTableChartsOpen((open) => !open);
            }}
            className={toolBtnBase + ' ' + (tableChartsOpen || activeTool === 'table' || activeTool === 'chart' ? toolBtnActive : toolBtnIdle)}
          >
            <Grid className="w-4 h-4" />
            <span className="absolute -right-0.5 -bottom-0.5 rounded bg-current/10 px-0.5 text-[8px] font-bold leading-3">G</span>
          </button>
          <TableChartsMenu
            open={tableChartsOpen}
            theme={theme}
            activeTool={activeTool}
            chartKind={chartKind}
            onChooseTable={() => { onSelectTool('table'); setTableChartsOpen(false); }}
            onChooseChart={(kind) => { onSelectChartKind(kind); onSelectTool('chart'); setTableChartsOpen(false); }}
          />
        </div>
        <button
          type="button"
          aria-label="Intégrer une page web (W)"
          title="Intégrer une page web (W)"
          onClick={() => {
            closeLeftPopovers();
            setEmbedError('');
            setEmbedDialogOpen(true);
          }}
          className={`${toolBtnBase} ${toolBtnIdle}`}
        >
          <Globe className="w-4 h-4" />
        </button>

        {/* Draw (Pencil / Highlighter) */}
        <div className="relative">
          <button
            type="button"
            aria-label="Dessin libre (P)"
            title="Dessin libre (P)"
            onClick={() => {
              setMoreShapesOpen(false);
              setConnectorPopoverOpen(false);
              if (activeTool === 'draw') {
                setDrawPopoverOpen((v) => !v);
              } else {
                onSelectTool('draw');
                setDrawPopoverOpen(true);
              }
            }}
            className={`${toolBtnBase} ${activeTool === 'draw' ? toolBtnActive : toolBtnIdle}`}
          >
            {drawSubTool === 'highlighter' ? (
              <Highlighter className="w-4 h-4" />
            ) : (
              <Pencil className="w-4 h-4" />
            )}
          </button>

          {drawPopoverOpen && (
            <div className="koboyo-toolbar absolute left-11 sm:left-12 top-0 p-1.5 w-36 z-30 flex flex-col gap-1">
              <button
                type="button"
                onClick={() => {
                  onSelectDrawSubTool('pencil');
                  onSelectTool('draw');
                  setDrawPopoverOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2 px-2.5 py-1.5 text-xs ${
                  drawSubTool === 'pencil' ? toolBtnActive : toolBtnIdle
                }`}
              >
                <PenTool className="w-3.5 h-3.5" />
                Crayon
              </button>
              <button
                type="button"
                onClick={() => {
                  onSelectDrawSubTool('highlighter');
                  onSelectTool('draw');
                  setDrawPopoverOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2 px-2.5 py-1.5 text-xs ${
                  drawSubTool === 'highlighter' ? toolBtnActive : toolBtnIdle
                }`}
              >
                <Highlighter className="w-3.5 h-3.5" />
                Surligneur
              </button>
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label="Gomme (E)"
          title="Gomme (E)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('eraser');
          }}
          className={`${toolBtnBase} ${activeTool === 'eraser' ? toolBtnActive : toolBtnIdle}`}
        >
          <Eraser className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="Bibliothèque d’images (Shift+S)"
          title="Bibliothèque d’images (Shift+S)"
          onClick={() => {
            closeLeftPopovers();
            onOpenImageLibrary();
          }}
          className={`${toolBtnBase} ${toolBtnIdle}`}
        >
          <ImageDown className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="Importer une image (I)"
          title="Image (I)"
          onClick={() => {
            closeLeftPopovers();
            imageInputRef.current?.click();
          }}
          className={`${toolBtnBase} ${activeTool === 'image' ? toolBtnActive : toolBtnIdle}`}
        >
          <ImageIcon className="w-4 h-4" />
        </button>

        <button
          type="button"
          aria-label="Bibliothèque d’icônes et emojis (S)"
          title="Icônes et emojis (S)"
          onClick={() => {
            closeLeftPopovers();
            onOpenIcons();
          }}
          className={`${toolBtnBase} ${activeTool === 'icons' ? toolBtnActive : toolBtnIdle}`}
        >
          <Sparkles className="w-4 h-4" />
        </button>

        <div className="w-6 h-px bg-black/10 dark:bg-white/10 my-0.5" />

        <button
          type="button"
          aria-label="Pointeur Laser"
          title="Pointeur Laser (L)"
          onClick={() => {
            closeLeftPopovers();
            onSelectTool('laser');
          }}
          className={`${toolBtnBase} ${
            activeTool === 'laser'
              ? 'bg-red-500/15 text-red-500 ring-1 ring-red-500/40'
              : toolBtnIdle
          }`}
        >
          <Pointer className="w-4 h-4" />
        </button>
      </aside>

      {/* 2. Barre supérieure gauche */}
      <div className="fixed top-2 left-2 sm:top-4 sm:left-4 z-20 flex items-center gap-2 max-w-[calc(100vw-11rem)] sm:max-w-[calc(100vw-18rem)]">
        <div className="koboyo-toolbar p-1 sm:p-1.5 flex items-center gap-1.5 relative min-w-0">
          <button
            type="button"
            aria-label="Menu principal"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            className={`${toolBtnBase} shrink-0 ${menuOpen ? toolBtnActive : toolBtnIdle}`}
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-black/10 dark:bg-white/10 shrink-0" />

          <input
            type="text"
            aria-label="Titre du document"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            className="bg-transparent px-1.5 sm:px-2 py-1 text-sm font-semibold text-[#1F2937] dark:text-[#E6E6E6] outline-none rounded-md focus:bg-black/[0.04] dark:focus:bg-white/[0.06] w-28 sm:w-44 md:w-52 truncate"
          />

          <div className="hidden sm:flex items-center gap-2 pr-1.5 shrink-0">
            {renderSaveLabel()}
            {storageUsagePercent !== null && storageUsagePercent >= 80 && (
              <span
                className="flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400"
                role="status"
                title={`Le navigateur utilise environ ${storageUsagePercent}% de son espace de stockage disponible pour ce site.`}
              >
                <AlertTriangle className="w-3 h-3" />
                <span className="hidden xl:inline">Stockage {storageUsagePercent}%</span>
              </span>
            )}
            <span
              data-testid="network-status"
              aria-label={isOnline ? 'En ligne' : 'Hors ligne'}
              title={
                offlineCacheReady
                  ? (isOnline ? 'Yekola est prête à fonctionner hors ligne.' : 'Mode hors ligne actif ; les ressources essentielles sont en cache.')
                  : (isOnline ? 'Préparation du cache hors ligne en cours.' : 'Attention : le cache hors ligne n’a pas encore été confirmé.')
              }
              className={`flex items-center gap-1 text-[11px] font-medium ${
                isOnline
                  ? 'text-[#1F2937]/65 dark:text-[#D4D4D8]/65'
                  : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5" />
              ) : (
                <WifiOff className="w-3.5 h-3.5" />
              )}
              <span className="hidden lg:inline">
                {isOnline
                  ? (offlineCacheReady ? 'En ligne · Offline prêt' : 'Préparation offline')
                  : (offlineCacheReady ? 'Hors ligne' : 'Hors ligne · Cache incomplet')}
              </span>
            </span>
          </div>

          {!isOnline && (
            <span
              data-testid="network-status-mobile"
              aria-label="Hors ligne"
              className="sm:hidden flex items-center pr-1 text-amber-600 dark:text-amber-400"
            >
              <WifiOff className="w-3.5 h-3.5" />
            </span>
          )}

          {menuOpen && (
            <div className="koboyo-toolbar absolute left-0 top-12 w-64 p-1.5 z-30 flex flex-col gap-0.5 text-sm">
              <button
                type="button"
                onClick={() => {
                  onOpenBoards();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center justify-between px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <span className="flex items-center gap-2.5">
                  <FolderKanban className="w-4 h-4" />
                  <span>Mes tableaux locaux</span>
                </span>
                <span className="text-xs opacity-60 tabular-nums">{boardsCount}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onNewBoard();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <FilePlus2 className="w-4 h-4" />
                <span>Nouveau tableau</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  jsonInputRef.current?.click();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <FolderOpen className="w-4 h-4" />
                <span>Ouvrir JSON…</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  projectInputRef.current?.click();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <FolderOpen className="w-4 h-4" />
                <span>Ouvrir un projet Yekola…</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onSaveProject();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <Download className="w-4 h-4" />
                <span>Enregistrer le projet (.yekola)</span>
              </button>

              <div className="my-1 h-px bg-black/10 dark:bg-white/10" />

              <button
                type="button"
                onClick={() => {
                  onStartAreaExport();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <ImageDown className="w-4 h-4" />
                <span>Exporter une zone…</span>
              </button>

              <div className="my-1 h-px bg-black/10 dark:bg-white/10" />

              <button
                type="button"
                onClick={() => {
                  onExportPng();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <ImageDown className="w-4 h-4" />
                <span>Exporter en PNG</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onExportSvg();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <Download className="w-4 h-4" />
                <span>Exporter en SVG</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onExportJson();
                  setMenuOpen(false);
                }}
                className={`koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <FileJson className="w-4 h-4" />
                <span>Exporter en JSON</span>
              </button>

              <div className="my-1 h-px bg-black/10 dark:bg-white/10" />

              <button
                type="button"
                onClick={() => {
                  onToggleTheme();
                }}
                className={`koboyo-btn flex items-center justify-between px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <span className="flex items-center gap-2.5">
                  {theme === 'light' ? (
                    <Moon className="w-4 h-4" />
                  ) : (
                    <Sun className="w-4 h-4" />
                  )}
                  <span>{theme === 'light' ? 'Mode Sombre' : 'Mode Clair'}</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onToggleGrid();
                }}
                className={`koboyo-btn flex items-center justify-between px-3 py-2 text-left ${toolBtnIdle}`}
              >
                <span className="flex items-center gap-2.5">
                  <Grid className="w-4 h-4" />
                  <span>{showGrid ? 'Masquer la grille' : 'Afficher la grille'}</span>
                </span>
              </button>

              {canShowInstall && (
                <>
                  <div className="my-1 h-px bg-black/10 dark:bg-white/10" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      if (isInstallable) {
                        onInstallApp();
                      } else if (isIOS) {
                        setIosGuideOpen(true);
                      }
                    }}
                    className="koboyo-btn flex items-center gap-2.5 px-3 py-2 text-left text-[#2563EB] dark:text-[#4DABF7] hover:bg-[#4DA1FF]/10 font-medium"
                  >
                    <MonitorDown className="w-4 h-4" />
                    <span>Installer l&apos;application</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 3. Barre supérieure droite */}
      <div className="fixed top-2 right-2 sm:top-4 sm:right-4 z-20 flex items-center gap-2">
        <div className="koboyo-toolbar p-1 sm:p-1.5 flex items-center gap-1 sm:gap-1.5">
          {isInstallable && !isInstalled && (
            <button
              type="button"
              aria-label="Installer l'application"
              title="Installer l'application sur votre appareil"
              onClick={onInstallApp}
              className="koboyo-btn px-2.5 h-8 sm:h-9 flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#4DABF7] hover:bg-[#4DA1FF]/10 whitespace-nowrap"
            >
              <MonitorDown className="w-4 h-4" />
              <span className="hidden md:inline">Installer</span>
            </button>
          )}

          <button
            type="button"
            aria-label="Ouvrir le panneau Diagram-as-Code (Alt + D)"
            onClick={onToggleCode}
            className={`koboyo-btn px-2.5 sm:px-3 h-8 sm:h-9 flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium whitespace-nowrap transition-colors ${
              codeOpen ? toolBtnActive : toolBtnIdle
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span className="hidden xs:inline sm:inline">Code</span>
            <kbd className="hidden md:inline-block text-[11px] opacity-60 font-mono">
              Alt+D
            </kbd>
          </button>

          <button
            type="button"
            aria-label="Présenter le tableau"
            onClick={onStartPresentation}
            className="koboyo-btn px-2.5 sm:px-3.5 h-8 sm:h-9 flex items-center gap-1.5 sm:gap-2 text-xs sm:text-sm font-medium whitespace-nowrap bg-[#1F2937] text-white dark:bg-[#E6E6E6] dark:text-[#1C1C1F] hover:opacity-90 transition-opacity"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Présenter</span>
          </button>
        </div>
      </div>

      {/* 4. Barre inférieure gauche */}
      <div className="fixed bottom-2 left-2 sm:bottom-4 sm:left-4 z-20 flex items-center gap-2">
        <div className="koboyo-toolbar p-1 sm:p-1.5 flex items-center gap-0.5 sm:gap-1">
          <button
            type="button"
            aria-label="Annuler (Ctrl+Z)"
            title="Annuler (Ctrl+Z)"
            disabled={!canUndo}
            onClick={onUndo}
            className={`${toolBtnBase} ${toolBtnIdle} disabled:opacity-35 disabled:pointer-events-none`}
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Rétablir (Ctrl+Y)"
            title="Rétablir (Ctrl+Y)"
            disabled={!canRedo}
            onClick={onRedo}
            className={`${toolBtnBase} ${toolBtnIdle} disabled:opacity-35 disabled:pointer-events-none`}
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <div className="w-px h-5 bg-black/10 dark:bg-white/10 mx-0.5" />

          <button
            type="button"
            aria-label="Zoom arrière"
            title="Zoom arrière"
            onClick={onZoomOut}
            className={`${toolBtnBase} ${toolBtnIdle}`}
          >
            <Minus className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Réinitialiser le zoom à 100%"
            title="Réinitialiser à 100% (Ctrl+0)"
            onClick={onZoomReset}
            className="koboyo-btn px-2 sm:px-2.5 h-8 sm:h-9 text-xs font-medium tabular-nums text-[#1F2937] dark:text-[#D4D4D8] hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
          >
            {Math.round(zoom * 100)}%
          </button>

          <button
            type="button"
            aria-label="Zoom avant"
            title="Zoom avant"
            onClick={onZoomIn}
            className={`${toolBtnBase} ${toolBtnIdle}`}
          >
            <Plus className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Ajuster à la vue (Shift+1)"
            title="Ajuster à l'écran (Shift+1)"
            onClick={onZoomFit}
            className={`${toolBtnBase} ${toolBtnIdle}`}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 5. Barre inférieure centre (contextuelle) */}
      {selectedElements.length > 0 && primarySelected && (
        <div
          aria-label="Propriétés de la sélection"
          className="koboyo-toolbar fixed bottom-14 sm:bottom-4 left-1/2 -translate-x-1/2 z-20 p-1 sm:p-1.5 flex flex-wrap sm:flex-nowrap items-center justify-center gap-1 sm:gap-1.5 max-w-[calc(100vw-1rem)] sm:max-w-[calc(100vw-24rem)]"
        >
          <div className="flex items-center gap-1.5 px-2 text-[11px] font-medium whitespace-nowrap text-[#1F2937]/70 dark:text-[#D4D4D8]/70">
            <span>{selectedElements.length} {selectedElements.length > 1 ? 'objets' : 'objet'}</span>
            {hasMixedStyles && (
              <span className="rounded-md bg-[#4DA1FF]/10 px-1.5 py-0.5 text-[#2563EB] dark:text-[#4DABF7]">
                Styles mixtes
              </span>
            )}
          </div>
          {primarySelected.type === 'icon' && primarySelected.iconSvgMarkup && (
            <div className="flex items-center gap-2 rounded-lg px-2 py-1.5 bg-black/[0.03] dark:bg-white/[0.05]">
              <label htmlFor="selected-svg-tint" className="text-xs font-medium whitespace-nowrap">Couleur SVG</label>
              <input
                id="selected-svg-tint"
                type="color"
                aria-label="Modifier la couleur du SVG importé"
                value={primarySelected.iconTintColor ?? '#1F2937'}
                onChange={(event) => onUpdateSelectedStyle({ iconTintColor: event.target.value })}
                className="w-7 h-7 rounded cursor-pointer bg-transparent"
              />
              <button
                type="button"
                title="Rétablir les couleurs originales du SVG"
                onClick={() => onUpdateSelectedStyle({ iconTintColor: undefined })}
                className="koboyo-btn px-2 h-7 text-[11px] whitespace-nowrap"
              >
                Original
              </button>
            </div>
          )}
          {primarySelected.type !== 'image' && (
            <>
          {/* Couleur de trait */}
          <div className="relative">
            <button
              type="button"
              aria-label="Couleur de trait"
              onClick={() =>
                setActiveStylePopover((v) => (v === 'stroke' ? null : 'stroke'))
              }
              className="koboyo-btn h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1.5 text-xs font-medium hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              <span
                className="w-4 h-4 rounded-full border border-black/20 dark:border-white/25"
                style={{
                  backgroundColor: mixedStrokeColor
                    ? 'transparent'
                    : primarySelected.strokeColor === 'ink'
                      ? theme === 'light'
                        ? '#1F2937'
                        : '#D4D4D8'
                      : primarySelected.strokeColor,
                  backgroundImage: mixedStrokeColor
                    ? 'repeating-linear-gradient(135deg, #4DA1FF 0 4px, transparent 4px 8px)'
                    : undefined,
                }}
              />
              <span className="hidden md:inline">{mixedStrokeColor ? 'Trait · Mixte' : 'Trait'}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {activeStylePopover === 'stroke' && (
              <div className="koboyo-toolbar absolute bottom-12 left-0 p-2.5 w-52 z-30">
                <p className="text-xs font-medium mb-2 opacity-70">Couleur de trait</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    aria-label="Encre par défaut"
                    title="Encre"
                    onClick={() => {
                      onUpdateSelectedStyle({ strokeColor: 'ink' });
                      setActiveStylePopover(null);
                    }}
                    className={`w-6 h-6 rounded-full border border-black/20 dark:border-white/30 ${
                      primarySelected.strokeColor === 'ink' ? 'ring-2 ring-[#4DA1FF] ring-offset-1' : ''
                    }`}
                    style={{ backgroundColor: theme === 'light' ? '#1F2937' : '#D4D4D8' }}
                  />
                  {PALETTE_COLORS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      aria-label={`Trait ${c.label}`}
                      title={c.label}
                      onClick={() => {
                        onUpdateSelectedStyle({ strokeColor: c.hex });
                        setActiveStylePopover(null);
                      }}
                      className={`w-6 h-6 rounded-full border border-black/10 ${
                        primarySelected.strokeColor === c.hex
                          ? 'ring-2 ring-[#4DA1FF] ring-offset-1'
                          : ''
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
                <label className="mt-3 flex items-center justify-between gap-3 text-xs">
                  Couleur personnalisée
                  <input
                    type="color"
                    aria-label="Couleur personnalisée du trait"
                    value={primarySelected.strokeColor === 'ink' ? (theme === 'light' ? '#1F2937' : '#D4D4D8') : primarySelected.strokeColor}
                    onChange={(event) => onUpdateSelectedStyle({ strokeColor: event.target.value })}
                    className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0"
                  />
                </label>
              </div>
            )}
          </div>

            </>
          )}

          {!['connector', 'freehand', 'text', 'image', 'icon', 'embed'].includes(primarySelected.type) && (
            <>
          {/* Couleur de fond & Style de remplissage */}
          <div className="relative">
            <button
              type="button"
              aria-label="Couleur et style de fond"
              onClick={() =>
                setActiveStylePopover((v) => (v === 'fill' ? null : 'fill'))
              }
              className="koboyo-btn h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1.5 text-xs font-medium hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              <span
                className="w-4 h-4 rounded border border-black/20 dark:border-white/25"
                style={{
                  backgroundColor: mixedFillColor
                    ? 'transparent'
                    : primarySelected.fillStyle === 'outline' || primarySelected.fillColor === 'none'
                      ? 'transparent'
                      : primarySelected.fillColor,
                  backgroundImage: mixedFillColor
                    ? 'repeating-linear-gradient(135deg, #4DA1FF 0 4px, transparent 4px 8px)'
                    : undefined,
                }}
              />
              <span className="hidden md:inline">{mixedFillColor ? 'Fond · Mixte' : 'Fond'}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {activeStylePopover === 'fill' && (
              <div className="koboyo-toolbar absolute bottom-12 left-0 p-3 w-64 z-30 space-y-3">
                <div>
                  <p className="text-xs font-medium mb-2 opacity-70">Couleur de fond</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      aria-label="Supprimer le fond"
                      title="Sans fond"
                      onClick={() => onUpdateSelectedStyle({ fillColor: 'none', fillStyle: 'outline' })}
                      className="w-6 h-6 rounded-md border border-dashed border-black/30 dark:border-white/40 text-xs"
                    >
                      ∅
                    </button>
                    {PALETTE_COLORS.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        aria-label={`Fond ${c.label}`}
                        title={c.label}
                        onClick={() => onUpdateSelectedStyle({ fillColor: c.hex })}
                        className={`w-6 h-6 rounded-md border border-black/10 ${
                          primarySelected.fillColor === c.hex
                            ? 'ring-2 ring-[#4DA1FF] ring-offset-1'
                            : ''
                        }`}
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </div>
                  <label className="mt-3 flex items-center justify-between gap-3 text-xs">
                    Couleur personnalisée
                    <input
                      type="color"
                      aria-label="Couleur personnalisée du fond"
                      value={primarySelected.fillColor === 'none' ? '#FFFFFF' : primarySelected.fillColor}
                      onChange={(event) => onUpdateSelectedStyle({ fillColor: event.target.value })}
                      className="h-8 w-12 cursor-pointer rounded border-0 bg-transparent p-0"
                    />
                  </label>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Style de remplissage</p>
                  <div className="grid grid-cols-2 gap-1">
                    {(
                      [
                        { id: 'pastel', label: 'Pastel' },
                        { id: 'solid', label: 'Solid' },
                        { id: 'outline', label: 'Outline' },
                        { id: 'hachure', label: 'Hachuré' },
                      ] as { id: FillStyle; label: string }[]
                    ).map((fs) => (
                      <button
                        key={fs.id}
                        type="button"
                        onClick={() => onUpdateSelectedStyle({ fillStyle: fs.id })}
                        className={`koboyo-btn px-2.5 py-1.5 text-xs font-medium ${
                          primarySelected.fillStyle === fs.id ? toolBtnActive : toolBtnIdle
                        }`}
                      >
                        {fs.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>

            </>
          )}

          {!['image', 'text'].includes(primarySelected.type) && (
            <>
          {/* Épaisseur & Style de trait */}
          <div className="relative">
            <button
              type="button"
              aria-label="Épaisseur et style de trait"
              onClick={() =>
                setActiveStylePopover((v) => (v === 'style' ? null : 'style'))
              }
              className="koboyo-btn h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1.5 text-xs font-medium hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="tabular-nums">{mixedStrokeWidth ? 'Mixte' : primarySelected.strokeWidth + 'px'}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {activeStylePopover === 'style' && (
              <div className="koboyo-toolbar absolute bottom-12 left-0 p-3 w-56 z-30 space-y-3">
                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Épaisseur</p>
                  <div className="grid grid-cols-3 gap-1">
                    {STROKE_WIDTHS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onUpdateSelectedStyle({ strokeWidth: w })}
                        className={`koboyo-btn py-1.5 text-xs tabular-nums ${
                          primarySelected.strokeWidth === w ? toolBtnActive : toolBtnIdle
                        }`}
                      >
                        {w}px
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Style de trait</p>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'solid', label: 'Continu' },
                        { id: 'dotted', label: 'Pointillé' },
                        { id: 'dashed', label: 'Tiret' },
                      ] as { id: StrokeStyle; label: string }[]
                    ).map((ss) => (
                      <button
                        key={ss.id}
                        type="button"
                        onClick={() => onUpdateSelectedStyle({ strokeStyle: ss.id })}
                        className={`koboyo-btn py-1.5 text-xs ${
                          primarySelected.strokeStyle === ss.id ? toolBtnActive : toolBtnIdle
                        }`}
                      >
                        {ss.label}
                      </button>
                    ))}
                  </div>
                </div>

                {hasConnectorSelected && (
                  <>
                    <div>
                      <p className="text-xs font-medium mb-1.5 opacity-70">Tracé flèche</p>
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          onClick={() => onUpdateSelectedStyle({ connectorStyle: 'elbow' })}
                          className={`koboyo-btn py-1.5 text-xs ${
                            (primarySelected.connectorStyle ?? 'elbow') === 'elbow'
                              ? toolBtnActive
                              : toolBtnIdle
                          }`}
                        >
                          Coudée
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateSelectedStyle({ connectorStyle: 'curved' })}
                          className={`koboyo-btn py-1.5 text-xs ${
                            primarySelected.connectorStyle === 'curved' ? toolBtnActive : toolBtnIdle
                          }`}
                        >
                          Courbe
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateSelectedStyle({ connectorStyle: 'straight' })}
                          className={`koboyo-btn py-1.5 text-xs ${
                            primarySelected.connectorStyle === 'straight'
                              ? toolBtnActive
                              : toolBtnIdle
                          }`}
                        >
                          Droite
                        </button>
                      </div>
                    </div>

                    {selectedElements.length === 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          const start = primarySelected.startPoint ?? {
                            x: primarySelected.x,
                            y: primarySelected.y,
                          };
                          const end = primarySelected.endPoint ?? {
                            x: primarySelected.x + primarySelected.width,
                            y: primarySelected.y + primarySelected.height,
                          };
                          onUpdateSelectedStyle({
                            connectorStyle: 'multi',
                            connectorPoints: [
                              ...(primarySelected.connectorPoints ?? []),
                              { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
                            ],
                          });
                        }}
                        className={`koboyo-btn w-full py-1.5 text-xs flex items-center justify-center gap-1 ${
                          primarySelected.connectorStyle === 'multi' ? toolBtnActive : toolBtnIdle
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Ajouter un point
                      </button>
                    )}

                    <div>
                      <p className="text-xs font-medium mb-1.5 opacity-70">Pointes</p>
                      <div className="grid grid-cols-3 gap-1">
                        <button
                          type="button"
                          title="Ligne simple"
                          onClick={() =>
                            onUpdateSelectedStyle({
                              connectorArrowStart: false,
                              connectorArrowEnd: false,
                            })
                          }
                          className={`koboyo-btn py-1.5 flex items-center justify-center ${
                            primarySelected.connectorArrowEnd === false &&
                            !primarySelected.connectorArrowStart
                              ? toolBtnActive
                              : toolBtnIdle
                          }`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Flèche simple"
                          onClick={() =>
                            onUpdateSelectedStyle({
                              connectorArrowStart: false,
                              connectorArrowEnd: true,
                            })
                          }
                          className={`koboyo-btn py-1.5 flex items-center justify-center ${
                            primarySelected.connectorArrowEnd !== false &&
                            !primarySelected.connectorArrowStart
                              ? toolBtnActive
                              : toolBtnIdle
                          }`}
                        >
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="Bidirectionnelle"
                          onClick={() =>
                            onUpdateSelectedStyle({
                              connectorArrowStart: true,
                              connectorArrowEnd: true,
                            })
                          }
                          className={`koboyo-btn py-1.5 flex items-center justify-center ${
                            primarySelected.connectorArrowStart
                              ? toolBtnActive
                              : toolBtnIdle
                          }`}
                        >
                          <ArrowLeftRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

            </>
          )}

          {!['image', 'freehand'].includes(primarySelected.type) && (
            <>
          {/* Typographie */}
          <div className="relative">
            <button
              type="button"
              aria-label="Police et taille du texte"
              onClick={() =>
                setActiveStylePopover((v) => (v === 'text' ? null : 'text'))
              }
              className="koboyo-btn h-8 sm:h-9 px-2 sm:px-2.5 flex items-center gap-1.5 text-xs font-medium hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
            >
              <Type className="w-3.5 h-3.5" />
              <span className="hidden lg:inline truncate max-w-24">
                {mixedFontFamily ? 'Police mixte' : primarySelected.fontFamily}
              </span>
              <span className="tabular-nums opacity-70">{mixedFontSize ? '—' : primarySelected.fontSize}</span>
              <ChevronDown className="w-3 h-3 opacity-60" />
            </button>

            {activeStylePopover === 'text' && (
              <div className="koboyo-toolbar absolute bottom-12 right-0 sm:left-0 p-3 w-72 max-h-[70vh] overflow-y-auto z-30 space-y-3">
                <div>
                  <label className="block text-xs font-medium mb-1.5 opacity-70">
                    Police
                  </label>
                  <select
                    aria-label="Police du texte"
                    value={mixedFontFamily ? '' : primarySelected.fontFamily}
                    onChange={(e) =>
                      onUpdateSelectedStyle({
                        fontFamily: e.target.value as FontFamilyName,
                      })
                    }
                    className="w-full rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#1C1C1F] px-2.5 py-1.5 text-xs outline-none"
                  >
                    {mixedFontFamily && <option value="" disabled>Plusieurs polices</option>}
                    {FONT_OPTIONS.map((f) => (
                      <option key={f.value} value={f.value}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Taille du texte</p>
                  <div className="grid grid-cols-5 gap-1">
                    {FONT_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateSelectedStyle({ fontSize: sz })}
                        className={`koboyo-btn py-1.5 text-xs tabular-nums ${
                          primarySelected.fontSize === sz ? toolBtnActive : toolBtnIdle
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Format</p>
                  <div className="grid grid-cols-4 gap-1">
                    <button type="button" onClick={() => onUpdateSelectedStyle({ bold: !primarySelected.bold })} className={`koboyo-btn py-1.5 text-xs font-bold ${primarySelected.bold ? toolBtnActive : toolBtnIdle}`}>B</button>
                    <button type="button" onClick={() => onUpdateSelectedStyle({ italic: !primarySelected.italic })} className={`koboyo-btn py-1.5 text-xs italic ${primarySelected.italic ? toolBtnActive : toolBtnIdle}`}>I</button>
                    <button type="button" onClick={() => onUpdateSelectedStyle({ underline: !primarySelected.underline })} className={`koboyo-btn py-1.5 text-xs underline ${primarySelected.underline ? toolBtnActive : toolBtnIdle}`}>U</button>
                    <button type="button" onClick={() => onUpdateSelectedStyle({ strikethrough: !primarySelected.strikethrough })} className={`koboyo-btn py-1.5 text-xs line-through ${primarySelected.strikethrough ? toolBtnActive : toolBtnIdle}`}>S</button>
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Alignement horizontal</p>
                  <div className="grid grid-cols-3 gap-1">
                    {(['left', 'center', 'right'] as const).map((alignment) => (
                      <button
                        key={alignment}
                        type="button"
                        onClick={() => onUpdateSelectedStyle({ textAlign: alignment })}
                        className={`koboyo-btn py-1.5 text-xs ${(primarySelected.textAlign ?? (primarySelected.type === 'text' ? 'left' : 'center')) === alignment ? toolBtnActive : toolBtnIdle}`}
                      >
                        {alignment === 'left' ? 'Gauche' : alignment === 'center' ? 'Centre' : 'Droite'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Alignement vertical</p>
                  <div className="grid grid-cols-3 gap-1">
                    {(['top', 'middle', 'bottom'] as const).map((alignment) => (
                      <button
                        key={alignment}
                        type="button"
                        onClick={() => onUpdateSelectedStyle({ verticalAlign: alignment })}
                        className={`koboyo-btn py-1.5 text-xs ${(primarySelected.verticalAlign ?? 'middle') === alignment ? toolBtnActive : toolBtnIdle}`}
                      >
                        {alignment === 'top' ? 'Haut' : alignment === 'middle' ? 'Milieu' : 'Bas'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Marge intérieure</p>
                  <div className="grid grid-cols-3 gap-1">
                    {([{ value: 6, label: 'S' }, { value: 16, label: 'M' }, { value: 32, label: 'L' }] as const).map((item) => (
                      <button
                        key={item.value}
                        type="button"
                        onClick={() => onUpdateSelectedStyle({ textPadding: item.value })}
                        className={`koboyo-btn py-1.5 text-xs ${(primarySelected.textPadding ?? 8) === item.value ? toolBtnActive : toolBtnIdle}`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Hauteur de ligne</p>
                  <div className="grid grid-cols-4 gap-1">
                    {[1, 1.25, 1.5, 2].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => onUpdateSelectedStyle({ lineHeight: value })}
                        className={`koboyo-btn py-1.5 text-xs tabular-nums ${(primarySelected.lineHeight ?? 1.25) === value ? toolBtnActive : toolBtnIdle}`}
                      >
                        {value}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium mb-1.5 opacity-70">
                    Lien externe
                    <input
                      key={`${primarySelected.id}-link`}
                      type="url"
                      defaultValue={primarySelected.linkUrl ?? ''}
                      placeholder="https://…"
                      onBlur={(event) => {
                        const value = event.target.value.trim();
                        if (!value) {
                          onUpdateSelectedStyle({ linkUrl: undefined });
                          return;
                        }
                        const safeUrl = getSafeExternalUrl(value);
                        if (safeUrl) onUpdateSelectedStyle({ linkUrl: safeUrl });
                      }}
                      className="mt-1 w-full rounded-md border border-black/10 dark:border-white/15 bg-white dark:bg-[#1C1C1F] px-2 py-1.5 text-xs"
                    />
                  </label>
                  <p className="text-[10px] opacity-55">Seules les adresses HTTP et HTTPS sont acceptées.</p>
                </div>

                {primarySelected.type === 'embed' && (
                  <div>
                    <label className="block text-xs font-medium mb-1.5 opacity-70">
                      Adresse du contenu intégré
                      <input
                        key={`${primarySelected.id}-embed-url`}
                        type="url"
                        defaultValue={primarySelected.embedUrl ?? ''}
                        placeholder="https://…"
                        onBlur={(event) => {
                          const safeUrl = getSafeEmbedUrl(event.target.value.trim());
                          if (safeUrl) {
                            onUpdateSelectedStyle({
                              embedUrl: safeUrl,
                              text: new URL(safeUrl).hostname,
                            });
                          }
                        }}
                        className="mt-1 w-full rounded-md border border-black/10 dark:border-white/15 bg-white dark:bg-[#1C1C1F] px-2 py-1.5 text-xs"
                      />
                    </label>
                    <p className="text-[10px] opacity-55">
                      Le site doit autoriser l’affichage dans une iframe.
                    </p>
                  </div>
                )}

{primarySelected.type === 'table' && (
                  <div>
                    <p className="text-xs font-medium mb-1.5 opacity-70">Style du tableau</p>
                    <div className="grid grid-cols-2 gap-1">
                      {([
                        ['grid', 'Grille'],
                        ['striped', 'Zébré'],
                        ['minimal', 'Minimal'],
                        ['bold', 'En-tête fort'],
                      ] as const).map(([style, label]) => (
                        <button
                          key={style}
                          type="button"
                          onClick={() => onUpdateSelectedStyle({ tableStyle: style })}
                          className={`koboyo-btn py-1.5 text-xs ${(primarySelected.tableStyle ?? 'grid') === style ? toolBtnActive : toolBtnIdle}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] opacity-55 mt-1">Double-clique sur le tableau pour modifier les cellules.</p>
                  </div>
                )}

                {primarySelected.type === 'chart' && (
                  <div>
                    <p className="text-xs font-medium mb-1.5 opacity-70">Type de graphique</p>
                    <div className="grid grid-cols-4 gap-1">
                      {(['bar', 'line', 'area', 'scatter', 'pie', 'donut', 'radar', 'quadrant'] as const).map((kind) => (
                        <button
                          key={kind}
                          type="button"
                          onClick={() => onUpdateSelectedStyle({ chartKind: kind })}
                          className={`koboyo-btn py-1.5 text-xs ${(primarySelected.chartKind ?? 'bar') === kind ? toolBtnActive : toolBtnIdle}`}
                        >
                          {{ bar: 'Barres', line: 'Lignes', area: 'Aires', scatter: 'Dispersion', pie: 'Secteurs', donut: 'Anneau', radar: 'Radar', quadrant: 'Quadrants' }[kind]}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs font-medium mb-1.5 mt-3 opacity-70">Palette de couleurs</p>
                    <div className="grid grid-cols-4 gap-1">
                      {([
                        ['vivid', 'Vive'],
                        ['ocean', 'Océan'],
                        ['earth', 'Terre'],
                        ['mono', 'Mono'],
                      ] as const).map(([palette, label]) => (
                        <button
                          key={palette}
                          type="button"
                          onClick={() => onUpdateSelectedStyle({ chartPalette: palette })}
                          className={`koboyo-btn py-1.5 text-xs ${(primarySelected.chartPalette ?? 'vivid') === palette ? toolBtnActive : toolBtnIdle}`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <p className="text-[10px] opacity-55 mt-1">Double-clique sur le graphique pour ouvrir la grille de données.</p>
                  </div>
                )}

                <div>
                  <p className="text-xs font-medium mb-1.5 opacity-70">Espacement des lettres</p>
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      aria-label="Réduire l'espacement des lettres"
                      onClick={() => onUpdateSelectedStyle({ letterSpacing: Math.max(-1.5, (primarySelected.letterSpacing ?? 0) - 0.25) })}
                      className={`koboyo-btn px-3 py-1.5 text-xs ${toolBtnIdle}`}
                    >
                      −
                    </button>
                    <span className="text-xs tabular-nums">{(primarySelected.letterSpacing ?? 0).toFixed(2)} px</span>
                    <button
                      type="button"
                      aria-label="Augmenter l'espacement des lettres"
                      onClick={() => onUpdateSelectedStyle({ letterSpacing: Math.min(4, (primarySelected.letterSpacing ?? 0) + 0.25) })}
                      className={`koboyo-btn px-3 py-1.5 text-xs ${toolBtnIdle}`}
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

            </>
          )}

          {selectedElements.length === 1 &&
            primarySelected.type !== 'connector' &&
            primarySelected.type !== 'freehand' && (
          <div className="relative">
            <button
              type="button"
              aria-label="Position et dimensions"
              title="Position et dimensions"
              onClick={() => setActiveStylePopover((v) => (v === 'geometry' ? null : 'geometry'))}
              className={`koboyo-btn h-8 sm:h-9 px-2 flex items-center gap-1 text-xs ${activeStylePopover === 'geometry' ? toolBtnActive : toolBtnIdle}`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            {activeStylePopover === 'geometry' && (
              <div className="koboyo-toolbar absolute bottom-12 right-0 p-3 w-64 z-30 space-y-2">
                <p className="text-xs font-semibold">Position et dimensions</p>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { key: 'x', label: 'X', value: primarySelected.x },
                    { key: 'y', label: 'Y', value: primarySelected.y },
                    { key: 'width', label: 'Largeur', value: primarySelected.width },
                    { key: 'height', label: 'Hauteur', value: primarySelected.height },
                  ] as const).map((field) => (
                    <label key={field.key} className="text-[11px] opacity-75">
                      {field.label}
                      <input
                        key={`${primarySelected.id}-${field.key}`}
                        type="number"
                        defaultValue={Number(field.value.toFixed(1))}
                        min={field.key === 'width' || field.key === 'height' ? 8 : undefined}
                        onBlur={(event) => {
                          const value = Number(event.target.value);
                          if (!Number.isFinite(value)) return;
                          onUpdateSelectedStyle({
                            [field.key]: field.key === 'width' || field.key === 'height'
                              ? Math.max(8, value)
                              : value,
                          });
                        }}
                        className="mt-1 w-full rounded-md border border-black/10 dark:border-white/15 bg-white dark:bg-[#1C1C1F] px-2 py-1.5 text-xs"
                      />
                    </label>
                  ))}
                  <label className="text-[11px] opacity-75 col-span-2">
                    Rotation (degrés)
                    <input
                      key={`${primarySelected.id}-angle`}
                      type="number"
                      defaultValue={Number(((primarySelected.angle * 180) / Math.PI).toFixed(1))}
                      onBlur={(event) => {
                        const value = Number(event.target.value);
                        if (Number.isFinite(value)) {
                          onUpdateSelectedStyle({ angle: (value * Math.PI) / 180 });
                        }
                      }}
                      className="mt-1 w-full rounded-md border border-black/10 dark:border-white/15 bg-white dark:bg-[#1C1C1F] px-2 py-1.5 text-xs"
                    />
                  </label>
                </div>
                <p className="text-[10px] opacity-55">Les valeurs sont exprimées en unités du canevas.</p>
              </div>
            )}
          </div>

          )}

          <div className="relative">
            <button
              type="button"
              aria-label="Opacité"
              title="Opacité"
              onClick={() => setActiveStylePopover((v) => (v === 'opacity' ? null : 'opacity'))}
              className={`koboyo-btn h-8 sm:h-9 px-2 flex items-center gap-1 text-xs ${activeStylePopover === 'opacity' ? toolBtnActive : toolBtnIdle}`}
            >
              <Circle className="w-3.5 h-3.5" />
              <span>{mixedOpacity ? 'Mixte' : Math.round((primarySelected.opacity ?? 1) * 100) + '%'}</span>
            </button>
            {activeStylePopover === 'opacity' && (
              <div className="koboyo-toolbar absolute bottom-12 right-0 p-3 w-52 z-30 space-y-2">
                <label className="text-xs font-medium">Opacité (%)</label>
                <input
                  key={`${primarySelected.id}-opacity`}
                  type="number"
                  min={0}
                  max={100}
                  step={5}
                  defaultValue={Math.round((primarySelected.opacity ?? 1) * 100)}
                  onBlur={(event) => {
                    const value = Number(event.target.value);
                    if (Number.isFinite(value)) {
                      onUpdateSelectedStyle({ opacity: Math.max(0, Math.min(100, value)) / 100 });
                    }
                  }}
                  className="w-full rounded-md border border-black/10 dark:border-white/15 bg-white dark:bg-[#1C1C1F] px-2 py-1.5 text-xs"
                />
              </div>
            )}
          </div>

          <div className="w-px h-5 bg-black/10 dark:bg-white/10 mx-0.5 hidden sm:block" />

          {/* Actions */}
          <button
            type="button"
            aria-label="Dupliquer (Ctrl+D)"
            title="Dupliquer (Ctrl+D)"
            onClick={onDuplicateSelected}
            className={`${toolBtnBase} ${toolBtnIdle}`}
          >
            <Copy className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Mettre au premier plan"
            title="Mettre au premier plan"
            onClick={onBringToFront}
            className={`${toolBtnBase} ${toolBtnIdle} hidden sm:flex`}
          >
            <ArrowUpToLine className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Mettre à l'arrière-plan"
            title="Mettre à l'arrière-plan"
            onClick={onSendToBack}
            className={`${toolBtnBase} ${toolBtnIdle} hidden sm:flex`}
          >
            <ArrowDownToLine className="w-4 h-4" />
          </button>

          <button
            type="button"
            aria-label="Supprimer la sélection"
            title="Supprimer (Suppr)"
            onClick={onDeleteSelected}
            className={`${toolBtnBase} text-red-500 hover:bg-red-500/10`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 6. Barre inférieure droite */}
      <div className="fixed bottom-2 right-2 sm:bottom-4 sm:right-4 z-20 flex items-center gap-2">
        {updateAvailable && (
          <button
            type="button"
            onClick={onApplyUpdate}
            className="koboyo-toolbar px-3 h-10 sm:h-11 flex items-center gap-2 text-xs font-medium text-[#2563EB] dark:text-[#4DABF7] hover:opacity-90"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Mettre à jour</span>
          </button>
        )}

        <div className="koboyo-toolbar p-1 sm:p-1.5">
          <button
            type="button"
            aria-label="Raccourcis clavier"
            title="Raccourcis clavier (?)"
            onClick={onOpenShortcuts}
            className={`${toolBtnBase} ${toolBtnIdle}`}
          >
            <HelpCircle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {embedDialogOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Intégrer un contenu web"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-xs p-4"
          onClick={() => setEmbedDialogOpen(false)}
        >
          <form
            className="koboyo-toolbar w-full max-w-md p-5 space-y-4"
            onClick={(event) => event.stopPropagation()}
            onSubmit={(event) => {
              event.preventDefault();
              const safeUrl = getSafeExternalUrl(embedUrl);
              if (!safeUrl) {
                setEmbedError('Saisis une adresse HTTP ou HTTPS valide.');
                return;
              }
              onCreateEmbed(safeUrl);
              setEmbedUrl('');
              setEmbedError('');
              setEmbedDialogOpen(false);
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold">Intégrer un contenu web</h3>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setEmbedDialogOpen(false)}
                className="koboyo-btn p-1 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block text-xs font-medium">
              Adresse URL
              <input
                type="url"
                autoFocus
                required
                value={embedUrl}
                onChange={(event) => {
                  setEmbedUrl(event.target.value);
                  setEmbedError('');
                }}
                placeholder="https://www.youtube.com/watch?v=…"
                className="mt-1.5 w-full rounded-lg border border-black/10 dark:border-white/15 bg-white dark:bg-[#1C1C1F] px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#4DA1FF]"
              />
            </label>
            {embedError && <p role="alert" className="text-xs text-red-500">{embedError}</p>}
            <p className="text-xs leading-relaxed opacity-65">
              YouTube, Google Maps et les pages qui autorisent l’intégration peuvent être affichés dans le canevas. Le contenu nécessite une connexion Internet et certains sites bloquent les iframes.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEmbedDialogOpen(false)}
                className="koboyo-btn px-3 py-2 text-xs hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              >
                Annuler
              </button>
              <button
                type="submit"
                className="koboyo-btn px-3 py-2 text-xs font-medium bg-[#4DA1FF] text-white hover:opacity-90"
              >
                Ajouter au canevas
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Guide Installation iOS Safari */}
      {iosGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Installer Yekola sur iOS"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 backdrop-blur-xs p-4"
          onClick={() => setIosGuideOpen(false)}
        >
          <div
            className="koboyo-toolbar w-full max-w-sm p-5 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Installer sur iPhone / iPad</h3>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setIosGuideOpen(false)}
                className="koboyo-btn p-1 hover:bg-black/[0.06] dark:hover:bg-white/[0.08]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed opacity-85">
              1. Touchez le bouton <strong>Partager</strong> dans la barre Safari.
              <br />
              2. Faites défiler et choisissez <strong>Sur l&apos;écran d&apos;accueil</strong>.
              <br />
              3. Confirmez avec <strong>Ajouter</strong> pour utiliser Yekola hors ligne.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
