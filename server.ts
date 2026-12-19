import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface PlayerSkin {
  archetype: string;
  primaryColor: string;
  secondaryColor: string;
  visorColor: string;
  accentColor: string;
  headgear: string;
  trail: string;
  visorStyle: string;
}

interface RoomPlayer {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: number;
  anim: string;
  gems: number;
  stars: number;
  deaths: number;
  finished: boolean;
  finishTimeMs: number | null;
  ready: boolean;
  skin: PlayerSkin;
  ws: WebSocket;
  lastSeen: number;
}

interface SharedLevelPayload {
  id: string;
  title: string;
  author: string;
  theme: string;
  difficulty: string;
  width: number;
  height: number;
  rows: string[];
  updatedAt: number;
}

interface RoomState {
  code: string;
  hostId: string;
  mode: 'race' | 'coop_edit';
  phase: 'lobby' | 'countdown' | 'racing' | 'finished';
  level: SharedLevelPayload;
  countdownEndsAt: number | null;
  raceStartedAt: number | null;
  isPublic: boolean;
  players: Map<string, RoomPlayer>;
  createdAt: number;
  countdownTimer?: ReturnType<typeof setTimeout>;
}

const rooms = new Map<string, RoomState>();

const ALLOWED_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function makeRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ALLOWED_CHARS[Math.floor(Math.random() * ALLOWED_CHARS.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

function sanitizeString(input: unknown, fallback: string, maxLen: number): string {
  if (typeof input !== 'string') return fallback;
  return input.trim().slice(0, maxLen) || fallback;
}

function sanitizeSkin(input: unknown): PlayerSkin {
  const obj = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const safeHex = (v: unknown, def: string) =>
    typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v) ? v : def;
  return {
    archetype: sanitizeString(obj.archetype, 'runner', 24),
    primaryColor: safeHex(obj.primaryColor, '#f59e0b'),
    secondaryColor: safeHex(obj.secondaryColor, '#1e293b'),
    visorColor: safeHex(obj.visorColor, '#38bdf8'),
    accentColor: safeHex(obj.accentColor, '#ef4444'),
    headgear: sanitizeString(obj.headgear, 'headband', 24),
    trail: sanitizeString(obj.trail, 'scarf', 24),
    visorStyle: sanitizeString(obj.visorStyle, 'classic', 24),
  };
}

function sanitizeLevel(input: unknown): SharedLevelPayload | null {
  if (!input || typeof input !== 'object') return null;
  const obj = input as Record<string, unknown>;
  if (!Array.isArray(obj.rows) || obj.rows.length < 8 || obj.rows.length > 36) return null;
  const rows: string[] = [];
  let maxW = 0;
  for (const r of obj.rows) {
    if (typeof r !== 'string' || r.length > 160 || r.length < 12) return null;
    rows.push(r);
    if (r.length > maxW) maxW = r.length;
  }
  const width = typeof obj.width === 'number' && obj.width >= 12 && obj.width <= 160 ? Math.floor(obj.width) : maxW;
  const height = rows.length;
  return {
    id: sanitizeString(obj.id, 'custom', 64),
    title: sanitizeString(obj.title, 'Custom Course', 48),
    author: sanitizeString(obj.author, 'Builder', 32),
    theme: sanitizeString(obj.theme, 'highlands', 20),
    difficulty: sanitizeString(obj.difficulty, 'medium', 16),
    width,
    height,
    rows,
    updatedAt: Date.now(),
  };
}

function serializePlayer(p: RoomPlayer) {
  return {
    id: p.id,
    name: p.name,
    x: p.x,
    y: p.y,
    vx: p.vx,
    vy: p.vy,
    facing: p.facing,
    anim: p.anim,
    gems: p.gems,
    stars: p.stars,
    deaths: p.deaths,
    finished: p.finished,
    finishTimeMs: p.finishTimeMs,
    ready: p.ready,
    skin: p.skin,
  };
}

function serializeRoom(room: RoomState) {
  return {
    code: room.code,
    hostId: room.hostId,
    mode: room.mode,
    phase: room.phase,
    isPublic: room.isPublic,
    level: room.level,
    countdownEndsAt: room.countdownEndsAt,
    raceStartedAt: room.raceStartedAt,
    players: Array.from(room.players.values()).map(serializePlayer),
  };
}

function broadcast(room: RoomState, payload: unknown, exceptPlayerId?: string) {
  const data = JSON.stringify(payload);
  for (const player of room.players.values()) {
    if (exceptPlayerId && player.id === exceptPlayerId) continue;
    if (player.ws.readyState === WebSocket.OPEN) {
      player.ws.send(data);
    }
  }
}

function leaveRoom(playerId: string, roomCode: string | null) {
  if (!roomCode) return;
  const room = rooms.get(roomCode);
  if (!room) return;
  const removed = room.players.get(playerId);
  if (!removed) return;
  room.players.delete(playerId);

  if (room.players.size === 0) {
    if (room.countdownTimer) clearTimeout(room.countdownTimer);
    rooms.delete(roomCode);
    return;
  }

  if (room.hostId === playerId) {
    const nextHost = room.players.keys().next().value;
    if (nextHost) {
      room.hostId = nextHost;
      broadcast(room, { type: 'room:host', hostId: room.hostId });
    }
  }

  broadcast(room, { type: 'player:left', playerId });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms', (_req, res) => {
    const list = Array.from(rooms.values())
      .filter((r) => r.isPublic && r.players.size > 0)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, 20)
      .map((r) => ({
        code: r.code,
        levelTitle: r.level.title,
        theme: r.level.theme,
        difficulty: r.level.difficulty,
        mode: r.mode,
        phase: r.phase,
        playerCount: r.players.size,
        maxPlayers: 12,
        hostName: r.players.get(r.hostId)?.name || 'Host',
      }));
    res.json({ rooms: list });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let playerId = `p_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-4)}`;
    let currentRoomCode: string | null = null;

    const send = (payload: unknown) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(payload));
      }
    };

    send({ type: 'welcome', playerId, serverTime: Date.now() });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }

      const type = msg.type;
      if (typeof type !== 'string') return;

      if (type === 'ping') {
        send({ type: 'pong', ts: msg.ts, serverTime: Date.now() });
        return;
      }

      if (type === 'room:create') {
        leaveRoom(playerId, currentRoomCode);
        const level = sanitizeLevel(msg.level);
        if (!level) {
          send({ type: 'error', message: 'Invalid level data.' });
          return;
        }
        const code = makeRoomCode();
        const mode = msg.mode === 'coop_edit' ? 'coop_edit' : 'race';
        const isPublic = msg.isPublic !== false;
        const player: RoomPlayer = {
          id: playerId,
          name: sanitizeString(msg.name, 'Runner', 20),
          x: 120,
          y: 120,
          vx: 0,
          vy: 0,
          facing: 1,
          anim: 'idle',
          gems: 0,
          stars: 0,
          deaths: 0,
          finished: false,
          finishTimeMs: null,
          ready: true,
          skin: sanitizeSkin(msg.skin),
          ws,
          lastSeen: Date.now(),
        };
        const room: RoomState = {
          code,
          hostId: playerId,
          mode,
          phase: mode === 'coop_edit' ? 'racing' : 'lobby',
          level,
          countdownEndsAt: null,
          raceStartedAt: mode === 'coop_edit' ? Date.now() : null,
          isPublic,
          players: new Map([[playerId, player]]),
          createdAt: Date.now(),
        };
        rooms.set(code, room);
        currentRoomCode = code;
        send({ type: 'room:joined', room: serializeRoom(room), youId: playerId });
        return;
      }

      if (type === 'room:join') {
        const rawCode = typeof msg.code === 'string' ? msg.code.trim().toUpperCase().slice(0, 8) : '';
        const room = rooms.get(rawCode);
        if (!room) {
          send({ type: 'error', message: `Room "${rawCode}" not found.` });
          return;
        }
        if (room.players.size >= 12) {
          send({ type: 'error', message: 'Room is full (12 players max).' });
          return;
        }
        leaveRoom(playerId, currentRoomCode);

        const player: RoomPlayer = {
          id: playerId,
          name: sanitizeString(msg.name, 'Runner', 20),
          x: 120,
          y: 120,
          vx: 0,
          vy: 0,
          facing: 1,
          anim: 'idle',
          gems: 0,
          stars: 0,
          deaths: 0,
          finished: false,
          finishTimeMs: null,
          ready: true,
          skin: sanitizeSkin(msg.skin),
          ws,
          lastSeen: Date.now(),
        };
        room.players.set(playerId, player);
        currentRoomCode = room.code;

        send({ type: 'room:joined', room: serializeRoom(room), youId: playerId });
        broadcast(room, { type: 'player:joined', player: serializePlayer(player) }, playerId);
        return;
      }

      if (type === 'room:leave') {
        leaveRoom(playerId, currentRoomCode);
        currentRoomCode = null;
        send({ type: 'room:left' });
        return;
      }

      if (!currentRoomCode) return;
      const room = rooms.get(currentRoomCode);
      if (!room) return;
      const player = room.players.get(playerId);
      if (!player) return;
      player.lastSeen = Date.now();

      if (type === 'player:state') {
        const clampNum = (v: unknown, min: number, max: number, def: number) =>
          typeof v === 'number' && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : def;
        player.x = clampNum(msg.x, -500, 12000, player.x);
        player.y = clampNum(msg.y, -500, 4000, player.y);
        player.vx = clampNum(msg.vx, -2000, 2000, 0);
        player.vy = clampNum(msg.vy, -2500, 2500, 0);
        player.facing = msg.facing === -1 ? -1 : 1;
        player.anim = sanitizeString(msg.anim, 'idle', 16);
        player.gems = Math.floor(clampNum(msg.gems, 0, 9999, player.gems));
        player.stars = Math.floor(clampNum(msg.stars, 0, 999, player.stars));
        player.deaths = Math.floor(clampNum(msg.deaths, 0, 9999, player.deaths));
        broadcast(
          room,
          {
            type: 'player:state',
            id: playerId,
            x: player.x,
            y: player.y,
            vx: player.vx,
            vy: player.vy,
            facing: player.facing,
            anim: player.anim,
            gems: player.gems,
            stars: player.stars,
            deaths: player.deaths,
          },
          playerId
        );
        return;
      }

      if (type === 'player:profile') {
        player.name = sanitizeString(msg.name, player.name, 20);
        player.skin = sanitizeSkin(msg.skin);
        broadcast(room, {
          type: 'player:profile',
          id: playerId,
          name: player.name,
          skin: player.skin,
        });
        return;
      }

      if (type === 'player:ready') {
        player.ready = Boolean(msg.ready);
        broadcast(room, { type: 'player:ready', id: playerId, ready: player.ready });
        return;
      }

      if (type === 'player:finish') {
        if (player.finished) return;
        const finishTimeMs =
          typeof msg.finishTimeMs === 'number' && Number.isFinite(msg.finishTimeMs)
            ? Math.max(0, Math.min(3600000, Math.round(msg.finishTimeMs)))
            : room.raceStartedAt
              ? Date.now() - room.raceStartedAt
              : 0;
        player.finished = true;
        player.finishTimeMs = finishTimeMs;
        if (typeof msg.gems === 'number') player.gems = Math.max(0, Math.min(9999, Math.floor(msg.gems)));
        if (typeof msg.stars === 'number') player.stars = Math.max(0, Math.min(999, Math.floor(msg.stars)));
        broadcast(room, {
          type: 'player:finished',
          id: playerId,
          name: player.name,
          finishTimeMs,
          gems: player.gems,
          stars: player.stars,
        });
        const allDone = Array.from(room.players.values()).every((p) => p.finished);
        if (room.mode === 'race' && allDone) {
          room.phase = 'finished';
          broadcast(room, { type: 'room:phase', phase: 'finished' });
        }
        return;
      }

      if (type === 'room:setLevel') {
        if (room.hostId !== playerId) return;
        const nextLevel = sanitizeLevel(msg.level);
        if (!nextLevel) return;
        room.level = nextLevel;
        room.phase = room.mode === 'coop_edit' ? 'racing' : 'lobby';
        room.countdownEndsAt = null;
        room.raceStartedAt = null;
        for (const p of room.players.values()) {
          p.finished = false;
          p.finishTimeMs = null;
          p.gems = 0;
          p.stars = 0;
          p.deaths = 0;
        }
        broadcast(room, { type: 'room:level', level: room.level, phase: room.phase });
        return;
      }

      if (type === 'room:setMode') {
        if (room.hostId !== playerId) return;
        room.mode = msg.mode === 'coop_edit' ? 'coop_edit' : 'race';
        room.phase = room.mode === 'coop_edit' ? 'racing' : 'lobby';
        broadcast(room, { type: 'room:mode', mode: room.mode, phase: room.phase });
        return;
      }

      if (type === 'room:startRace') {
        if (room.hostId !== playerId) return;
        if (room.countdownTimer) clearTimeout(room.countdownTimer);
        room.phase = 'countdown';
        const countdownEndsAt = Date.now() + 3000;
        room.countdownEndsAt = countdownEndsAt;
        room.raceStartedAt = null;
        for (const p of room.players.values()) {
          p.finished = false;
          p.finishTimeMs = null;
          p.gems = 0;
          p.stars = 0;
          p.deaths = 0;
        }
        broadcast(room, { type: 'room:countdown', countdownEndsAt });
        room.countdownTimer = setTimeout(() => {
          if (!rooms.has(room.code)) return;
          room.phase = 'racing';
          room.raceStartedAt = Date.now();
          room.countdownEndsAt = null;
          broadcast(room, { type: 'room:raceStart', raceStartedAt: room.raceStartedAt });
        }, 3000);
        return;
      }

      if (type === 'room:resetLobby') {
        if (room.hostId !== playerId) return;
        if (room.countdownTimer) clearTimeout(room.countdownTimer);
        room.phase = 'lobby';
        room.countdownEndsAt = null;
        room.raceStartedAt = null;
        for (const p of room.players.values()) {
          p.finished = false;
          p.finishTimeMs = null;
          p.gems = 0;
          p.stars = 0;
          p.deaths = 0;
        }
        broadcast(room, { type: 'room:phase', phase: 'lobby' });
        return;
      }

      if (type === 'editor:tile') {
        const x = typeof msg.x === 'number' ? Math.floor(msg.x) : -1;
        const y = typeof msg.y === 'number' ? Math.floor(msg.y) : -1;
        const tile = typeof msg.tile === 'string' && msg.tile.length === 1 ? msg.tile : null;
        if (!tile || x < 0 || y < 0 || y >= room.level.height || x >= room.level.width) return;
        const row = room.level.rows[y];
        if (!row) return;
        if (row[x] === tile) return; // idempotent guard
        room.level.rows[y] = row.slice(0, x) + tile + row.slice(x + 1);
        room.level.updatedAt = Date.now();
        broadcast(room, { type: 'editor:tile', x, y, tile, by: playerId }, playerId);
        return;
      }

      if (type === 'editor:meta') {
        if (typeof msg.title === 'string') room.level.title = sanitizeString(msg.title, room.level.title, 48);
        if (typeof msg.theme === 'string') room.level.theme = sanitizeString(msg.theme, room.level.theme, 20);
        if (typeof msg.difficulty === 'string') room.level.difficulty = sanitizeString(msg.difficulty, room.level.difficulty, 16);
        broadcast(
          room,
          {
            type: 'editor:meta',
            title: room.level.title,
            theme: room.level.theme,
            difficulty: room.level.difficulty,
          },
          playerId
        );
        return;
      }
    });

    ws.on('close', () => {
      leaveRoom(playerId, currentRoomCode);
    });

    ws.on('error', () => {
      leaveRoom(playerId, currentRoomCode);
    });
  });

  // Periodic stale socket cleanup
  const cleanupInterval = setInterval(() => {
    const now = Date.now();
    for (const room of rooms.values()) {
      for (const player of room.players.values()) {
        if (player.ws.readyState !== WebSocket.OPEN || now - player.lastSeen > 120000) {
          leaveRoom(player.id, room.code);
        }
      }
    }
  }, 30000);
  cleanupInterval.unref?.();

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Crestline server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
