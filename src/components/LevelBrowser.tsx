import React, { useState } from 'react';
import { X, Play, Wrench, Heart, Trash2, Copy, Check, Download, Plus, RefreshCw } from 'lucide-react';
import { THEMES } from '../game/constants';
import { decodeLevelCode, encodeLevelCode, LevelData } from '../game/types';

interface LevelBrowserProps {
  builtInLevels: LevelData[];
  communityLevels: LevelData[];
  myLevels: LevelData[];
  localDrafts: LevelData[];
  currentUserId: string | null;
  loading: boolean;
  onRefresh: () => void;
  onPlayLevel: (level: LevelData) => void;
  onEditLevel: (level: LevelData) => void;
  onNewLevel: () => void;
  onLikeLevel: (levelId: string) => void;
  onDeleteCloudLevel: (levelId: string) => void;
  onDeleteDraft: (levelId: string) => void;
  onCopyToast: (msg: string) => void;
  onClose: () => void;
}

export const LevelBrowser: React.FC<LevelBrowserProps> = ({
  builtInLevels,
  communityLevels,
  myLevels,
  localDrafts,
  currentUserId,
  loading,
  onRefresh,
  onPlayLevel,
  onEditLevel,
  onNewLevel,
  onLikeLevel,
  onDeleteCloudLevel,
  onDeleteDraft,
  onCopyToast,
  onClose,
}) => {
  const [tab, setTab] = useState<'community' | 'mine' | 'builtin' | 'import'>('community');
  const [importText, setImportText] = useState('');
  const [importErr, setImportErr] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyCode = async (level: LevelData) => {
    const code = encodeLevelCode(level);
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(level.id);
      onCopyToast('Share code copied to clipboard.');
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      onCopyToast('Copy failed — try opening the level in Editor.');
    }
  };

  const handleImport = () => {
    setImportErr('');
    const raw = importText.trim();
    if (!raw) return;
    // Allow full URL containing ?level=...
    let code = raw;
    try {
      if (raw.includes('level=')) {
        const u = new URL(raw);
        code = u.searchParams.get('level') || raw;
      }
    } catch {
      // treat as raw code
    }
    const decoded = decodeLevelCode(code);
    if (!decoded) {
      setImportErr('Could not decode level code. Make sure it starts with CL1_.');
      return;
    }
    onPlayLevel(decoded);
  };

  const renderCard = (level: LevelData, opts: { canLike?: boolean; canDeleteCloud?: boolean; canDeleteDraft?: boolean }) => {
    const theme = THEMES[level.theme] || THEMES.highlands;
    return (
      <div
        key={level.id}
        className="rounded-xl overflow-hidden bg-slate-900 border border-slate-800 flex flex-col"
      >
        <div
          className="h-24 relative bg-cover bg-center"
          style={{
            backgroundImage: `url(${theme.bgImage})`,
            backgroundColor: theme.skyTop,
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent" />
          <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
            <h3 className="font-display font-bold text-base text-slate-100 truncate">
              {level.title}
            </h3>
            <span className="text-[11px] font-medium text-amber-300 capitalize shrink-0">
              {level.difficulty}
            </span>
          </div>
        </div>
        <div className="p-3 flex flex-col gap-2.5 flex-1">
          <div className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap">
            <span className="text-slate-300">{level.author}</span>
            <span aria-hidden="true">·</span>
            <span>{theme.label}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{level.gemCount} gems</span>
          </div>
          {level.description && (
            <p className="text-xs text-slate-400 line-clamp-2">{level.description}</p>
          )}
          <div className="mt-auto pt-2 flex items-center justify-between gap-1.5 border-t border-slate-800/80">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onPlayLevel(level)}
                className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Play</span>
              </button>
              <button
                type="button"
                onClick={() => onEditLevel(level)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Remix in Editor"
              >
                <Wrench className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => void handleCopyCode(level)}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
                title="Copy share code"
              >
                {copiedId === level.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex items-center gap-1">
              {opts.canLike && (
                <button
                  type="button"
                  onClick={() => onLikeLevel(level.id)}
                  className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-rose-300 cursor-pointer"
                >
                  <Heart className="w-3.5 h-3.5" />
                  <span className="font-mono-num">{level.likesCount || 0}</span>
                </button>
              )}
              {(opts.canDeleteCloud || opts.canDeleteDraft) && (
                <button
                  type="button"
                  onClick={() =>
                    opts.canDeleteCloud ? onDeleteCloudLevel(level.id) : onDeleteDraft(level.id)
                  }
                  className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-400 hover:text-rose-200 cursor-pointer"
                  title="Delete level"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-4xl max-h-[88vh] bg-[#0f172a] border border-slate-700/80 rounded-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-100">Shared Levels</h2>
            <p className="text-xs text-slate-400">Browse community courses, remix drafts, or import a share code.</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onNewLevel}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Level</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-800/80 bg-slate-900/40">
          <div className="flex items-center gap-1">
            {(
              [
                { id: 'community', label: `Community (${communityLevels.length})` },
                { id: 'mine', label: `My Levels (${myLevels.length + localDrafts.length})` },
                { id: 'builtin', label: `Campaign (${builtInLevels.length})` },
                { id: 'import', label: 'Import Code' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  tab === t.id ? 'bg-slate-700 text-amber-300' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'community' && (
            <button
              type="button"
              onClick={onRefresh}
              className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'community' && (
            loading ? (
              <div className="text-center py-12 text-sm text-slate-400">Loading community levels...</div>
            ) : communityLevels.length === 0 ? (
              <div className="text-center py-12 space-y-3">
                <p className="text-sm text-slate-300">No community levels published yet.</p>
                <p className="text-xs text-slate-500">Create a course in the Level Editor and publish the first one.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {communityLevels.map((l) =>
                  renderCard(l, {
                    canLike: true,
                    canDeleteCloud: Boolean(currentUserId && l.ownerId === currentUserId),
                  })
                )}
              </div>
            )
          )}

          {tab === 'mine' && (
            myLevels.length === 0 && localDrafts.length === 0 ? (
              <div className="text-center py-12 space-y-3">
                <p className="text-sm text-slate-300">No saved drafts or published levels yet.</p>
                <button
                  type="button"
                  onClick={onNewLevel}
                  className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  Open Level Editor
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {myLevels.map((l) => renderCard(l, { canLike: true, canDeleteCloud: true }))}
                {localDrafts.map((l) => renderCard(l, { canDeleteDraft: true }))}
              </div>
            )
          )}

          {tab === 'builtin' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {builtInLevels.map((l) => renderCard(l, {}))}
            </div>
          )}

          {tab === 'import' && (
            <div className="max-w-xl mx-auto space-y-4 py-6">
              <p className="text-sm text-slate-300">
                Paste a <span className="font-mono-num text-amber-300">CL1_...</span> share code or a full shared URL to load a custom level immediately.
              </p>
              <textarea
                rows={4}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder="CL1_eyJ0Ijoi..."
                className="w-full bg-slate-900 border border-slate-700 rounded-xl p-3 font-mono-num text-xs text-slate-100 focus:outline-none focus:border-amber-400"
              />
              {importErr && <p className="text-xs text-rose-400">{importErr}</p>}
              <button
                type="button"
                onClick={handleImport}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Load Level</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
