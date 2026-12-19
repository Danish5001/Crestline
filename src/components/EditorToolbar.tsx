import React, { useState } from 'react';
import {
  Play,
  Undo2,
  Redo2,
  Brush,
  Eraser,
  Square,
  PaintBucket,
  Pipette,
  Share2,
  CloudUpload,
  FolderOpen,
  ArrowLeft,
  Save,
  Trash2,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { THEMES, TILE_CATALOG } from '../game/constants';
import { EditorTool, LevelData, LevelDifficulty, LevelTheme, RoomState, TileChar } from '../game/types';

interface EditorToolbarProps {
  level: LevelData;
  tool: EditorTool;
  selectedTile: TileChar;
  canUndo: boolean;
  canRedo: boolean;
  zoom: number;
  room: RoomState | null;
  onToolChange: (tool: EditorTool) => void;
  onTileChange: (tile: TileChar) => void;
  onUndo: () => void;
  onRedo: () => void;
  onMetaChange: (meta: Partial<Pick<LevelData, 'title' | 'theme' | 'difficulty'>>) => void;
  onResize: (width: number, height: number) => void;
  onZoomChange: (delta: number) => void;
  onClear: () => void;
  onTestPlay: () => void;
  onSaveLocal: () => void;
  onOpenPublish: () => void;
  onOpenShare: () => void;
  onOpenBrowser: () => void;
  onOpenMultiplayer: () => void;
  onBackToTitle: () => void;
}

const TILE_SWATCH: Record<string, string> = {
  G: 'bg-emerald-500 border-emerald-300',
  '#': 'bg-stone-500 border-stone-400',
  B: 'bg-amber-700 border-amber-500',
  I: 'bg-sky-300 border-sky-100',
  P: 'bg-amber-900 border-amber-700',
  '=': 'bg-yellow-700 border-yellow-500',
  C: 'bg-orange-800 border-orange-500',
  S: 'bg-amber-400 border-yellow-200',
  H: 'bg-amber-500 border-amber-200',
  V: 'bg-amber-600 border-amber-200',
  R: 'bg-sky-500 border-sky-200',
  Q: 'bg-cyan-500 border-cyan-200',
  o: 'bg-sky-400 border-sky-100',
  '*': 'bg-yellow-400 border-yellow-100',
  k: 'bg-amber-300 border-yellow-100',
  D: 'bg-slate-600 border-amber-400',
  '^': 'bg-slate-300 border-slate-500',
  v: 'bg-slate-400 border-slate-600',
  e: 'bg-rose-600 border-rose-300',
  O: 'bg-red-600 border-slate-200',
  L: 'bg-orange-600 border-yellow-300',
  '@': 'bg-emerald-400 border-emerald-100',
  K: 'bg-teal-400 border-teal-100',
  E: 'bg-indigo-400 border-amber-300',
};

const CATEGORIES: { id: 'all' | 'terrain' | 'mech' | 'items' | 'hazards' | 'flow'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'terrain', label: 'Terrain' },
  { id: 'mech', label: 'Mechanics' },
  { id: 'items', label: 'Items' },
  { id: 'hazards', label: 'Hazards' },
  { id: 'flow', label: 'Flow' },
];

export const EditorToolbar: React.FC<EditorToolbarProps> = ({
  level,
  tool,
  selectedTile,
  canUndo,
  canRedo,
  zoom,
  room,
  onToolChange,
  onTileChange,
  onUndo,
  onRedo,
  onMetaChange,
  onResize,
  onZoomChange,
  onClear,
  onTestPlay,
  onSaveLocal,
  onOpenPublish,
  onOpenShare,
  onOpenBrowser,
  onOpenMultiplayer,
  onBackToTitle,
}) => {
  const [cat, setCat] = useState<'all' | 'terrain' | 'mech' | 'items' | 'hazards' | 'flow'>('all');
  const visibleTiles = cat === 'all' ? TILE_CATALOG : TILE_CATALOG.filter((t) => t.category === cat);

  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-3">
      {/* Top editor bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0d1526]/92 border border-slate-700/80 rounded-xl px-3 py-2 pointer-events-auto">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToTitle}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Menu</span>
          </button>

          <input
            type="text"
            value={level.title}
            maxLength={48}
            onChange={(e) => onMetaChange({ title: e.target.value })}
            placeholder="Level title"
            className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-slate-100 w-36 sm:w-48 focus:outline-none focus:border-amber-400"
          />

          <select
            value={level.theme}
            onChange={(e) => onMetaChange({ theme: e.target.value as LevelTheme })}
            className="bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            {(Object.keys(THEMES) as LevelTheme[]).map((t) => (
              <option key={t} value={t}>
                {THEMES[t].label}
              </option>
            ))}
          </select>

          <select
            value={level.difficulty}
            onChange={(e) => onMetaChange({ difficulty: e.target.value as LevelDifficulty })}
            className="hidden sm:block bg-slate-900 border border-slate-700 rounded-lg px-2 py-1.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-400 cursor-pointer"
          >
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <div className="hidden lg:flex items-center gap-1 text-xs text-slate-400 font-mono-num pl-1">
            <span>{level.width}×{level.height}</span>
            <button
              type="button"
              onClick={() => onResize(level.width + 16, level.height)}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
              title="Extend width +16"
            >
              +W
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {room && (
            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-950 border border-indigo-400/50 text-indigo-200 text-xs font-semibold hover:bg-indigo-900 cursor-pointer whitespace-nowrap"
              title="Live collaborative room"
            >
              <Users className="w-3.5 h-3.5" />
              <span className="font-mono-num">{room.code}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Y)"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200 cursor-pointer"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onZoomChange(-0.12)}
            title="Zoom out"
            className="hidden sm:flex p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="hidden md:inline font-mono-num text-[11px] text-slate-400 w-9 text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => onZoomChange(0.12)}
            title="Zoom in"
            className="hidden sm:flex p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenBrowser}
            title="Open level"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <FolderOpen className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onSaveLocal}
            title="Save draft locally"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <Save className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenShare}
            title="Copy share code/link"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onClear}
            title="Reset blank canvas"
            className="hidden sm:flex p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenPublish}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            <span>Publish</span>
          </button>

          <button
            type="button"
            onClick={onTestPlay}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Test Play</span>
          </button>
        </div>
      </div>

      {/* Bottom docked tile & tool palette */}
      <div className="bg-[#0d1526]/92 border border-slate-700/80 rounded-xl px-3 py-2.5 pointer-events-auto flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Tools */}
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'brush', label: 'Paint', icon: Brush },
                { id: 'rect', label: 'Box', icon: Square },
                { id: 'fill', label: 'Fill', icon: PaintBucket },
                { id: 'erase', label: 'Erase', icon: Eraser },
                { id: 'pick', label: 'Pick', icon: Pipette },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onToolChange(t.id)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                    tool === t.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-slate-800/90 text-slate-200 hover:bg-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.label}</span>
                </button>
              );
            })}
          </div>

          {/* Category tabs */}
          <div className="flex items-center gap-1 overflow-x-auto">
            {CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCat(c.id)}
                className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  cat === c.id ? 'bg-slate-700 text-amber-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="hidden lg:block text-[11px] text-slate-400">
            Left-click paint · Right-drag or Space+drag pan · Scroll zoom
          </div>
        </div>

        {/* Tile swatches */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {visibleTiles.map((tile) => {
            const active = selectedTile === tile.char && tool !== 'erase';
            return (
              <button
                key={tile.char}
                type="button"
                onClick={() => {
                  onTileChange(tile.char);
                  if (tool === 'erase' || tool === 'pick') onToolChange('brush');
                }}
                className={`shrink-0 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-700 border-amber-400 text-amber-200'
                    : 'bg-slate-900/80 border-slate-700/70 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <span className={`w-3.5 h-3.5 rounded-sm border ${TILE_SWATCH[tile.char] || 'bg-slate-500'}`} />
                <span className="whitespace-nowrap">{tile.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
