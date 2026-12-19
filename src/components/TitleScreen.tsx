import React from 'react';
import { Play, Wrench, Users, Palette, Compass, Maximize2, Minimize2, Volume2, VolumeX, LogIn, LogOut } from 'lucide-react';
import { LevelData } from '../game/types';

interface TitleScreenProps {
  currentLevel: LevelData;
  levels: LevelData[];
  selectedLevelIndex: number;
  userDisplayName: string | null;
  muted: boolean;
  isFullscreen: boolean;
  roomCode: string | null;
  roomPlayerCount: number;
  onSelectLevel: (index: number) => void;
  onPlay: () => void;
  onOpenEditor: () => void;
  onOpenSkins: () => void;
  onOpenLevels: () => void;
  onOpenMultiplayer: () => void;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  currentLevel,
  levels,
  selectedLevelIndex,
  userDisplayName,
  muted,
  isFullscreen,
  roomCode,
  roomPlayerCount,
  onSelectLevel,
  onPlay,
  onOpenEditor,
  onOpenSkins,
  onOpenLevels,
  onOpenMultiplayer,
  onToggleMute,
  onToggleFullscreen,
  onSignIn,
  onSignOut,
}) => {
  return (
    <div className="absolute inset-0 z-10 flex flex-col justify-between p-6 md:p-10 pointer-events-none">
      {/* Top quiet corner utility strip */}
      <div className="flex items-center justify-end gap-2 pointer-events-auto">
        {roomCode && (
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0d1526]/85 border border-amber-400/50 text-amber-300 text-xs font-semibold hover:bg-[#16223b] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="font-mono-num">{roomCode}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-num">{roomPlayerCount}</span>
          </button>
        )}

        {userDisplayName ? (
          <button
            type="button"
            onClick={onSignOut}
            title="Sign out"
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[#0d1526]/80 border border-slate-700/70 text-slate-200 text-xs font-medium hover:bg-[#18243d] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="truncate max-w-[140px]">{userDisplayName}</span>
            <LogOut className="w-3.5 h-3.5 text-slate-400" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0d1526]/80 border border-slate-700/70 text-slate-200 text-xs font-medium hover:bg-[#18243d] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}

        <button
          type="button"
          onClick={onToggleMute}
          aria-label={muted ? 'Unmute audio' : 'Mute audio'}
          className="p-2 rounded-lg bg-[#0d1526]/80 border border-slate-700/70 text-slate-200 hover:bg-[#18243d] transition-colors cursor-pointer"
        >
          {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          className="p-2 rounded-lg bg-[#0d1526]/80 border border-slate-700/70 text-slate-200 hover:bg-[#18243d] transition-colors cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
        </button>
      </div>

      {/* Main Title Lockup over calm left negative space */}
      <div className="max-w-lg space-y-6 pointer-events-auto my-auto">
        <div className="space-y-3">
          {/* Bespoke SVG Title Lockup */}
          <svg
            viewBox="0 0 380 78"
            className="w-[320px] md:w-[390px] h-auto drop-shadow-[0_6px_18px_rgba(0,0,0,0.5)]"
            aria-label="Crestline"
          >
            <defs>
              <linearGradient id="crestGold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#fef3c7" />
                <stop offset="55%" stopColor="#fbbf24" />
                <stop offset="100%" stopColor="#d97706" />
              </linearGradient>
            </defs>
            {/* Mountain crest emblem */}
            <path
              d="M8 58 L28 16 L40 38 L52 10 L70 58 Z"
              fill="url(#crestGold)"
              stroke="#0f172a"
              strokeWidth="3.5"
              strokeLinejoin="round"
            />
            <path d="M22 58 L40 34 L58 58 Z" fill="#0f172a" opacity="0.26" />
            <text
              x="82"
              y="56"
              fill="#f8fafc"
              stroke="#0f172a"
              strokeWidth="5"
              paintOrder="stroke"
              style={{
                fontFamily: 'Outfit, sans-serif',
                fontWeight: 800,
                fontSize: '56px',
                letterSpacing: '-1.5px',
              }}
            >
              Crestline
            </text>
          </svg>

          <p className="text-slate-200 text-sm md:text-base max-w-sm leading-relaxed drop-shadow-[0_2px_8px_rgba(0,0,0,0.65)]">
            {currentLevel.title} · {currentLevel.difficulty.charAt(0).toUpperCase() + currentLevel.difficulty.slice(1)} · {currentLevel.gemCount} gems · {currentLevel.starCount} stars
          </p>
        </div>

        {/* Built-in level selector strip (interactive segmented buttons) */}
        <div className="flex flex-wrap items-center gap-1.5">
          {levels.map((lvl, i) => (
            <button
              key={lvl.id}
              type="button"
              onClick={() => onSelectLevel(i)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                i === selectedLevelIndex
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#0d1526]/75 text-slate-200 border-slate-600/60 hover:bg-[#1a2742]'
              }`}
            >
              {i + 1}. {lvl.title.split(' ')[0]}
            </button>
          ))}
        </div>

        {/* Primary Play CTA + direct feature links */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
          <button
            type="button"
            onClick={onPlay}
            className="flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 active:translate-y-px text-slate-950 font-display font-bold text-lg shadow-[0_8px_24px_rgba(245,158,11,0.35)] transition-all cursor-pointer whitespace-nowrap"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Play</span>
          </button>

          <button
            type="button"
            onClick={onOpenEditor}
            className="flex items-center justify-center gap-2 px-5 py-3.5 rounded-lg bg-[#0d1526]/85 hover:bg-[#182540] border border-slate-600/70 text-slate-100 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
          >
            <Wrench className="w-4 h-4 text-amber-300" />
            <span>Level Editor</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-sm font-semibold text-slate-100 pt-1">
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="flex items-center gap-1.5 hover:text-amber-300 transition-colors cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] whitespace-nowrap"
          >
            <Users className="w-4 h-4" />
            <span>Multiplayer</span>
          </button>
          <button
            type="button"
            onClick={onOpenSkins}
            className="flex items-center gap-1.5 hover:text-amber-300 transition-colors cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] whitespace-nowrap"
          >
            <Palette className="w-4 h-4" />
            <span>Skins</span>
          </button>
          <button
            type="button"
            onClick={onOpenLevels}
            className="flex items-center gap-1.5 hover:text-amber-300 transition-colors cursor-pointer drop-shadow-[0_2px_6px_rgba(0,0,0,0.75)] whitespace-nowrap"
          >
            <Compass className="w-4 h-4" />
            <span>Shared Levels</span>
          </button>
        </div>
      </div>

      {/* Single flat control hint line */}
      <div className="flex items-center justify-between text-xs text-slate-200/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.8)]">
        <span>A/D or Arrows Move · Space Jump · Shift Dash · R Restart · Esc Pause</span>
      </div>
    </div>
  );
};
