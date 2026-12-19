import {
  countLevelCollectibles,
  LevelData,
  LevelDifficulty,
  LevelTheme,
  RemotePlayerState,
  RoomMode,
  RoomPhase,
  RoomState,
  SkinConfig,
} from '../game/types';

export type MpEvent =
  | { type: 'connected'; playerId: string }
  | { type: 'disconnected' }
  | { type: 'error'; message: string }
  | { type: 'room:joined'; room: RoomState; youId: string }
  | { type: 'room:left' }
  | { type: 'room:host'; hostId: string }
  | { type: 'room:phase'; phase: RoomPhase }
  | { type: 'room:mode'; mode: RoomMode; phase: RoomPhase }
  | { type: 'room:level'; level: LevelData; phase: RoomPhase }
  | { type: 'room:countdown'; countdownEndsAt: number }
  | { type: 'room:raceStart'; raceStartedAt: number }
  | { type: 'player:joined'; player: RemotePlayerState }
  | { type: 'player:left'; playerId: string }
  | { type: 'player:state'; id: string; x: number; y: number; vx: number; vy: number; facing: number; anim: string; gems: number; stars: number; deaths: number }
  | { type: 'player:profile'; id: string; name: string; skin: SkinConfig }
  | { type: 'player:ready'; id: string; ready: boolean }
  | { type: 'player:finished'; id: string; name: string; finishTimeMs: number; gems: number; stars: number }
  | { type: 'editor:tile'; x: number; y: number; tile: string; by: string }
  | { type: 'editor:meta'; title: string; theme: LevelTheme; difficulty: LevelDifficulty };

type Listener = (ev: MpEvent) => void;

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private queue: string[] = [];
  private reconnectTimer: number | null = null;
  private pingTimer: number | null = null;
  private manuallyClosed = false;
  public playerId: string | null = null;
  public connected = false;

  public subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(ev: MpEvent) {
    for (const fn of this.listeners) fn(ev);
  }

  public connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manuallyClosed = false;
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.connected = true;
      while (this.queue.length > 0 && ws.readyState === WebSocket.OPEN) {
        ws.send(this.queue.shift()!);
      }
      if (this.pingTimer) window.clearInterval(this.pingTimer);
      this.pingTimer = window.setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
        }
      }, 20000);
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(String(e.data));
        if (msg.type === 'welcome') {
          this.playerId = msg.playerId;
          this.emit({ type: 'connected', playerId: msg.playerId });
        } else if (msg.type === 'room:joined') {
          const room = this.hydrateRoom(msg.room);
          this.playerId = msg.youId;
          this.emit({ type: 'room:joined', room, youId: msg.youId });
        } else if (msg.type === 'room:level') {
          this.emit({
            type: 'room:level',
            level: this.hydrateLevel(msg.level),
            phase: msg.phase,
          });
        } else if (msg.type !== 'pong') {
          this.emit(msg as MpEvent);
        }
      } catch {
        // ignore malformed packets
      }
    };

    ws.onclose = () => {
      this.connected = false;
      if (this.pingTimer) {
        window.clearInterval(this.pingTimer);
        this.pingTimer = null;
      }
      this.emit({ type: 'disconnected' });
      if (!this.manuallyClosed) {
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => this.connect(), 2500);
      }
    };

    ws.onerror = () => {
      // onclose handles reconnect
    };
  }

  public disconnect() {
    this.manuallyClosed = true;
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    if (this.pingTimer) window.clearInterval(this.pingTimer);
    this.ws?.close();
    this.ws = null;
    this.connected = false;
  }

  private send(payload: Record<string, unknown>) {
    const raw = JSON.stringify(payload);
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(raw);
    } else {
      if (payload.type !== 'player:state') {
        this.queue.push(raw);
      }
      this.connect();
    }
  }

  private hydrateLevel(raw: Record<string, unknown>): LevelData {
    const rows = Array.isArray(raw.rows) ? raw.rows.map(String) : [];
    const { gemCount, starCount } = countLevelCollectibles(rows);
    return {
      id: String(raw.id || 'custom'),
      title: String(raw.title || 'Course'),
      author: String(raw.author || 'Host'),
      theme: (raw.theme === 'canyon' || raw.theme === 'frost' || raw.theme === 'citadel'
        ? raw.theme
        : 'highlands') as LevelTheme,
      difficulty: (raw.difficulty === 'easy' || raw.difficulty === 'hard'
        ? raw.difficulty
        : 'medium') as LevelDifficulty,
      width: Number(raw.width) || (rows[0]?.length ?? 64),
      height: Number(raw.height) || rows.length,
      rows,
      gemCount,
      starCount,
      isBuiltIn: false,
      updatedAt: Number(raw.updatedAt) || Date.now(),
    };
  }

  private hydrateRoom(raw: Record<string, unknown>): RoomState {
    return {
      code: String(raw.code),
      hostId: String(raw.hostId),
      mode: raw.mode === 'coop_edit' ? 'coop_edit' : 'race',
      phase: (raw.phase || 'lobby') as RoomPhase,
      isPublic: raw.isPublic !== false,
      level: this.hydrateLevel(raw.level as Record<string, unknown>),
      countdownEndsAt: typeof raw.countdownEndsAt === 'number' ? raw.countdownEndsAt : null,
      raceStartedAt: typeof raw.raceStartedAt === 'number' ? raw.raceStartedAt : null,
      players: Array.isArray(raw.players) ? (raw.players as RemotePlayerState[]) : [],
    };
  }

  public createRoom(
    name: string,
    skin: SkinConfig,
    level: LevelData,
    mode: RoomMode = 'race',
    isPublic = true
  ) {
    this.send({
      type: 'room:create',
      name,
      skin,
      level: {
        id: level.id,
        title: level.title,
        author: level.author,
        theme: level.theme,
        difficulty: level.difficulty,
        width: level.width,
        height: level.height,
        rows: level.rows,
      },
      mode,
      isPublic,
    });
  }

  public joinRoom(code: string, name: string, skin: SkinConfig) {
    this.send({ type: 'room:join', code: code.trim().toUpperCase(), name, skin });
  }

  public leaveRoom() {
    this.send({ type: 'room:leave' });
  }

  public sendPlayerState(state: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    facing: number;
    anim: string;
    gems: number;
    stars: number;
    deaths: number;
  }) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(JSON.stringify({ type: 'player:state', ...state }));
  }

  public sendProfile(name: string, skin: SkinConfig) {
    this.send({ type: 'player:profile', name, skin });
  }

  public sendFinish(finishTimeMs: number, gems: number, stars: number) {
    this.send({ type: 'player:finish', finishTimeMs, gems, stars });
  }

  public setLevel(level: LevelData) {
    this.send({
      type: 'room:setLevel',
      level: {
        id: level.id,
        title: level.title,
        author: level.author,
        theme: level.theme,
        difficulty: level.difficulty,
        width: level.width,
        height: level.height,
        rows: level.rows,
      },
    });
  }

  public setMode(mode: RoomMode) {
    this.send({ type: 'room:setMode', mode });
  }

  public startRace() {
    this.send({ type: 'room:startRace' });
  }

  public resetLobby() {
    this.send({ type: 'room:resetLobby' });
  }

  public sendEditorTile(x: number, y: number, tile: string) {
    this.send({ type: 'editor:tile', x, y, tile });
  }

  public sendEditorMeta(meta: { title?: string; theme?: LevelTheme; difficulty?: LevelDifficulty }) {
    this.send({ type: 'editor:meta', ...meta });
  }
}

export const mpClient = new MultiplayerClient();
