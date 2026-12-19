export type LevelTheme = 'highlands' | 'canyon' | 'frost' | 'citadel';
export type LevelDifficulty = 'easy' | 'medium' | 'hard';

export type SkinArchetype = 'runner' | 'knight' | 'ranger' | 'robot' | 'fox' | 'astronaut';
export type SkinHeadgear = 'none' | 'crown' | 'headband' | 'horns' | 'wizard' | 'halo' | 'antenna' | 'cap';
export type SkinTrail = 'none' | 'scarf' | 'cape' | 'jetpack' | 'comet';
export type SkinVisorStyle = 'classic' | 'visor' | 'determined' | 'happy' | 'cyclops';

export interface SkinConfig {
  archetype: SkinArchetype;
  primaryColor: string;
  secondaryColor: string;
  visorColor: string;
  accentColor: string;
  headgear: SkinHeadgear;
  trail: SkinTrail;
  visorStyle: SkinVisorStyle;
}

export interface SavedSkin extends SkinConfig {
  id: string;
  name: string;
  ownerId?: string;
}

export type TileChar =
  | '.' // Empty
  | '#' // Solid Stone
  | 'G' // Grass-topped Terrain
  | 'B' // Brick / Arch Block
  | 'I' // Slippery Ice Block
  | 'P' // One-way Timber Platform
  | 'C' // Crumbling Block
  | 'S' // Spring Pad
  | 'R' // Speed Boost Pad (right)
  | 'Q' // Speed Boost Pad (left)
  | '^' // Floor Spikes
  | 'v' // Ceiling Spikes
  | 'H' // Moving Platform Horizontal
  | 'V' // Moving Platform Vertical
  | 'K' // Checkpoint Flag
  | 'o' // Collectible Gem
  | '*' // Bonus Star
  | 'k' // Key
  | 'D' // Locked Door
  | 'e' // Patrol Crawler Enemy
  | 'O' // Rotating Saw Hazard
  | '=' // Ladder
  | 'L' // Lava / Abyss Pool
  | '@' // Player Spawn
  | 'E'; // Finish Portal

export interface LevelData {
  id: string;
  title: string;
  author: string;
  description?: string;
  theme: LevelTheme;
  difficulty: LevelDifficulty;
  width: number;
  height: number;
  rows: string[];
  gemCount: number;
  starCount: number;
  ownerId?: string;
  isBuiltIn?: boolean;
  isPublic?: boolean;
  likesCount?: number;
  playsCount?: number;
  updatedAt?: number;
}

export interface RemotePlayerState {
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
  skin: SkinConfig;
  // Local interpolation state
  renderX?: number;
  renderY?: number;
}

export type RoomMode = 'race' | 'coop_edit';
export type RoomPhase = 'lobby' | 'countdown' | 'racing' | 'finished';

export interface RoomState {
  code: string;
  hostId: string;
  mode: RoomMode;
  phase: RoomPhase;
  isPublic: boolean;
  level: LevelData;
  countdownEndsAt: number | null;
  raceStartedAt: number | null;
  players: RemotePlayerState[];
}

export interface RoomSummary {
  code: string;
  levelTitle: string;
  theme: LevelTheme;
  difficulty: LevelDifficulty;
  mode: RoomMode;
  phase: RoomPhase;
  playerCount: number;
  maxPlayers: number;
  hostName: string;
}

export type AppScreen = 'title' | 'playing' | 'editing';
export type ActiveModal = 'none' | 'pause' | 'victory' | 'skins' | 'levels' | 'multiplayer' | 'publish';
export type EditorTool = 'brush' | 'erase' | 'rect' | 'fill' | 'pick';

export interface HudSnapshot {
  gems: number;
  totalGems: number;
  stars: number;
  totalStars: number;
  elapsedMs: number;
  deaths: number;
  hasKey: boolean;
  dashReady: boolean;
  checkpointActive: boolean;
  comboCount: number;
  zoom: number;
}

export function countLevelCollectibles(rows: string[]): { gemCount: number; starCount: number } {
  let gemCount = 0;
  let starCount = 0;
  for (const row of rows) {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i];
      if (ch === 'o') gemCount++;
      else if (ch === '*') starCount++;
    }
  }
  return { gemCount, starCount };
}

export function formatTimeMs(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return '--:--.--';
  const clamped = Math.max(0, Math.floor(ms));
  const mins = Math.floor(clamped / 60000);
  const secs = Math.floor((clamped % 60000) / 1000);
  const hundredths = Math.floor((clamped % 1000) / 10);
  return `${mins}:${secs.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
}

// Compact URL-safe level encoding (RLE rows + base64url) for instant link & code sharing
function rleEncodeRow(row: string): string {
  let out = '';
  let i = 0;
  while (i < row.length) {
    const ch = row[i];
    let count = 1;
    while (i + count < row.length && row[i + count] === ch) count++;
    if (count > 2) {
      out += `${ch}${count}`;
    } else {
      out += ch.repeat(count);
    }
    i += count;
  }
  return out;
}

function rleDecodeRow(encoded: string, width: number): string {
  let out = '';
  let i = 0;
  while (i < encoded.length) {
    const ch = encoded[i++];
    let numStr = '';
    while (i < encoded.length && encoded[i] >= '0' && encoded[i] <= '9') {
      numStr += encoded[i++];
    }
    const count = numStr ? Math.min(200, Math.max(1, parseInt(numStr, 10))) : 1;
    out += ch.repeat(count);
  }
  if (out.length < width) out = out.padEnd(width, '.');
  return out.slice(0, width);
}

export function encodeLevelCode(level: LevelData): string {
  const payload = {
    t: level.title.slice(0, 48),
    a: level.author.slice(0, 32),
    m: level.theme,
    d: level.difficulty,
    w: level.width,
    h: level.height,
    r: level.rows.map(rleEncodeRow),
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return 'CL1_' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeLevelCode(code: string): LevelData | null {
  try {
    const trimmed = code.trim();
    const raw = trimmed.startsWith('CL1_') ? trimmed.slice(4) : trimmed;
    const padded = raw.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((raw.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const json = new TextDecoder().decode(bytes);
    const p = JSON.parse(json) as {
      t?: string;
      a?: string;
      m?: string;
      d?: string;
      w?: number;
      h?: number;
      r?: string[];
    };
    if (!p || !Array.isArray(p.r) || !p.w || !p.h) return null;
    const width = Math.max(16, Math.min(140, Math.floor(p.w)));
    const height = Math.max(8, Math.min(32, Math.floor(p.h)));
    const rows = p.r.slice(0, height).map((row) => rleDecodeRow(String(row), width));
    while (rows.length < height) rows.push('.'.repeat(width));
    const theme: LevelTheme =
      p.m === 'canyon' || p.m === 'frost' || p.m === 'citadel' ? p.m : 'highlands';
    const difficulty: LevelDifficulty =
      p.d === 'easy' || p.d === 'hard' ? p.d : 'medium';
    const { gemCount, starCount } = countLevelCollectibles(rows);
    return {
      id: `shared_${Date.now().toString(36)}`,
      title: String(p.t || 'Shared Level').slice(0, 48),
      author: String(p.a || 'Builder').slice(0, 32),
      theme,
      difficulty,
      width,
      height,
      rows,
      gemCount,
      starCount,
      isBuiltIn: false,
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export function createEmptyLevel(width = 64, height = 18, theme: LevelTheme = 'highlands'): LevelData {
  const rows: string[] = [];
  for (let y = 0; y < height; y++) {
    let row = '';
    for (let x = 0; x < width; x++) {
      if (y === height - 2 && (x < 10 || x > width - 8)) row += 'G';
      else if (y === height - 1 && (x < 10 || x > width - 8)) row += '#';
      else row += '.';
    }
    rows.push(row);
  }
  const setChar = (x: number, y: number, ch: string) => {
    if (y >= 0 && y < height && x >= 0 && x < width) {
      rows[y] = rows[y].slice(0, x) + ch + rows[y].slice(x + 1);
    }
  };
  setChar(3, height - 3, '@');
  setChar(width - 4, height - 3, 'E');
  // Stepping stones to start with
  for (let x = 12; x <= 17; x++) setChar(x, height - 3, 'G');
  for (let x = 21; x <= 26; x++) setChar(x, height - 5, 'P');
  setChar(14, height - 4, 'o');
  setChar(15, height - 4, 'o');
  setChar(23, height - 6, 'o');
  setChar(24, height - 6, 'o');
  for (let x = 30; x <= 38; x++) setChar(x, height - 3, 'G');
  setChar(34, height - 4, 'S');
  for (let x = 42; x <= 50; x++) setChar(x, height - 5, 'G');
  setChar(46, height - 6, '*');
  const { gemCount, starCount } = countLevelCollectibles(rows);
  return {
    id: `custom_${Date.now().toString(36)}`,
    title: 'Untitled Course',
    author: 'Builder',
    description: '',
    theme,
    difficulty: 'medium',
    width,
    height,
    rows,
    gemCount,
    starCount,
    isBuiltIn: false,
    updatedAt: Date.now(),
  };
}
