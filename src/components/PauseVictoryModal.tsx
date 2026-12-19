import React from 'react';
import { Play, RotateCcw, Home, Wrench, ArrowRight, Share2, Trophy } from 'lucide-react';
import { formatTimeMs, RoomState } from '../game/types';

interface PauseModalProps {
  levelTitle: string;
  isCustomEditingTest: boolean;
  onResume: () => void;
  onRestart: () => void;
  onEdit: () => void;
  onHome: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  levelTitle,
  isCustomEditingTest,
  onResume,
  onRestart,
  onEdit,
  onHome,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/70 p-4">
    <div className="w-full max-w-sm bg-[#0f172a] border border-slate-700/80 rounded-2xl p-6 space-y-5 text-center">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-100">Paused</h2>
        <p className="text-xs text-slate-400 mt-1">{levelTitle}</p>
      </div>
      <div className="space-y-2">
        <button
          type="button"
          onClick={onResume}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>Resume</span>
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-sm cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Restart</span>
        </button>
        {isCustomEditingTest && (
          <button
            type="button"
            onClick={onEdit}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-sm cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>Back to Editor</span>
          </button>
        )}
        <button
          type="button"
          onClick={onHome}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700/70 text-slate-300 font-semibold text-sm cursor-pointer"
        >
          <Home className="w-4 h-4" />
          <span>Main Menu</span>
        </button>
      </div>
    </div>
  </div>
);

interface VictoryModalProps {
  levelTitle: string;
  summary: {
    elapsedMs: number;
    gems: number;
    totalGems: number;
    stars: number;
    totalStars: number;
    deaths: number;
  };
  bestTimeMs?: number;
  hasNextLevel: boolean;
  isCustomEditingTest: boolean;
  room: RoomState | null;
  onNext: () => void;
  onReplay: () => void;
  onEdit: () => void;
  onShare: () => void;
  onHome: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({
  levelTitle,
  summary,
  bestTimeMs,
  hasNextLevel,
  isCustomEditingTest,
  room,
  onNext,
  onReplay,
  onEdit,
  onShare,
  onHome,
}) => {
  const sortedPlayers = room
    ? [...room.players].sort((a, b) => {
        if (a.finished && !b.finished) return -1;
        if (!a.finished && b.finished) return 1;
        if (a.finished && b.finished) return (a.finishTimeMs ?? 0) - (b.finishTimeMs ?? 0);
        return b.gems - a.gems;
      })
    : [];

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-md bg-[#0f172a] border border-amber-400/40 rounded-2xl p-6 space-y-5">
        <div className="text-center space-y-1">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-400/15 text-amber-300 mb-1">
            <Trophy className="w-6 h-6" />
          </div>
          <h2 className="font-display text-2xl font-bold text-slate-100">Course Cleared</h2>
          <p className="text-xs text-slate-400">{levelTitle}</p>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center bg-slate-900 rounded-xl p-3.5 border border-slate-800">
          <div>
            <div className="text-[11px] text-slate-400">Time</div>
            <div className="font-mono-num text-base font-bold text-amber-300">
              {formatTimeMs(summary.elapsedMs)}
            </div>
            {bestTimeMs && (
              <div className="font-mono-num text-[10px] text-slate-500">
                Best {formatTimeMs(bestTimeMs)}
              </div>
            )}
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Gems</div>
            <div className="font-mono-num text-base font-bold text-sky-300">
              {summary.gems}/{summary.totalGems}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-slate-400">Stars</div>
            <div className="font-mono-num text-base font-bold text-yellow-300">
              {summary.stars}/{summary.totalStars}
            </div>
          </div>
        </div>

        {room && room.players.length > 1 && (
          <div className="space-y-1.5 bg-slate-900/70 border border-slate-800 rounded-xl p-3">
            <div className="text-xs font-semibold text-slate-300">Race Standings</div>
            {sortedPlayers.map((p, idx) => (
              <div key={p.id} className="flex items-center justify-between text-xs">
                <span className="text-slate-200">
                  {idx + 1}. {p.name}
                </span>
                <span className="font-mono-num text-amber-300">
                  {p.finished ? formatTimeMs(p.finishTimeMs) : 'Racing...'}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="space-y-2">
          {hasNextLevel && (
            <button
              type="button"
              onClick={onNext}
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm cursor-pointer"
            >
              <span>Next Course</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onReplay}
              className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Play Again</span>
            </button>
            {isCustomEditingTest ? (
              <button
                type="button"
                onClick={onEdit}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 font-semibold text-xs cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Back to Editor</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onShare}
                className="flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-sky-300 font-semibold text-xs cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                <span>Share</span>
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={onHome}
            className="w-full py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-100 cursor-pointer"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
