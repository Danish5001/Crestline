import React from 'react';
import {
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Wrench,
  Users,
  Palette,
  ZoomIn,
  ZoomOut,
  KeyRound,
  Flag,
  Zap,
} from 'lucide-react';
import { formatTimeMs, HudSnapshot, RoomState } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  levelTitle: string;
  isCustomEditingTest: boolean;
  muted: boolean;
  isFullscreen: boolean;
  room: RoomState | null;
  countdownSec: number | null;
  onPause: () => void;
  onRestart: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onReturnToEditor: () => void;
  onOpenMultiplayer: () => void;
  onOpenSkins: () => void;
  onZoomChange: (delta: number) => void;
  onTouch: (key: 'left' | 'right' | 'jump' | 'dash', active: boolean) => void;
}

export const GameHud: React.FC<GameHudProps> = ({
  hud,
  levelTitle,
  isCustomEditingTest,
  muted,
  isFullscreen,
  room,
  countdownSec,
  onPause,
  onRestart,
  onToggleMute,
  onToggleFullscreen,
  onReturnToEditor,
  onOpenMultiplayer,
  onOpenSkins,
  onZoomChange,
  onTouch,
}) => {
  return (
    <div className="absolute inset-0 z-10 pointer-events-none flex flex-col justify-between p-3.5 md:p-5">
      {/* Top Perimeter Status Clusters — zero pill capsules, low occlusion */}
      <div className="flex items-start justify-between gap-3">
        {/* Left: Run metrics */}
        <div className="bg-[#0d1526]/82 border border-slate-700/60 rounded-lg px-3.5 py-2 flex items-center gap-4 text-slate-100">
          <div className="hidden sm:block text-xs font-semibold text-slate-200 max-w-[150px] truncate">
            {levelTitle}
          </div>

          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path d="M10 2 L18 10 L10 18 L2 10 Z" fill="#38bdf8" stroke="#0c4a6e" strokeWidth="1.6" />
              <path d="M10 4 L14 9 L10 11 L6 9 Z" fill="#bae6fd" />
            </svg>
            <span className="font-mono-num">{hud.gems}/{hud.totalGems}</span>
          </div>

          <div className="flex items-center gap-1.5 text-sm font-semibold">
            <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0" aria-hidden="true">
              <path
                d="M10 1.8 L12.5 7 L18.2 7.8 L14 11.7 L15 17.4 L10 14.7 L5 17.4 L6 11.7 L1.8 7.8 L7.5 7 Z"
                fill="#fbbf24"
                stroke="#92400e"
                strokeWidth="1.3"
              />
            </svg>
            <span className="font-mono-num">{hud.stars}/{hud.totalStars}</span>
          </div>

          <div className="font-mono-num text-sm font-semibold text-amber-200 min-w-[66px]">
            {formatTimeMs(hud.elapsedMs)}
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-slate-300 border-l border-slate-700 pl-3">
            <span className={`flex items-center gap-1 ${hud.dashReady ? 'text-sky-300' : 'text-slate-500'}`}>
              <Zap className="w-3.5 h-3.5" />
              <span>{hud.dashReady ? 'Dash' : 'Cooling'}</span>
            </span>
            {hud.hasKey && (
              <span className="flex items-center gap-1 text-amber-300">
                <KeyRound className="w-3.5 h-3.5" />
                <span>Key</span>
              </span>
            )}
            {hud.checkpointActive && (
              <span className="flex items-center gap-1 text-emerald-300">
                <Flag className="w-3.5 h-3.5" />
                <span>Saved</span>
              </span>
            )}
          </div>
        </div>

        {/* Right: Quick actions */}
        <div className="flex items-center gap-1.5 pointer-events-auto">
          {isCustomEditingTest && (
            <button
              type="button"
              onClick={onReturnToEditor}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
            >
              <Wrench className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
          )}

          {room && (
            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1526]/85 border border-amber-400/50 text-amber-300 text-xs font-semibold hover:bg-[#16233d] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Users className="w-3.5 h-3.5" />
              <span className="font-mono-num">{room.code}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-num">{room.players.length}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenSkins}
            aria-label="Character skins"
            title="Skins"
            className="p-2 rounded-lg bg-[#0d1526]/82 border border-slate-700/60 text-slate-200 hover:bg-[#182540] transition-colors cursor-pointer"
          >
            <Palette className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onZoomChange(-0.15)}
            aria-label="Zoom out"
            title="Wide view"
            className="hidden sm:flex p-2 rounded-lg bg-[#0d1526]/82 border border-slate-700/60 text-slate-200 hover:bg-[#182540] transition-colors cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onZoomChange(0.15)}
            aria-label="Zoom in"
            title="Zoom in"
            className="hidden sm:flex p-2 rounded-lg bg-[#0d1526]/82 border border-slate-700/60 text-slate-200 hover:bg-[#182540] transition-colors cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onRestart}
            aria-label="Restart level"
            title="Restart (R)"
            className="p-2 rounded-lg bg-[#0d1526]/82 border border-slate-700/60 text-slate-200 hover:bg-[#182540] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2 rounded-lg bg-[#0d1526]/82 border border-slate-700/60 text-slate-200 hover:bg-[#182540] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen HD view'}
            title="Fullscreen"
            className="p-2 rounded-lg bg-[#0d1526]/82 border border-slate-700/60 text-slate-200 hover:bg-[#182540] transition-colors cursor-pointer"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause"
            title="Pause (Esc)"
            className="p-2 rounded-lg bg-[#0d1526]/82 border border-slate-700/60 text-slate-200 hover:bg-[#182540] transition-colors cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Live race countdown */}
      {countdownSec !== null && countdownSec > 0 && (
        <div className="flex items-center justify-center my-auto">
          <div className="font-display font-extrabold text-8xl text-amber-300 drop-shadow-[0_6px_24px_rgba(0,0,0,0.8)] font-mono-num">
            {countdownSec}
          </div>
        </div>
      )}

      {/* Subtle room race roster in bottom-left */}
      <div className="flex items-end justify-between gap-4">
        {room && room.players.length > 1 ? (
          <div className="bg-[#0d1526]/78 border border-slate-700/60 rounded-lg px-3 py-2 text-xs space-y-1 max-w-[230px]">
            <div className="text-slate-400 font-semibold">Live Players · {room.players.length}</div>
            {room.players.slice(0, 5).map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3">
                <span className="text-slate-100 truncate">{p.name}</span>
                <span className="font-mono-num text-amber-300">
                  {p.finished ? formatTimeMs(p.finishTimeMs) : `${p.gems}g`}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="hidden md:block text-xs text-slate-200/80 drop-shadow-[0_1px_5px_rgba(0,0,0,0.85)]">
            A/D Move · Space Jump · Shift Dash · R Restart
          </div>
        )}

        {/* Touch controls visible only on narrow/touch viewports */}
        <div className="flex md:hidden items-center justify-between w-full gap-3 pointer-events-auto">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => onTouch('left', true)}
              onPointerUp={() => onTouch('left', false)}
              onPointerLeave={() => onTouch('left', false)}
              className="w-14 h-14 rounded-xl bg-[#0d1526]/80 border border-slate-600/70 text-slate-100 font-bold text-xl active:bg-slate-700"
            >
              ‹
            </button>
            <button
              type="button"
              onPointerDown={() => onTouch('right', true)}
              onPointerUp={() => onTouch('right', false)}
              onPointerLeave={() => onTouch('right', false)}
              className="w-14 h-14 rounded-xl bg-[#0d1526]/80 border border-slate-600/70 text-slate-100 font-bold text-xl active:bg-slate-700"
            >
              ›
            </button>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onPointerDown={() => onTouch('dash', true)}
              onPointerUp={() => onTouch('dash', false)}
              className="w-14 h-14 rounded-xl bg-sky-500/85 border border-sky-300/60 text-slate-950 font-bold text-xs active:bg-sky-400"
            >
              Dash
            </button>
            <button
              type="button"
              onPointerDown={() => onTouch('jump', true)}
              onPointerUp={() => onTouch('jump', false)}
              onPointerLeave={() => onTouch('jump', false)}
              className="w-16 h-14 rounded-xl bg-amber-400/90 border border-amber-200/70 text-slate-950 font-bold text-sm active:bg-amber-300"
            >
              Jump
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
