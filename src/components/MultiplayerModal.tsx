import React, { useEffect, useState } from 'react';
import { X, Users, Copy, Check, Play, LogOut, RefreshCw, Wrench } from 'lucide-react';
import { formatTimeMs, LevelData, RoomMode, RoomState, RoomSummary } from '../game/types';

interface MultiplayerModalProps {
  room: RoomState | null;
  playerId: string | null;
  connected: boolean;
  displayName: string;
  currentLevel: LevelData;
  availableLevels: LevelData[];
  mpError: string | null;
  onDisplayNameChange: (name: string) => void;
  onCreateRoom: (mode: RoomMode, isPublic: boolean) => void;
  onJoinRoom: (code: string) => void;
  onLeaveRoom: () => void;
  onStartRace: () => void;
  onResetLobby: () => void;
  onChangeMode: (mode: RoomMode) => void;
  onSelectRoomLevel: (level: LevelData) => void;
  onOpenCoopEditor: () => void;
  onCopyInvite: (code: string) => void;
  onClose: () => void;
}

export const MultiplayerModal: React.FC<MultiplayerModalProps> = ({
  room,
  playerId,
  connected,
  displayName,
  currentLevel,
  availableLevels,
  mpError,
  onDisplayNameChange,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onStartRace,
  onResetLobby,
  onChangeMode,
  onSelectRoomLevel,
  onOpenCoopEditor,
  onCopyInvite,
  onClose,
}) => {
  const [joinCode, setJoinCode] = useState('');
  const [modePick, setModePick] = useState<RoomMode>('race');
  const [isPublic, setIsPublic] = useState(true);
  const [publicRooms, setPublicRooms] = useState<RoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [copied, setCopied] = useState(false);

  const isHost = Boolean(room && playerId && room.hostId === playerId);

  const fetchRooms = async () => {
    setLoadingRooms(true);
    try {
      const res = await fetch('/api/rooms');
      if (res.ok) {
        const data = (await res.json()) as { rooms: RoomSummary[] };
        setPublicRooms(data.rooms || []);
      }
    } catch {
      // ignore
    } finally {
      setLoadingRooms(false);
    }
  };

  useEffect(() => {
    if (!room) {
      void fetchRooms();
    }
  }, [room]);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="w-full max-w-2xl max-h-[88vh] bg-[#0f172a] border border-slate-700/80 rounded-2xl overflow-hidden flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-100">Multiplayer Rooms</h2>
            <p className="text-xs text-slate-400">
              {connected ? 'Connected to live game server' : 'Connecting to server...'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {mpError && (
            <div className="px-3.5 py-2.5 rounded-lg bg-rose-950/70 border border-rose-500/50 text-rose-200 text-xs">
              {mpError}
            </div>
          )}

          {!room ? (
            <>
              {/* Name */}
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">Display Name</label>
                <input
                  type="text"
                  maxLength={20}
                  value={displayName}
                  onChange={(e) => onDisplayNameChange(e.target.value)}
                  placeholder="Runner"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Create Room */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3">
                  <h3 className="font-display font-bold text-base text-slate-100">Host a Room</h3>
                  <div className="text-xs text-slate-400">Course: <span className="text-slate-200">{currentLevel.title}</span></div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => setModePick('race')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        modePick === 'race' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Live Race
                    </button>
                    <button
                      type="button"
                      onClick={() => setModePick('coop_edit')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        modePick === 'coop_edit' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Co-op Build
                    </button>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPublic}
                      onChange={(e) => setIsPublic(e.target.checked)}
                      className="rounded border-slate-600"
                    />
                    <span>List in public lobby</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => onCreateRoom(modePick, isPublic)}
                    className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold cursor-pointer"
                  >
                    Create Room
                  </button>
                </div>

                {/* Join by Code */}
                <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 space-y-3 flex flex-col">
                  <h3 className="font-display font-bold text-base text-slate-100">Join with Code</h3>
                  <p className="text-xs text-slate-400">Enter a 6-letter room code from a friend.</p>
                  <input
                    type="text"
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="ABC123"
                    className="bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-center font-mono-num text-lg font-bold tracking-widest text-amber-300 focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={joinCode.trim().length < 4}
                    onClick={() => onJoinRoom(joinCode)}
                    className="mt-auto w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-slate-950 text-sm font-bold cursor-pointer"
                  >
                    Join Room
                  </button>
                </div>
              </div>

              {/* Active Public Rooms */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-slate-300">Open Public Rooms</h3>
                  <button
                    type="button"
                    onClick={() => void fetchRooms()}
                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loadingRooms ? 'animate-spin' : ''}`} />
                    <span>Refresh</span>
                  </button>
                </div>
                {publicRooms.length === 0 ? (
                  <div className="text-xs text-slate-500 py-6 text-center bg-slate-900/50 rounded-xl border border-slate-800/80">
                    No open rooms right now. Create one and share the link!
                  </div>
                ) : (
                  <div className="space-y-2">
                    {publicRooms.map((r) => (
                      <div
                        key={r.code}
                        className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-900 border border-slate-800"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-100 truncate">
                            {r.levelTitle}
                          </div>
                          <div className="text-xs text-slate-400 flex items-center gap-1.5">
                            <span className="font-mono-num text-amber-300">{r.code}</span>
                            <span aria-hidden="true">·</span>
                            <span>{r.mode === 'coop_edit' ? 'Co-op Build' : 'Race'}</span>
                            <span aria-hidden="true">·</span>
                            <span>Host {r.hostName}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-mono-num text-slate-300">
                            {r.playerCount}/{r.maxPlayers}
                          </span>
                          <button
                            type="button"
                            onClick={() => onJoinRoom(r.code)}
                            className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
                          >
                            Join
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            /* Active Room Lobby */
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-slate-900 border border-slate-800">
                <div>
                  <div className="text-xs text-slate-400">Room Code</div>
                  <div className="font-mono-num text-3xl font-bold text-amber-300 tracking-wider">
                    {room.code}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onCopyInvite(room.code);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-semibold cursor-pointer"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Invite'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={onLeaveRoom}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-rose-900/70 text-slate-300 hover:text-rose-200 text-xs font-semibold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Leave</span>
                  </button>
                </div>
              </div>

              {/* Host controls */}
              {isHost && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs text-slate-400">Room Course</label>
                    <select
                      value={room.level.id}
                      onChange={(e) => {
                        const found = availableLevels.find((l) => l.id === e.target.value);
                        if (found) onSelectRoomLevel(found);
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-slate-100 cursor-pointer"
                    >
                      {!availableLevels.some((l) => l.id === room.level.id) && (
                        <option value={room.level.id}>{room.level.title} (Current)</option>
                      )}
                      {availableLevels.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.title} ({l.difficulty})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs text-slate-400">Room Mode</label>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onChangeMode('race')}
                        className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          room.mode === 'race' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        Race
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeMode('coop_edit')}
                        className={`flex-1 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                          room.mode === 'coop_edit' ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        Co-op Build
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Roster */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
                  <Users className="w-4 h-4 text-amber-300" />
                  <span>Players ({room.players.length}/12)</span>
                </div>
                <div className="space-y-1.5">
                  {room.players.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-4 h-4 rounded-sm border border-slate-600"
                          style={{ backgroundColor: p.skin.primaryColor }}
                        />
                        <span className="text-sm font-semibold text-slate-100">{p.name}</span>
                        {p.id === room.hostId && (
                          <span className="text-[11px] text-amber-300">Host</span>
                        )}
                        {p.id === playerId && (
                          <span className="text-[11px] text-sky-300">You</span>
                        )}
                      </div>
                      <div className="text-xs font-mono-num text-slate-300">
                        {p.finished ? `Finished ${formatTimeMs(p.finishTimeMs)}` : `${p.gems} gems · ${p.stars}★`}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action bar */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800">
                {room.mode === 'coop_edit' && (
                  <button
                    type="button"
                    onClick={onOpenCoopEditor}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-white text-sm font-bold cursor-pointer"
                  >
                    <Wrench className="w-4 h-4" />
                    <span>Open Co-op Editor</span>
                  </button>
                )}
                {isHost && room.mode === 'race' && (
                  <>
                    {room.phase === 'finished' && (
                      <button
                        type="button"
                        onClick={onResetLobby}
                        className="px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-sm font-semibold cursor-pointer"
                      >
                        Reset Lobby
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onStartRace}
                      className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold cursor-pointer"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      <span>Start Race</span>
                    </button>
                  </>
                )}
                {!isHost && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold cursor-pointer"
                  >
                    Play Now
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
