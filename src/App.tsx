import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from './firebase/config';
import {
  deleteCloudLevel,
  deleteCustomSkin,
  loadCommunityLevels,
  loadMyCloudLevels,
  loadPersonalRecords,
  loadSavedSkins,
  loadUserProfile,
  publishLevel,
  saveCustomSkin,
  savePersonalRecord,
  saveUserProfile,
  signInWithGoogle,
  signOutUser,
  toggleLevelLike,
} from './firebase/service';
import { sound } from './game/audio';
import { DEFAULT_SKIN } from './game/constants';
import { PlatformerEngine } from './game/engine';
import { BUILT_IN_LEVELS, cloneLevel } from './game/levels';
import {
  ActiveModal,
  AppScreen,
  createEmptyLevel,
  decodeLevelCode,
  EditorTool,
  HudSnapshot,
  LevelData,
  RoomMode,
  RoomState,
  SavedSkin,
  SkinConfig,
  TileChar,
} from './game/types';
import { mpClient } from './multiplayer/client';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TitleScreen } from './components/TitleScreen';
import { GameHud } from './components/GameHud';
import { EditorToolbar } from './components/EditorToolbar';
import { SkinStudio } from './components/SkinStudio';
import { LevelBrowser } from './components/LevelBrowser';
import { MultiplayerModal } from './components/MultiplayerModal';
import { PublishModal } from './components/PublishModal';
import { PauseModal, VictoryModal } from './components/PauseVictoryModal';

const STORAGE_SKIN_KEY = 'crestline_skin_v1';
const STORAGE_NAME_KEY = 'crestline_name_v1';
const STORAGE_DRAFTS_KEY = 'crestline_drafts_v1';
const STORAGE_SAVED_SKINS_KEY = 'crestline_saved_skins_v1';

const INITIAL_HUD: HudSnapshot = {
  gems: 0,
  totalGems: BUILT_IN_LEVELS[0].gemCount,
  stars: 0,
  totalStars: BUILT_IN_LEVELS[0].starCount,
  elapsedMs: 0,
  deaths: 0,
  hasKey: false,
  dashReady: true,
  checkpointActive: false,
  comboCount: 0,
  zoom: 1,
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function CrestlineApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<PlatformerEngine | null>(null);

  // Navigation & modals
  const [screen, setScreen] = useState<AppScreen>('title');
  const [modal, setModal] = useState<ActiveModal>('none');
  const [isCustomEditingTest, setIsCustomEditingTest] = useState(false);

  // Levels
  const [selectedBuiltInIdx, setSelectedBuiltInIdx] = useState(0);
  const [currentLevel, setCurrentLevel] = useState<LevelData>(() => cloneLevel(BUILT_IN_LEVELS[0]));
  const [communityLevels, setCommunityLevels] = useState<LevelData[]>([]);
  const [myCloudLevels, setMyCloudLevels] = useState<LevelData[]>([]);
  const [localDrafts, setLocalDrafts] = useState<LevelData[]>(() =>
    readLocalJson<LevelData[]>(STORAGE_DRAFTS_KEY, [])
  );
  const [loadingLevels, setLoadingLevels] = useState(false);
  const [personalRecords, setPersonalRecords] = useState<
    Record<string, { bestTimeMs: number; bestStars: number }>
  >({});

  // Auth & Profile
  const [user, setUser] = useState<User | null>(null);
  const [displayName, setDisplayName] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_NAME_KEY) || 'Runner';
    } catch {
      return 'Runner';
    }
  });
  const [activeSkin, setActiveSkin] = useState<SkinConfig>(() =>
    readLocalJson<SkinConfig>(STORAGE_SKIN_KEY, DEFAULT_SKIN)
  );
  const [savedSkins, setSavedSkins] = useState<SavedSkin[]>(() =>
    readLocalJson<SavedSkin[]>(STORAGE_SAVED_SKINS_KEY, [])
  );

  // HUD & Audio & Fullscreen
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState<boolean>(() => sound.isMuted());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [victorySummary, setVictorySummary] = useState<{
    elapsedMs: number;
    gems: number;
    totalGems: number;
    stars: number;
    totalStars: number;
    deaths: number;
  } | null>(null);

  // Editor state
  const [editorTool, setEditorTool] = useState<EditorTool>('brush');
  const [selectedTile, setSelectedTile] = useState<TileChar>('G');
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);

  // Multiplayer state
  const [mpConnected, setMpConnected] = useState(false);
  const [mpPlayerId, setMpPlayerId] = useState<string | null>(null);
  const [room, setRoom] = useState<RoomState | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);
  const [countdownSec, setCountdownSec] = useState<number | null>(null);

  // Toast
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Latest refs for engine callbacks
  const screenRef = useRef(screen);
  const modalRef = useRef(modal);
  const roomRef = useRef(room);
  const userRef = useRef(user);
  const currentLevelRef = useRef(currentLevel);
  screenRef.current = screen;
  modalRef.current = modal;
  roomRef.current = room;
  userRef.current = user;
  currentLevelRef.current = currentLevel;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  // Load community levels helper
  const refreshCommunity = useCallback(async () => {
    setLoadingLevels(true);
    try {
      const list = await loadCommunityLevels(30);
      setCommunityLevels(list);
      if (userRef.current) {
        const mine = await loadMyCloudLevels(userRef.current.uid);
        setMyCloudLevels(mine);
      }
    } catch (err) {
      console.warn('Could not load community levels:', err);
    } finally {
      setLoadingLevels(false);
    }
  }, []);

  // Initialize isolated Canvas 2D engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new PlatformerEngine(canvas, cloneLevel(BUILT_IN_LEVELS[0]), {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onLevelComplete: (summary) => {
        setVictorySummary(summary);
        setModal('victory');
        if (roomRef.current) {
          mpClient.sendFinish(summary.elapsedMs, summary.gems, summary.stars);
        }
        const u = userRef.current;
        const lvl = currentLevelRef.current;
        if (u && lvl) {
          void savePersonalRecord(u.uid, lvl.id, summary.elapsedMs, summary.stars).catch(() => {});
          setPersonalRecords((prev) => {
            const old = prev[lvl.id];
            return {
              ...prev,
              [lvl.id]: {
                bestTimeMs: old ? Math.min(old.bestTimeMs, summary.elapsedMs) : summary.elapsedMs,
                bestStars: old ? Math.max(old.bestStars, summary.stars) : summary.stars,
              },
            };
          });
        }
      },
      onPlayerStateNet: (state) => {
        if (roomRef.current) {
          mpClient.sendPlayerState(state);
        }
      },
      onEditorTileChange: (x, y, tile) => {
        if (roomRef.current && roomRef.current.mode === 'coop_edit') {
          mpClient.sendEditorTile(x, y, tile);
        }
      },
      onEditorLevelChange: (updated) => {
        setCurrentLevel(updated);
      },
      onHistoryChange: (undoOk, redoOk) => {
        setCanUndo(undoOk);
        setCanRedo(redoOk);
      },
      onToolPicked: (tile) => {
        setSelectedTile(tile);
        setEditorTool('brush');
      },
      onPauseRequest: () => {
        if (modalRef.current !== 'none') {
          setModal('none');
          return;
        }
        if (screenRef.current === 'playing') {
          setModal('pause');
        }
      },
    });
    engine.setSkin(activeSkin);
    engineRef.current = engine;

    // Check URL query params for shared level or room invite
    const params = new URLSearchParams(window.location.search);
    const sharedCode = params.get('level');
    if (sharedCode) {
      const decoded = decodeLevelCode(sharedCode);
      if (decoded) {
        setCurrentLevel(decoded);
        engine.loadLevel(decoded);
        engine.setMode('play');
        setScreen('playing');
        showToast(`Loaded shared level: ${decoded.title}`);
      }
    }
    const roomParam = params.get('room');
    if (roomParam) {
      mpClient.connect();
      setModal('multiplayer');
      setTimeout(() => {
        mpClient.joinRoom(roomParam, displayName, activeSkin);
      }, 450);
    }

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Freeze engine while modal is open in play mode
  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setFrozen(screen === 'playing' && (modal !== 'none' || countdownSec !== null));
  }, [modal, screen, countdownSec]);

  // Keep engine skin synced
  useEffect(() => {
    engineRef.current?.setSkin(activeSkin);
    try {
      localStorage.setItem(STORAGE_SKIN_KEY, JSON.stringify(activeSkin));
    } catch {
      // ignore
    }
  }, [activeSkin]);

  // Persist display name
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NAME_KEY, displayName);
    } catch {
      // ignore
    }
  }, [displayName]);

  // Persist local drafts
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DRAFTS_KEY, JSON.stringify(localDrafts));
    } catch {
      // ignore
    }
  }, [localDrafts]);

  // Persist fullscreen listener
  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  // Enter / Space starts from Title Screen
  useEffect(() => {
    if (screen !== 'title' || modal !== 'none') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'BUTTON')) return;
        e.preventDefault();
        sound.unlock();
        engineRef.current?.setMode('play');
        setScreen('playing');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, modal]);

  // Firebase Auth subscription
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        void (async () => {
          try {
            const prof = await loadUserProfile(nextUser.uid);
            if (prof) {
              setDisplayName(prof.displayName);
              setActiveSkin(prof.activeSkin);
            } else {
              const fallbackName = (nextUser.displayName || 'Runner').slice(0, 20);
              setDisplayName(fallbackName);
              await saveUserProfile(nextUser.uid, fallbackName, activeSkin);
            }
            const [skins, mine, recs] = await Promise.all([
              loadSavedSkins(nextUser.uid),
              loadMyCloudLevels(nextUser.uid),
              loadPersonalRecords(nextUser.uid),
            ]);
            setSavedSkins(skins);
            setMyCloudLevels(mine);
            setPersonalRecords(recs);
          } catch (err) {
            console.warn('Profile sync warning:', err);
          }
        })();
      }
    });
    void refreshCommunity();
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // WebSocket Multiplayer subscription
  useEffect(() => {
    mpClient.connect();
    const unsub = mpClient.subscribe((ev) => {
      if (ev.type === 'connected') {
        setMpConnected(true);
        setMpPlayerId(ev.playerId);
      } else if (ev.type === 'disconnected') {
        setMpConnected(false);
      } else if (ev.type === 'error') {
        setMpError(ev.message);
        showToast(ev.message);
      } else if (ev.type === 'room:joined') {
        setMpError(null);
        setMpPlayerId(ev.youId);
        setRoom(ev.room);
        setCurrentLevel(ev.room.level);
        engineRef.current?.loadLevel(ev.room.level);
        engineRef.current?.setRemotePlayers(ev.room.players, ev.youId);
        if (ev.room.mode === 'coop_edit') {
          showToast(`Joined co-op build room ${ev.room.code}`);
        } else {
          showToast(`Joined room ${ev.room.code}`);
        }
      } else if (ev.type === 'room:left') {
        setRoom(null);
        engineRef.current?.setRemotePlayers([], null);
        setCountdownSec(null);
      } else if (ev.type === 'room:host') {
        setRoom((prev) => (prev ? { ...prev, hostId: ev.hostId } : prev));
      } else if (ev.type === 'room:mode') {
        setRoom((prev) => (prev ? { ...prev, mode: ev.mode, phase: ev.phase } : prev));
      } else if (ev.type === 'room:phase') {
        setRoom((prev) => (prev ? { ...prev, phase: ev.phase } : prev));
      } else if (ev.type === 'room:level') {
        setCurrentLevel(ev.level);
        engineRef.current?.loadLevel(ev.level);
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                level: ev.level,
                phase: ev.phase,
                players: prev.players.map((p) => ({
                  ...p,
                  finished: false,
                  finishTimeMs: null,
                  gems: 0,
                  stars: 0,
                  deaths: 0,
                })),
              }
            : prev
        );
      } else if (ev.type === 'room:countdown') {
        setModal('none');
        engineRef.current?.setMode('play');
        engineRef.current?.resetRun();
        setScreen('playing');
        setRoom((prev) => (prev ? { ...prev, phase: 'countdown', countdownEndsAt: ev.countdownEndsAt } : prev));
        const tickInterval = window.setInterval(() => {
          const left = Math.ceil((ev.countdownEndsAt - Date.now()) / 1000);
          if (left <= 0) {
            setCountdownSec(null);
            window.clearInterval(tickInterval);
          } else {
            setCountdownSec(left);
            sound.tick(false);
          }
        }, 120);
        setCountdownSec(3);
        sound.tick(false);
      } else if (ev.type === 'room:raceStart') {
        setCountdownSec(null);
        sound.tick(true);
        setRoom((prev) => (prev ? { ...prev, phase: 'racing', raceStartedAt: ev.raceStartedAt } : prev));
        engineRef.current?.setFrozen(false);
      } else if (ev.type === 'player:joined') {
        setRoom((prev) => {
          if (!prev) return prev;
          if (prev.players.some((p) => p.id === ev.player.id)) return prev;
          const players = [...prev.players, ev.player];
          engineRef.current?.setRemotePlayers(players, mpClient.playerId);
          return { ...prev, players };
        });
        showToast(`${ev.player.name} joined the room.`);
      } else if (ev.type === 'player:left') {
        setRoom((prev) => {
          if (!prev) return prev;
          const players = prev.players.filter((p) => p.id !== ev.playerId);
          engineRef.current?.setRemotePlayers(players, mpClient.playerId);
          return { ...prev, players };
        });
      } else if (ev.type === 'player:state') {
        engineRef.current?.updateRemotePlayerState(ev);
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                players: prev.players.map((p) =>
                  p.id === ev.id ? { ...p, gems: ev.gems, stars: ev.stars, deaths: ev.deaths } : p
                ),
              }
            : prev
        );
      } else if (ev.type === 'player:profile') {
        setRoom((prev) => {
          if (!prev) return prev;
          const players = prev.players.map((p) =>
            p.id === ev.id ? { ...p, name: ev.name, skin: ev.skin } : p
          );
          engineRef.current?.setRemotePlayers(players, mpClient.playerId);
          return { ...prev, players };
        });
      } else if (ev.type === 'player:finished') {
        setRoom((prev) =>
          prev
            ? {
                ...prev,
                players: prev.players.map((p) =>
                  p.id === ev.id
                    ? { ...p, finished: true, finishTimeMs: ev.finishTimeMs, gems: ev.gems, stars: ev.stars }
                    : p
                ),
              }
            : prev
        );
        showToast(`${ev.name} finished!`);
      } else if (ev.type === 'editor:tile') {
        engineRef.current?.applyRemoteTile(ev.x, ev.y, ev.tile);
        const updated = engineRef.current?.getLevel();
        if (updated) setCurrentLevel(updated);
      } else if (ev.type === 'editor:meta') {
        engineRef.current?.updateLevelMeta({
          title: ev.title,
          theme: ev.theme,
          difficulty: ev.difficulty,
        });
        setCurrentLevel((prev) => ({
          ...prev,
          title: ev.title,
          theme: ev.theme,
          difficulty: ev.difficulty,
        }));
      }
    });
    return () => {
      unsub();
    };
  }, [showToast]);

  // Actions
  const handleSelectBuiltIn = (idx: number) => {
    setSelectedBuiltInIdx(idx);
    const lvl = cloneLevel(BUILT_IN_LEVELS[idx]);
    setCurrentLevel(lvl);
    setIsCustomEditingTest(false);
    engineRef.current?.loadLevel(lvl);
  };

  const handlePlay = () => {
    sound.unlock();
    setModal('none');
    setVictorySummary(null);
    engineRef.current?.loadLevel(currentLevel);
    engineRef.current?.setMode('play');
    setScreen('playing');
  };

  const handleOpenEditor = (lvl?: LevelData) => {
    sound.unlock();
    setModal('none');
    const target = lvl ? cloneLevel(lvl) : cloneLevel(currentLevel);
    if (lvl?.isBuiltIn) {
      target.id = `remix_${Date.now().toString(36)}`;
      target.title = `${lvl.title} Remix`;
      target.isBuiltIn = false;
      target.ownerId = undefined;
    }
    setCurrentLevel(target);
    engineRef.current?.loadLevel(target);
    engineRef.current?.setMode('edit');
    setIsCustomEditingTest(false);
    setScreen('editing');
  };

  const handleTestPlayFromEditor = () => {
    const edited = engineRef.current?.getLevel() || currentLevel;
    setCurrentLevel(edited);
    setIsCustomEditingTest(true);
    setVictorySummary(null);
    setModal('none');
    engineRef.current?.setMode('play');
    setScreen('playing');
  };

  const handleReturnToEditor = () => {
    setModal('none');
    engineRef.current?.setMode('edit');
    setScreen('editing');
  };

  const handleSaveLocalDraft = () => {
    const lvl = engineRef.current?.getLevel() || currentLevel;
    const saved: LevelData = {
      ...lvl,
      id: lvl.isBuiltIn ? `draft_${Date.now().toString(36)}` : lvl.id,
      author: displayName || 'Builder',
      isBuiltIn: false,
      updatedAt: Date.now(),
    };
    setCurrentLevel(saved);
    setLocalDrafts((prev) => {
      const idx = prev.findIndex((d) => d.id === saved.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = saved;
        return next;
      }
      return [saved, ...prev].slice(0, 20);
    });
    showToast(`Saved draft "${saved.title}".`);
  };

  const handlePublish = async (description: string, isPublic: boolean) => {
    if (!user) return;
    const lvl = engineRef.current?.getLevel() || currentLevel;
    const published = await publishLevel(user.uid, displayName || user.displayName || 'Builder', lvl, description, isPublic);
    setCurrentLevel(published);
    engineRef.current?.updateLevelMeta({ title: published.title, description: published.description });
    setModal('none');
    showToast(`Published "${published.title}" to community library!`);
    void refreshCommunity();
  };

  const handleSkinChange = (skin: SkinConfig) => {
    setActiveSkin(skin);
    if (room) {
      mpClient.sendProfile(displayName, skin);
    }
    if (user) {
      void saveUserProfile(user.uid, displayName, skin).catch(() => {});
    }
  };

  const handleDisplayNameChange = (name: string) => {
    setDisplayName(name);
    if (room) {
      mpClient.sendProfile(name || 'Runner', activeSkin);
    }
  };

  const handleSaveSkin = async (name: string, skin: SkinConfig) => {
    if (user) {
      const saved = await saveCustomSkin(user.uid, name, skin);
      setSavedSkins((prev) => [saved, ...prev]);
      showToast(`Saved skin "${saved.name}" to your cloud closet.`);
    } else {
      const localSkin: SavedSkin = {
        ...skin,
        id: `local_${Date.now().toString(36)}`,
        name,
      };
      setSavedSkins((prev) => {
        const next = [localSkin, ...prev].slice(0, 20);
        try {
          localStorage.setItem(STORAGE_SAVED_SKINS_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast(`Saved skin "${name}" locally.`);
    }
  };

  const handleDeleteSkin = async (id: string) => {
    if (user && !id.startsWith('local_')) {
      await deleteCustomSkin(user.uid, id);
    }
    setSavedSkins((prev) => {
      const next = prev.filter((s) => s.id !== id);
      try {
        localStorage.setItem(STORAGE_SAVED_SKINS_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
      showToast('Signed in successfully.');
    } catch (err) {
      console.warn('Sign-in cancelled or failed:', err);
      showToast('Sign-in was cancelled.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setMyCloudLevels([]);
    showToast('Signed out.');
  };

  const handleToggleFullscreen = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleToggleMute = () => {
    setMuted(sound.toggleMute());
  };

  const handleZoomChange = (delta: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setZoom(engine.getZoom() + delta);
  };

  const handleCopyInvite = async (code: string) => {
    const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
    try {
      await navigator.clipboard.writeText(url);
      showToast(`Room invite link copied (${code}).`);
    } catch {
      showToast(`Room code: ${code}`);
    }
  };

  const availableLevelsForRoom = useMemo(() => {
    const map = new Map<string, LevelData>();
    [currentLevel, ...BUILT_IN_LEVELS, ...localDrafts, ...myCloudLevels, ...communityLevels].forEach((l) => {
      if (!map.has(l.id)) map.set(l.id, l);
    });
    return Array.from(map.values());
  }, [currentLevel, localDrafts, myCloudLevels, communityLevels]);

  const builtInIdx = BUILT_IN_LEVELS.findIndex((l) => l.id === currentLevel.id);
  const hasNextLevel = builtInIdx >= 0 && builtInIdx < BUILT_IN_LEVELS.length - 1;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b1220]">
      {/* Isolated Full HD Canvas Viewport */}
      <canvas
        ref={canvasRef}
        className={`block w-full h-full ${screen === 'editing' ? 'cursor-crosshair' : 'cursor-default'}`}
      />

      {/* Screen Layer */}
      {screen === 'title' && (
        <TitleScreen
          currentLevel={currentLevel}
          levels={BUILT_IN_LEVELS}
          selectedLevelIndex={selectedBuiltInIdx}
          userDisplayName={user ? displayName : null}
          muted={muted}
          isFullscreen={isFullscreen}
          roomCode={room?.code || null}
          roomPlayerCount={room?.players.length || 0}
          onSelectLevel={handleSelectBuiltIn}
          onPlay={handlePlay}
          onOpenEditor={() => handleOpenEditor(currentLevel)}
          onOpenSkins={() => setModal('skins')}
          onOpenLevels={() => {
            setModal('levels');
            void refreshCommunity();
          }}
          onOpenMultiplayer={() => {
            mpClient.connect();
            setModal('multiplayer');
          }}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onSignIn={() => void handleSignIn()}
          onSignOut={() => void handleSignOut()}
        />
      )}

      {screen === 'playing' && (
        <GameHud
          hud={hud}
          levelTitle={currentLevel.title}
          isCustomEditingTest={isCustomEditingTest}
          muted={muted}
          isFullscreen={isFullscreen}
          room={room}
          countdownSec={countdownSec}
          onPause={() => setModal('pause')}
          onRestart={() => {
            setVictorySummary(null);
            setModal('none');
            engineRef.current?.resetRun();
          }}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={handleToggleFullscreen}
          onReturnToEditor={handleReturnToEditor}
          onOpenMultiplayer={() => setModal('multiplayer')}
          onOpenSkins={() => setModal('skins')}
          onZoomChange={handleZoomChange}
          onTouch={(k, a) => engineRef.current?.setTouchInput(k, a)}
        />
      )}

      {screen === 'editing' && (
        <EditorToolbar
          level={currentLevel}
          tool={editorTool}
          selectedTile={selectedTile}
          canUndo={canUndo}
          canRedo={canRedo}
          zoom={hud.zoom}
          room={room}
          onToolChange={(t) => {
            setEditorTool(t);
            engineRef.current?.setEditorTool(t);
          }}
          onTileChange={(tile) => {
            setSelectedTile(tile);
            engineRef.current?.setSelectedTile(tile);
          }}
          onUndo={() => engineRef.current?.undo()}
          onRedo={() => engineRef.current?.redo()}
          onMetaChange={(meta) => {
            engineRef.current?.updateLevelMeta(meta);
            setCurrentLevel((prev) => ({ ...prev, ...meta }));
            if (room && room.mode === 'coop_edit') {
              mpClient.sendEditorMeta(meta);
            }
          }}
          onResize={(w, h) => engineRef.current?.resizeLevel(w, h)}
          onZoomChange={handleZoomChange}
          onClear={() => {
            const fresh = createEmptyLevel(64, 18, currentLevel.theme);
            fresh.title = currentLevel.title;
            setCurrentLevel(fresh);
            engineRef.current?.loadLevel(fresh, false);
            showToast('Reset canvas to starter layout.');
          }}
          onTestPlay={handleTestPlayFromEditor}
          onSaveLocal={handleSaveLocalDraft}
          onOpenPublish={() => setModal('publish')}
          onOpenShare={() => setModal('publish')}
          onOpenBrowser={() => {
            setModal('levels');
            void refreshCommunity();
          }}
          onOpenMultiplayer={() => setModal('multiplayer')}
          onBackToTitle={() => {
            setModal('none');
            engineRef.current?.setMode('title');
            setScreen('title');
          }}
        />
      )}

      {/* Modals */}
      {modal === 'pause' && (
        <PauseModal
          levelTitle={currentLevel.title}
          isCustomEditingTest={isCustomEditingTest}
          onResume={() => setModal('none')}
          onRestart={() => {
            setModal('none');
            engineRef.current?.resetRun();
          }}
          onEdit={handleReturnToEditor}
          onHome={() => {
            setModal('none');
            setIsCustomEditingTest(false);
            engineRef.current?.setMode('title');
            setScreen('title');
          }}
        />
      )}

      {modal === 'victory' && victorySummary && (
        <VictoryModal
          levelTitle={currentLevel.title}
          summary={victorySummary}
          bestTimeMs={personalRecords[currentLevel.id]?.bestTimeMs}
          hasNextLevel={hasNextLevel}
          isCustomEditingTest={isCustomEditingTest}
          room={room}
          onNext={() => {
            if (!hasNextLevel) return;
            const nextIdx = builtInIdx + 1;
            const next = cloneLevel(BUILT_IN_LEVELS[nextIdx]);
            setSelectedBuiltInIdx(nextIdx);
            setCurrentLevel(next);
            setVictorySummary(null);
            setModal('none');
            engineRef.current?.loadLevel(next);
            engineRef.current?.setMode('play');
          }}
          onReplay={() => {
            setVictorySummary(null);
            setModal('none');
            engineRef.current?.resetRun();
          }}
          onEdit={handleReturnToEditor}
          onShare={() => setModal('publish')}
          onHome={() => {
            setModal('none');
            setVictorySummary(null);
            setIsCustomEditingTest(false);
            engineRef.current?.setMode('title');
            setScreen('title');
          }}
        />
      )}

      {modal === 'skins' && (
        <SkinStudio
          activeSkin={activeSkin}
          savedSkins={savedSkins}
          displayName={displayName}
          onDisplayNameChange={handleDisplayNameChange}
          onChangeSkin={handleSkinChange}
          onSaveSkin={handleSaveSkin}
          onDeleteSkin={handleDeleteSkin}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'levels' && (
        <LevelBrowser
          builtInLevels={BUILT_IN_LEVELS}
          communityLevels={communityLevels}
          myLevels={myCloudLevels}
          localDrafts={localDrafts}
          currentUserId={user?.uid || null}
          loading={loadingLevels}
          onRefresh={() => void refreshCommunity()}
          onPlayLevel={(lvl) => {
            const next = cloneLevel(lvl);
            setCurrentLevel(next);
            setIsCustomEditingTest(false);
            setModal('none');
            engineRef.current?.loadLevel(next);
            engineRef.current?.setMode('play');
            setScreen('playing');
          }}
          onEditLevel={(lvl) => handleOpenEditor(lvl)}
          onNewLevel={() => handleOpenEditor(createEmptyLevel(64, 18, currentLevel.theme))}
          onLikeLevel={(levelId) => {
            if (!user) {
              showToast('Sign in to like community levels.');
              void handleSignIn();
              return;
            }
            void toggleLevelLike(user.uid, levelId).then((liked) => {
              setCommunityLevels((prev) =>
                prev.map((l) =>
                  l.id === levelId
                    ? { ...l, likesCount: Math.max(0, (l.likesCount || 0) + (liked ? 1 : -1)) }
                    : l
                )
              );
            });
          }}
          onDeleteCloudLevel={(levelId) => {
            void deleteCloudLevel(levelId).then(() => {
              setCommunityLevels((prev) => prev.filter((l) => l.id !== levelId));
              setMyCloudLevels((prev) => prev.filter((l) => l.id !== levelId));
              showToast('Deleted published level.');
            });
          }}
          onDeleteDraft={(levelId) => {
            setLocalDrafts((prev) => prev.filter((d) => d.id !== levelId));
            showToast('Deleted draft.');
          }}
          onCopyToast={showToast}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'multiplayer' && (
        <MultiplayerModal
          room={room}
          playerId={mpPlayerId}
          connected={mpConnected}
          displayName={displayName}
          currentLevel={currentLevel}
          availableLevels={availableLevelsForRoom}
          mpError={mpError}
          onDisplayNameChange={handleDisplayNameChange}
          onCreateRoom={(mode: RoomMode, isPublic: boolean) => {
            setMpError(null);
            mpClient.createRoom(displayName || 'Runner', activeSkin, currentLevel, mode, isPublic);
          }}
          onJoinRoom={(code) => {
            setMpError(null);
            mpClient.joinRoom(code, displayName || 'Runner', activeSkin);
          }}
          onLeaveRoom={() => {
            mpClient.leaveRoom();
          }}
          onStartRace={() => mpClient.startRace()}
          onResetLobby={() => mpClient.resetLobby()}
          onChangeMode={(mode) => mpClient.setMode(mode)}
          onSelectRoomLevel={(lvl) => mpClient.setLevel(lvl)}
          onOpenCoopEditor={() => {
            if (!room) return;
            setModal('none');
            setCurrentLevel(room.level);
            engineRef.current?.loadLevel(room.level);
            engineRef.current?.setMode('edit');
            setScreen('editing');
          }}
          onCopyInvite={(code) => void handleCopyInvite(code)}
          onClose={() => setModal('none')}
        />
      )}

      {modal === 'publish' && (
        <PublishModal
          level={engineRef.current?.getLevel() || currentLevel}
          signedIn={Boolean(user)}
          onSignIn={() => void handleSignIn()}
          onPublish={handlePublish}
          onClose={() => setModal('none')}
          onCopyToast={showToast}
        />
      )}

      {/* Subtle transient toast */}
      {toast && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg bg-[#0f172a] border border-amber-400/50 text-slate-100 text-xs font-semibold shadow-lg pointer-events-none">
          {toast}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <CrestlineApp />
    </ErrorBoundary>
  );
}
