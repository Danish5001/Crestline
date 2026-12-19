import { sound } from './audio';
import { DEFAULT_SKIN, THEMES, TILE_SIZE, ThemeStyle } from './constants';
import { drawCharacter } from './skinRenderer';
import { drawCrawler, drawMovingPlatform, drawSaw, drawTile } from './tileRenderer';
import {
  countLevelCollectibles,
  EditorTool,
  HudSnapshot,
  LevelData,
  LevelTheme,
  RemotePlayerState,
  SkinConfig,
  TileChar,
} from './types';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
}

interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface Afterimage {
  x: number;
  y: number;
  facing: number;
  anim: string;
  life: number;
  maxLife: number;
}

interface AmbientMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
}

interface MovingPlat {
  id: string;
  axis: 'H' | 'V';
  baseX: number;
  baseY: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  w: number;
  h: number;
  range: number;
  speed: number;
  phase: number;
}

interface CrawlerEntity {
  id: string;
  x: number;
  y: number;
  vx: number;
  dir: number;
  alive: boolean;
  respawnTimer: number;
  squash: number;
  minX: number;
  maxX: number;
}

interface SawEntity {
  id: string;
  x: number;
  y: number;
  radius: number;
}

interface CrumbleState {
  phase: 'idle' | 'shaking' | 'broken';
  timer: number;
}

export type EngineMode = 'title' | 'play' | 'edit';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onLevelComplete: (summary: {
    elapsedMs: number;
    gems: number;
    totalGems: number;
    stars: number;
    totalStars: number;
    deaths: number;
  }) => void;
  onPlayerStateNet?: (state: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    facing: number;
    anim: string;
    gems: number;
    stars: number;
    deaths: number;
  }) => void;
  onEditorTileChange?: (x: number, y: number, tile: string) => void;
  onEditorLevelChange?: (level: LevelData) => void;
  onHistoryChange?: (canUndo: boolean, canRedo: boolean) => void;
  onToolPicked?: (tile: TileChar) => void;
  onPauseRequest?: () => void;
}

const SOLID_TILES = new Set(['#', 'G', 'B', 'I', 'D']);

export class PlatformerEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;
  private rafId: number | null = null;
  private lastTs = 0;
  private worldTime = 0;
  private hitstopTimer = 0;
  private hudEmitAccum = 0;
  private netEmitAccum = 0;
  private mode: EngineMode = 'title';
  private frozen = false; // e.g., paused or countdown

  // Viewport
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;
  private zoom = 1;

  // Camera
  private camX = 0;
  private camY = 0;
  private shakeMag = 0;

  // Images
  private bgCache = new Map<LevelTheme, HTMLImageElement>();

  // Level data
  private level: LevelData;
  private collected = new Set<string>();
  private unlockedDoors = false;
  private activeCheckpointKey: string | null = null;
  private spawnX = 120;
  private spawnY = 120;

  // Dynamic entities
  private movingPlats: MovingPlat[] = [];
  private crawlers: CrawlerEntity[] = [];
  private saws: SawEntity[] = [];
  private crumbles = new Map<string, CrumbleState>();
  private springTimers = new Map<string, number>();

  // Player state
  private skin: SkinConfig = DEFAULT_SKIN;
  private px = 120;
  private py = 120;
  private pw = 28;
  private ph = 42;
  private vx = 0;
  private vy = 0;
  private facing = 1;
  private grounded = false;
  private onIce = false;
  private wallDir = 0; // -1 left wall, 1 right wall
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private dashAvailable = true;
  private dashDir = 1;
  private dropThroughTimer = 0;
  private squashX = 1;
  private squashY = 1;
  private anim = 'idle';
  private deadRespawnTimer = 0;
  private completed = false;
  private elapsedMs = 0;
  private gems = 0;
  private stars = 0;
  private deaths = 0;
  private comboCount = 0;
  private comboTimer = 0;

  // Multiplayer remote players
  private remotePlayers = new Map<string, RemotePlayerState>();

  // Particles & ambiance
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private afterimages: Afterimage[] = [];
  private motes: AmbientMote[] = [];

  // Input state
  private held = new Set<string>();
  private jumpHeld = false;

  // Editor state
  private editorTool: EditorTool = 'brush';
  private selectedTile: TileChar = 'G';
  private editorHover: { x: number; y: number } | null = null;
  private editorDragging = false;
  private editorPanning = false;
  private panStartMouse = { x: 0, y: 0 };
  private panStartCam = { x: 0, y: 0 };
  private rectStart: { x: number; y: number } | null = null;
  private strokeChanged = false;
  private undoStack: string[][] = [];
  private redoStack: string[][] = [];

  constructor(canvas: HTMLCanvasElement, initialLevel: LevelData, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;
    this.level = { ...initialLevel, rows: [...initialLevel.rows] };
    this.callbacks = callbacks;

    this.preloadBackgrounds();
    this.initMotes();
    this.buildLevelEntities();
    this.resetPlayerToSpawn(true);
    this.resize();
    this.bindEvents();
    this.emitHud();
    this.startLoop();
  }

  private preloadBackgrounds() {
    (Object.keys(THEMES) as LevelTheme[]).forEach((key) => {
      const img = new Image();
      img.src = THEMES[key].bgImage;
      this.bgCache.set(key, img);
    });
  }

  private initMotes() {
    this.motes = [];
    for (let i = 0; i < 42; i++) {
      this.motes.push({
        x: Math.random() * 1920,
        y: Math.random() * 1080,
        vx: -18 - Math.random() * 24,
        vy: 14 + Math.random() * 22,
        size: 2 + Math.random() * 3.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public setSkin(skin: SkinConfig) {
    this.skin = { ...skin };
  }

  public setMode(mode: EngineMode) {
    const prev = this.mode;
    this.mode = mode;
    this.editorDragging = false;
    this.editorPanning = false;
    this.rectStart = null;
    if (mode === 'play' && prev !== 'play') {
      this.buildLevelEntities();
      this.resetPlayerToSpawn(true);
      this.centerCameraOnPlayer(true);
    } else if (mode === 'edit') {
      this.held.clear();
      this.jumpHeld = false;
      this.frozen = false;
      // Fit slightly nicely on entering edit mode
      this.zoom = Math.max(0.65, Math.min(1.05, this.viewH / (this.level.height * TILE_SIZE + 80)));
    }
    this.emitHud();
  }

  public setFrozen(frozen: boolean) {
    this.frozen = frozen;
    if (frozen) {
      this.held.clear();
      this.jumpHeld = false;
    }
  }

  public setZoom(zoom: number) {
    this.zoom = Math.max(0.5, Math.min(1.8, zoom));
    this.emitHud();
  }

  public getZoom(): number {
    return this.zoom;
  }

  public resetRun() {
    this.buildLevelEntities();
    this.resetPlayerToSpawn(true);
    this.centerCameraOnPlayer(true);
    this.emitHud();
  }

  public loadLevel(level: LevelData, clearHistory = true) {
    this.level = {
      ...level,
      rows: [...level.rows],
    };
    if (clearHistory) {
      this.undoStack = [];
      this.redoStack = [];
      this.callbacks.onHistoryChange?.(false, false);
    }
    this.buildLevelEntities();
    this.resetPlayerToSpawn(true);
    if (this.mode === 'title') {
      this.camX = 0;
      this.camY = Math.max(0, this.level.height * TILE_SIZE - this.viewH / this.zoom);
    } else {
      this.centerCameraOnPlayer(true);
    }
    this.emitHud();
  }

  public getLevel(): LevelData {
    return {
      ...this.level,
      rows: [...this.level.rows],
    };
  }

  public setEditorTool(tool: EditorTool) {
    this.editorTool = tool;
    this.rectStart = null;
  }

  public setSelectedTile(tile: TileChar) {
    this.selectedTile = tile;
  }

  public applyRemoteTile(x: number, y: number, tile: string) {
    if (y < 0 || y >= this.level.height || x < 0 || x >= this.level.width) return;
    const row = this.level.rows[y];
    if (!row || row[x] === tile) return;
    this.level.rows[y] = row.slice(0, x) + tile + row.slice(x + 1);
    const counts = countLevelCollectibles(this.level.rows);
    this.level.gemCount = counts.gemCount;
    this.level.starCount = counts.starCount;
    if (this.mode === 'play') {
      this.buildLevelEntities();
    }
  }

  public updateLevelMeta(meta: Partial<Pick<LevelData, 'title' | 'theme' | 'difficulty' | 'author' | 'description'>>) {
    this.level = { ...this.level, ...meta };
  }

  public setRemotePlayers(players: RemotePlayerState[], selfId: string | null) {
    const keep = new Set<string>();
    for (const p of players) {
      if (selfId && p.id === selfId) continue;
      keep.add(p.id);
      const existing = this.remotePlayers.get(p.id);
      if (existing) {
        existing.name = p.name;
        existing.skin = p.skin;
        existing.finished = p.finished;
        existing.finishTimeMs = p.finishTimeMs;
        existing.gems = p.gems;
        existing.stars = p.stars;
        existing.x = p.x;
        existing.y = p.y;
        existing.vx = p.vx;
        existing.vy = p.vy;
        existing.facing = p.facing;
        existing.anim = p.anim;
      } else {
        this.remotePlayers.set(p.id, {
          ...p,
          renderX: p.x,
          renderY: p.y,
        });
      }
    }
    for (const id of this.remotePlayers.keys()) {
      if (!keep.has(id)) this.remotePlayers.delete(id);
    }
  }

  public updateRemotePlayerState(patch: {
    id: string;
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
    const p = this.remotePlayers.get(patch.id);
    if (!p) return;
    p.x = patch.x;
    p.y = patch.y;
    p.vx = patch.vx;
    p.vy = patch.vy;
    p.facing = patch.facing;
    p.anim = patch.anim;
    p.gems = patch.gems;
    p.stars = patch.stars;
    p.deaths = patch.deaths;
  }

  public undo() {
    if (this.undoStack.length === 0) return;
    this.redoStack.push([...this.level.rows]);
    this.level.rows = this.undoStack.pop()!;
    this.syncAfterEditorMutation();
  }

  public redo() {
    if (this.redoStack.length === 0) return;
    this.undoStack.push([...this.level.rows]);
    this.level.rows = this.redoStack.pop()!;
    this.syncAfterEditorMutation();
  }

  public resizeLevel(newWidth: number, newHeight: number) {
    this.pushUndo();
    const w = Math.max(24, Math.min(140, Math.floor(newWidth)));
    const h = Math.max(10, Math.min(28, Math.floor(newHeight)));
    const rows: string[] = [];
    for (let y = 0; y < h; y++) {
      const oldY = this.level.height - h + y;
      const src = oldY >= 0 && oldY < this.level.height ? this.level.rows[oldY] : '';
      rows.push(src.padEnd(w, '.').slice(0, w));
    }
    this.level.width = w;
    this.level.height = h;
    this.level.rows = rows;
    this.syncAfterEditorMutation();
  }

  private pushUndo() {
    this.undoStack.push([...this.level.rows]);
    if (this.undoStack.length > 40) this.undoStack.shift();
    this.redoStack = [];
    this.callbacks.onHistoryChange?.(this.undoStack.length > 0, false);
  }

  private syncAfterEditorMutation() {
    const counts = countLevelCollectibles(this.level.rows);
    this.level.gemCount = counts.gemCount;
    this.level.starCount = counts.starCount;
    this.callbacks.onHistoryChange?.(this.undoStack.length > 0, this.redoStack.length > 0);
    this.callbacks.onEditorLevelChange?.(this.getLevel());
    this.buildLevelEntities();
  }

  private buildLevelEntities() {
    this.movingPlats = [];
    this.crawlers = [];
    this.saws = [];
    this.crumbles.clear();
    this.springTimers.clear();
    this.collected.clear();
    this.unlockedDoors = false;
    this.activeCheckpointKey = null;

    let foundSpawn = false;
    for (let y = 0; y < this.level.height; y++) {
      const row = this.level.rows[y] || '';
      for (let x = 0; x < this.level.width; x++) {
        const ch = row[x] || '.';
        const wx = x * TILE_SIZE;
        const wy = y * TILE_SIZE;
        if (ch === '@') {
          this.spawnX = wx + (TILE_SIZE - this.pw) / 2;
          this.spawnY = wy + TILE_SIZE - this.ph;
          foundSpawn = true;
        } else if (ch === 'H' || ch === 'V') {
          this.movingPlats.push({
            id: `${ch}_${x}_${y}`,
            axis: ch,
            baseX: wx,
            baseY: wy + 12,
            x: wx,
            y: wy + 12,
            prevX: wx,
            prevY: wy + 12,
            w: TILE_SIZE * 2,
            h: 16,
            range: TILE_SIZE * 2.6,
            speed: 1.55,
            phase: (x * 0.6 + y * 0.4) % (Math.PI * 2),
          });
        } else if (ch === 'e') {
          this.crawlers.push({
            id: `e_${x}_${y}`,
            x: wx + TILE_SIZE / 2,
            y: wy + TILE_SIZE,
            vx: 68,
            dir: x % 2 === 0 ? 1 : -1,
            alive: true,
            respawnTimer: 0,
            squash: 1,
            minX: wx - TILE_SIZE * 2.5,
            maxX: wx + TILE_SIZE * 3.5,
          });
        } else if (ch === 'O') {
          this.saws.push({
            id: `O_${x}_${y}`,
            x: wx + TILE_SIZE / 2,
            y: wy + TILE_SIZE / 2,
            radius: 19,
          });
        } else if (ch === 'C') {
          this.crumbles.set(`${x},${y}`, { phase: 'idle', timer: 0 });
        }
      }
    }

    if (!foundSpawn) {
      this.spawnX = TILE_SIZE * 2;
      this.spawnY = Math.max(0, (this.level.height - 5) * TILE_SIZE);
    }
  }

  private resetPlayerToSpawn(fullReset: boolean) {
    if (fullReset) {
      this.elapsedMs = 0;
      this.gems = 0;
      this.stars = 0;
      this.deaths = 0;
      this.comboCount = 0;
      this.comboTimer = 0;
      this.completed = false;
      this.unlockedDoors = false;
      this.collected.clear();
      this.activeCheckpointKey = null;
      this.crumbles.forEach((c) => {
        c.phase = 'idle';
        c.timer = 0;
      });
      this.crawlers.forEach((e) => {
        e.alive = true;
        e.respawnTimer = 0;
      });
    }

    if (this.activeCheckpointKey) {
      const [cx, cy] = this.activeCheckpointKey.split(',').map(Number);
      this.px = cx * TILE_SIZE + (TILE_SIZE - this.pw) / 2;
      this.py = cy * TILE_SIZE + TILE_SIZE - this.ph;
    } else {
      this.px = this.spawnX;
      this.py = this.spawnY;
    }

    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.grounded = false;
    this.wallDir = 0;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashAvailable = true;
    this.squashX = 1;
    this.squashY = 1;
    this.deadRespawnTimer = 0;
    this.anim = 'idle';
  }

  private getTile(tx: number, ty: number): string {
    if (tx < 0 || tx >= this.level.width) return '#';
    if (ty < 0) return '.';
    if (ty >= this.level.height) return 'L';
    return this.level.rows[ty]?.[tx] || '.';
  }

  private isSolid(tx: number, ty: number): boolean {
    const ch = this.getTile(tx, ty);
    if (ch === 'D' && this.unlockedDoors) return false;
    if (ch === 'C') {
      const c = this.crumbles.get(`${tx},${ty}`);
      if (c && c.phase === 'broken') return false;
      return true;
    }
    return SOLID_TILES.has(ch);
  }

  private resize = () => {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(320, rect.width || window.innerWidth);
    this.viewH = Math.max(240, rect.height || window.innerHeight);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  };

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
      return;
    }

    const code = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
      e.preventDefault();
    }

    if (code === 'Escape') {
      this.callbacks.onPauseRequest?.();
      return;
    }

    // Undo / Redo shortcuts in editor
    if (this.mode === 'edit' && (e.ctrlKey || e.metaKey)) {
      if (code === 'KeyZ') {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
        return;
      }
      if (code === 'KeyY') {
        e.preventDefault();
        this.redo();
        return;
      }
    }

    if (this.mode === 'play' && !this.frozen) {
      sound.unlock();
      if (code === 'KeyR' && !e.repeat) {
        this.resetRun();
        return;
      }

      const isJump = code === 'Space' || code === 'ArrowUp' || code === 'KeyW';
      if (isJump && !e.repeat) {
        if (this.held.has('KeyS') || this.held.has('ArrowDown')) {
          this.dropThroughTimer = 0.22;
        } else {
          this.jumpBufferTimer = 0.125;
        }
        this.jumpHeld = true;
      }

      const isDash = code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK' || code === 'KeyX';
      if (isDash && !e.repeat) {
        this.tryDash();
      }
    }

    this.held.add(code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    const code = e.code;
    this.held.delete(code);
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
      this.jumpHeld = false;
      // Variable jump height cut
      if (this.vy < -180 && this.dashTimer <= 0) {
        this.vy *= 0.56;
      }
    }
  };

  private onBlur = () => {
    this.held.clear();
    this.jumpHeld = false;
    this.editorDragging = false;
    this.editorPanning = false;
  };

  private screenToTile(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = sx / this.zoom + this.camX;
    const wy = sy / this.zoom + this.camY;
    return {
      x: Math.floor(wx / TILE_SIZE),
      y: Math.floor(wy / TILE_SIZE),
    };
  }

  private onMouseDown = (e: MouseEvent) => {
    if (this.mode !== 'edit') return;
    sound.unlock();
    const rect = this.canvas.getBoundingClientRect();
    if (e.button === 1 || e.button === 2 || this.held.has('Space')) {
      this.editorPanning = true;
      this.panStartMouse = { x: e.clientX - rect.left, y: e.clientY - rect.top };
      this.panStartCam = { x: this.camX, y: this.camY };
      return;
    }

    if (e.button !== 0) return;
    const tile = this.screenToTile(e.clientX, e.clientY);
    if (!this.inBounds(tile.x, tile.y)) return;

    if (this.editorTool === 'pick') {
      const ch = this.getTile(tile.x, tile.y) as TileChar;
      if (ch !== '.') {
        this.selectedTile = ch;
        this.callbacks.onToolPicked?.(ch);
      }
      return;
    }

    if (this.editorTool === 'fill') {
      this.pushUndo();
      this.floodFill(tile.x, tile.y, this.selectedTile);
      this.syncAfterEditorMutation();
      sound.place();
      return;
    }

    if (this.editorTool === 'rect') {
      this.rectStart = tile;
      this.editorDragging = true;
      return;
    }

    this.pushUndo();
    this.editorDragging = true;
    this.strokeChanged = false;
    this.paintTile(tile.x, tile.y, this.editorTool === 'erase' ? '.' : this.selectedTile);
  };

  private onMouseMove = (e: MouseEvent) => {
    if (this.mode !== 'edit') return;
    const rect = this.canvas.getBoundingClientRect();
    if (this.editorPanning) {
      const dx = (e.clientX - rect.left - this.panStartMouse.x) / this.zoom;
      const dy = (e.clientY - rect.top - this.panStartMouse.y) / this.zoom;
      this.camX = this.panStartCam.x - dx;
      this.camY = this.panStartCam.y - dy;
      this.clampEditorCamera();
      return;
    }

    const tile = this.screenToTile(e.clientX, e.clientY);
    this.editorHover = this.inBounds(tile.x, tile.y) ? tile : null;

    if (this.editorDragging && this.editorHover && (this.editorTool === 'brush' || this.editorTool === 'erase')) {
      this.paintTile(this.editorHover.x, this.editorHover.y, this.editorTool === 'erase' ? '.' : this.selectedTile);
    }
  };

  private onMouseUp = () => {
    if (this.mode !== 'edit') return;
    if (this.editorPanning) {
      this.editorPanning = false;
      return;
    }
    if (this.editorDragging && this.editorTool === 'rect' && this.rectStart && this.editorHover) {
      this.pushUndo();
      const x0 = Math.min(this.rectStart.x, this.editorHover.x);
      const x1 = Math.max(this.rectStart.x, this.editorHover.x);
      const y0 = Math.min(this.rectStart.y, this.editorHover.y);
      const y1 = Math.max(this.rectStart.y, this.editorHover.y);
      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          this.setRawTile(x, y, this.selectedTile);
        }
      }
      sound.place();
      this.syncAfterEditorMutation();
    } else if (this.strokeChanged) {
      this.syncAfterEditorMutation();
    }
    this.editorDragging = false;
    this.rectStart = null;
    this.strokeChanged = false;
  };

  private onWheel = (e: WheelEvent) => {
    if (this.mode !== 'edit') return;
    e.preventDefault();
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    const prevZoom = this.zoom;
    const nextZoom = Math.max(0.5, Math.min(1.8, prevZoom + delta));
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const wx = mx / prevZoom + this.camX;
    const wy = my / prevZoom + this.camY;
    this.zoom = nextZoom;
    this.camX = wx - mx / nextZoom;
    this.camY = wy - my / nextZoom;
    this.clampEditorCamera();
    this.emitHud();
  };

  private onContextMenu = (e: MouseEvent) => {
    if (this.mode === 'edit') e.preventDefault();
  };

  private bindEvents() {
    window.addEventListener('resize', this.resize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.canvas.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onMouseUp);
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.onContextMenu);
  }

  public destroy() {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.resize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvas.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.canvas.removeEventListener('wheel', this.onWheel);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
  }

  // Mobile touch input hooks
  public setTouchInput(key: 'left' | 'right' | 'jump' | 'dash', active: boolean) {
    if (key === 'left') {
      if (active) this.held.add('ArrowLeft');
      else this.held.delete('ArrowLeft');
    } else if (key === 'right') {
      if (active) this.held.add('ArrowRight');
      else this.held.delete('ArrowRight');
    } else if (key === 'jump') {
      if (active && !this.jumpHeld) {
        sound.unlock();
        this.jumpBufferTimer = 0.125;
      } else if (!active && this.vy < -180 && this.dashTimer <= 0) {
        this.vy *= 0.56;
      }
      this.jumpHeld = active;
    } else if (key === 'dash' && active) {
      sound.unlock();
      this.tryDash();
    }
  }

  private inBounds(x: number, y: number): boolean {
    return x >= 0 && y >= 0 && x < this.level.width && y < this.level.height;
  }

  private setRawTile(x: number, y: number, tile: TileChar): boolean {
    if (!this.inBounds(x, y)) return false;
    // Keep single Spawn '@'
    if (tile === '@') {
      for (let ry = 0; ry < this.level.height; ry++) {
        const idx = this.level.rows[ry].indexOf('@');
        if (idx !== -1 && (idx !== x || ry !== y)) {
          this.level.rows[ry] = this.level.rows[ry].slice(0, idx) + '.' + this.level.rows[ry].slice(idx + 1);
          this.callbacks.onEditorTileChange?.(idx, ry, '.');
        }
      }
    }
    const row = this.level.rows[y];
    if (row[x] === tile) return false;
    this.level.rows[y] = row.slice(0, x) + tile + row.slice(x + 1);
    this.callbacks.onEditorTileChange?.(x, y, tile);
    return true;
  }

  private paintTile(x: number, y: number, tile: TileChar) {
    if (this.setRawTile(x, y, tile)) {
      this.strokeChanged = true;
      if (tile === '.') sound.erase();
      else sound.place();
    }
  }

  private floodFill(sx: number, sy: number, replacement: TileChar) {
    const target = this.getTile(sx, sy);
    if (target === replacement) return;
    const queue: [number, number][] = [[sx, sy]];
    const seen = new Set<string>();
    let count = 0;
    while (queue.length > 0 && count < 450) {
      const [x, y] = queue.shift()!;
      const k = `${x},${y}`;
      if (seen.has(k) || !this.inBounds(x, y)) continue;
      seen.add(k);
      if (this.getTile(x, y) !== target) continue;
      this.setRawTile(x, y, replacement);
      count++;
      queue.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
    }
  }

  private tryDash() {
    if (!this.dashAvailable || this.dashCooldown > 0 || this.deadRespawnTimer > 0 || this.completed) return;
    this.dashAvailable = false;
    this.dashTimer = 0.145;
    this.dashCooldown = 0.34;
    const moveRight = this.held.has('ArrowRight') || this.held.has('KeyD');
    const moveLeft = this.held.has('ArrowLeft') || this.held.has('KeyA');
    this.dashDir = moveRight ? 1 : moveLeft ? -1 : this.facing;
    this.facing = this.dashDir;
    this.vx = this.dashDir * 610;
    this.vy = 0;
    this.squashX = 1.32;
    this.squashY = 0.72;
    this.shakeMag = Math.max(this.shakeMag, 4.5);
    sound.dash();
    this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, this.skin.visorColor, 10, 170);
  }

  private spawnBurst(x: number, y: number, color: string, count: number, speed: number, gravity = 420) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.35 + Math.random() * 0.65) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        size: 3 + Math.random() * 4.5,
        color,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        gravity,
      });
    }
  }

  private addFloatText(x: number, y: number, text: string, color: string) {
    this.floatingTexts.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  private startLoop() {
    this.lastTs = performance.now();
    const tick = (ts: number) => {
      const rawDt = (ts - this.lastTs) / 1000;
      this.lastTs = ts;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

      this.update(dt);
      this.render();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private update(dt: number) {
    this.worldTime += dt;

    // Ambient motes always drift
    for (const m of this.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt + Math.sin(this.worldTime * 1.4 + m.phase) * 8 * dt;
      if (m.x < -20) m.x = this.viewW + 20;
      if (m.y > this.viewH + 20) {
        m.y = -20;
        m.x = Math.random() * this.viewW;
      }
    }

    // Decay screen shake
    this.shakeMag = Math.max(0, this.shakeMag - dt * 26);

    // Hitstop pause for crisp impact feel
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.mode === 'title') {
      // Gentle cinematic camera sweep over the active world
      const worldW = this.level.width * TILE_SIZE;
      const maxCamX = Math.max(0, worldW - this.viewW / this.zoom);
      this.camX = maxCamX * (0.5 - 0.5 * Math.cos(this.worldTime * 0.14));
      this.camY = Math.max(0, this.level.height * TILE_SIZE - this.viewH / this.zoom - 24);
      this.updateEntities(dt);
      return;
    }

    if (this.mode === 'edit') {
      const panSpeed = 520 / this.zoom;
      if (this.held.has('KeyA') || this.held.has('ArrowLeft')) this.camX -= panSpeed * dt;
      if (this.held.has('KeyD') || this.held.has('ArrowRight')) this.camX += panSpeed * dt;
      if (this.held.has('KeyW') || this.held.has('ArrowUp')) this.camY -= panSpeed * dt;
      if (this.held.has('KeyS') || this.held.has('ArrowDown')) this.camY += panSpeed * dt;
      this.clampEditorCamera();
      this.updateParticles(dt);
      return;
    }

    // Play mode
    this.updateEntities(dt);
    this.updateRemotePlayers(dt);

    if (!this.frozen && !this.completed) {
      this.elapsedMs += dt * 1000;
      this.updatePlayer(dt);
    }

    this.updateParticles(dt);
    this.centerCameraOnPlayer(false, dt);

    // Throttled HUD updates
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    // Throttled multiplayer network broadcast (~24Hz)
    this.netEmitAccum += dt;
    if (this.netEmitAccum >= 0.042 && this.callbacks.onPlayerStateNet) {
      this.netEmitAccum = 0;
      this.callbacks.onPlayerStateNet({
        x: Math.round(this.px * 10) / 10,
        y: Math.round(this.py * 10) / 10,
        vx: Math.round(this.vx),
        vy: Math.round(this.vy),
        facing: this.facing,
        anim: this.anim,
        gems: this.gems,
        stars: this.stars,
        deaths: this.deaths,
      });
    }
  }

  private updateEntities(dt: number) {
    // Moving platforms
    for (const p of this.movingPlats) {
      p.prevX = p.x;
      p.prevY = p.y;
      const offset = Math.sin(this.worldTime * p.speed + p.phase) * p.range * 0.5;
      if (p.axis === 'H') p.x = p.baseX + offset;
      else p.y = p.baseY + offset;
    }

    // Spring recovery
    this.springTimers.forEach((v, k) => {
      const next = v - dt * 5;
      if (next <= 0) this.springTimers.delete(k);
      else this.springTimers.set(k, next);
    });

    // Crumble states
    this.crumbles.forEach((c, key) => {
      if (c.phase === 'shaking') {
        c.timer += dt;
        if (c.timer >= 0.48) {
          c.phase = 'broken';
          c.timer = 0;
          const [tx, ty] = key.split(',').map(Number);
          this.spawnBurst(tx * TILE_SIZE + TILE_SIZE / 2, ty * TILE_SIZE + TILE_SIZE / 2, '#a38063', 10, 140);
          sound.crumble();
        }
      } else if (c.phase === 'broken') {
        c.timer += dt;
        if (c.timer >= 3.2) {
          c.phase = 'idle';
          c.timer = 0;
        }
      }
    });

    // Patrol crawlers
    for (const e of this.crawlers) {
      if (!e.alive) {
        e.respawnTimer -= dt;
        if (e.respawnTimer <= 0) e.alive = true;
        continue;
      }
      e.squash += (1 - e.squash) * Math.min(1, dt * 10);
      e.x += e.vx * e.dir * dt;
      // Turn at wall, edge, or range limit
      const aheadTx = Math.floor((e.x + e.dir * 16) / TILE_SIZE);
      const bodyTy = Math.floor((e.y - 10) / TILE_SIZE);
      const groundTy = Math.floor((e.y + 4) / TILE_SIZE);
      if (
        e.x < e.minX ||
        e.x > e.maxX ||
        this.isSolid(aheadTx, bodyTy) ||
        (!this.isSolid(aheadTx, groundTy) && this.getTile(aheadTx, groundTy) !== 'P')
      ) {
        e.dir *= -1;
      }
    }
  }

  private updateRemotePlayers(dt: number) {
    const blend = Math.min(1, dt * 16);
    for (const p of this.remotePlayers.values()) {
      p.renderX = (p.renderX ?? p.x) + (p.x - (p.renderX ?? p.x)) * blend;
      p.renderY = (p.renderY ?? p.y) + (p.y - (p.renderY ?? p.y)) * blend;
    }
  }

  private updateParticles(dt: number) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y -= 42 * dt;
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      const a = this.afterimages[i];
      a.life -= dt;
      if (a.life <= 0) this.afterimages.splice(i, 1);
    }
  }

  private updatePlayer(dt: number) {
    if (this.deadRespawnTimer > 0) {
      this.deadRespawnTimer -= dt;
      if (this.deadRespawnTimer <= 0) {
        this.resetPlayerToSpawn(false);
        this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, '#38bdf8', 12, 160, 120);
      }
      return;
    }

    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboCount = 0;
    }

    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
    this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 14);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 14);

    const moveLeft = this.held.has('ArrowLeft') || this.held.has('KeyA');
    const moveRight = this.held.has('ArrowRight') || this.held.has('KeyD');
    const moveUp = this.held.has('ArrowUp') || this.held.has('KeyW');
    const moveDown = this.held.has('ArrowDown') || this.held.has('KeyS');
    const inputX = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    // Check ladder overlap
    const centerTx = Math.floor((this.px + this.pw / 2) / TILE_SIZE);
    const bodyTy = Math.floor((this.py + this.ph / 2) / TILE_SIZE);
    const onLadder = this.getTile(centerTx, bodyTy) === '=';

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.dashDir * 610;
      this.vy = 0;
      if (Math.random() < 0.7) {
        this.afterimages.push({
          x: this.px + this.pw / 2,
          y: this.py + this.ph,
          facing: this.facing,
          anim: 'dash',
          life: 0.16,
          maxLife: 0.16,
        });
      }
    } else if (onLadder && (moveUp || moveDown)) {
      this.vx = inputX * 190;
      this.vy = moveUp ? -220 : 220;
      this.dashAvailable = true;
    } else {
      // Horizontal movement with crisp acceleration & ice slide
      const maxSpeed = 315;
      const accel = this.grounded ? (this.onIce ? 520 : 2400) : 1650;
      const friction = this.grounded ? (this.onIce ? 140 : 2200) : 520;
      if (inputX !== 0) {
        this.facing = inputX;
        const target = inputX * maxSpeed;
        if (Math.abs(this.vx) <= maxSpeed || Math.sign(this.vx) !== inputX) {
          this.vx += Math.sign(target - this.vx) * Math.min(Math.abs(target - this.vx), accel * dt);
        }
      } else {
        const drop = Math.min(Math.abs(this.vx), friction * dt);
        this.vx -= Math.sign(this.vx) * drop;
      }

      // Gravity
      const grav = this.wallDir !== 0 && this.vy > 0 && !this.grounded ? 420 : 1580;
      this.vy = Math.min(this.wallDir !== 0 && this.vy > 0 ? 165 : 780, this.vy + grav * dt);
    }

    // Coyote time tracking
    if (this.grounded) {
      this.coyoteTimer = 0.115;
      this.dashAvailable = true;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // Jump / Wall Jump execution (buffered + coyote)
    if (this.jumpBufferTimer > 0) {
      if (this.coyoteTimer > 0) {
        this.vy = -605;
        this.grounded = false;
        this.coyoteTimer = 0;
        this.jumpBufferTimer = 0;
        this.dashTimer = 0;
        this.squashX = 0.78;
        this.squashY = 1.24;
        sound.jump();
        this.spawnBurst(this.px + this.pw / 2, this.py + this.ph, 'rgba(255,255,255,0.7)', 6, 85, 160);
      } else if (this.wallDir !== 0) {
        this.vy = -575;
        this.vx = -this.wallDir * 340;
        this.facing = -this.wallDir;
        this.jumpBufferTimer = 0;
        this.dashTimer = 0;
        this.dashAvailable = true;
        this.squashX = 0.76;
        this.squashY = 1.25;
        sound.wallJump();
        this.spawnBurst(
          this.px + (this.wallDir > 0 ? this.pw : 0),
          this.py + this.ph * 0.6,
          '#e2e8f0',
          6,
          100
        );
      }
    }

    // Horizontal move & collision
    const wasGrounded = this.grounded;
    this.px += this.vx * dt;
    this.resolveHorizontalCollisions();

    // Vertical move & collision
    const prevBottom = this.py + this.ph;
    this.py += this.vy * dt;
    this.grounded = false;
    this.onIce = false;
    this.resolveVerticalCollisions(prevBottom);

    // Moving platforms carry & solid top landing
    for (const p of this.movingPlats) {
      const overlapsX = this.px + this.pw > p.x + 2 && this.px < p.x + p.w - 2;
      if (overlapsX && this.vy >= 0 && prevBottom <= p.prevY + 10 && this.py + this.ph >= p.y) {
        this.py = p.y - this.ph;
        if (!wasGrounded && this.vy > 180) {
          this.squashX = 1.22;
          this.squashY = 0.78;
          sound.land(this.vy / 700);
        }
        this.vy = 0;
        this.grounded = true;
        this.px += p.x - p.prevX;
      }
    }

    // Wall detection for wall-slide / wall-jump
    this.wallDir = 0;
    if (!this.grounded && this.dashTimer <= 0) {
      const midTop = Math.floor((this.py + 8) / TILE_SIZE);
      const midBot = Math.floor((this.py + this.ph - 8) / TILE_SIZE);
      const rightTx = Math.floor((this.px + this.pw + 2) / TILE_SIZE);
      const leftTx = Math.floor((this.px - 2) / TILE_SIZE);
      if (moveRight && (this.isSolid(rightTx, midTop) || this.isSolid(rightTx, midBot))) {
        this.wallDir = 1;
      } else if (moveLeft && (this.isSolid(leftTx, midTop) || this.isSolid(leftTx, midBot))) {
        this.wallDir = -1;
      }
    }

    if (!wasGrounded && this.grounded) {
      this.squashX = 1.22;
      this.squashY = 0.8;
      sound.land(0.7);
    }

    // World bounds clamp left/right
    if (this.px < 0) {
      this.px = 0;
      this.vx = 0;
    }
    const maxPx = this.level.width * TILE_SIZE - this.pw;
    if (this.px > maxPx) {
      this.px = maxPx;
      this.vx = 0;
    }

    // Interaction checks (collectibles, pads, hazards, doors, goal)
    this.checkTileInteractions();
    this.checkEntityInteractions();

    // Determine animation state
    if (this.dashTimer > 0) this.anim = 'dash';
    else if (this.wallDir !== 0 && !this.grounded) this.anim = 'wall';
    else if (!this.grounded) this.anim = this.vy < 0 ? 'jump' : 'fall';
    else if (Math.abs(this.vx) > 22) this.anim = 'run';
    else this.anim = 'idle';
  }

  private resolveHorizontalCollisions() {
    const topTy = Math.floor((this.py + 4) / TILE_SIZE);
    const botTy = Math.floor((this.py + this.ph - 4) / TILE_SIZE);

    if (this.vx > 0) {
      const rightTx = Math.floor((this.px + this.pw) / TILE_SIZE);
      for (let ty = topTy; ty <= botTy; ty++) {
        if (this.isSolid(rightTx, ty)) {
          if (this.getTile(rightTx, ty) === 'D' && this.unlockedDoors) continue;
          this.px = rightTx * TILE_SIZE - this.pw;
          this.vx = 0;
          break;
        }
      }
    } else if (this.vx < 0) {
      const leftTx = Math.floor(this.px / TILE_SIZE);
      for (let ty = topTy; ty <= botTy; ty++) {
        if (this.isSolid(leftTx, ty)) {
          this.px = (leftTx + 1) * TILE_SIZE;
          this.vx = 0;
          break;
        }
      }
    }
  }

  private resolveVerticalCollisions(prevBottom: number) {
    const leftTx = Math.floor((this.px + 3) / TILE_SIZE);
    const rightTx = Math.floor((this.px + this.pw - 3) / TILE_SIZE);

    if (this.vy >= 0) {
      const botTy = Math.floor((this.py + this.ph) / TILE_SIZE);
      for (let tx = leftTx; tx <= rightTx; tx++) {
        const ch = this.getTile(tx, botTy);
        if (this.isSolid(tx, botTy)) {
          this.py = botTy * TILE_SIZE - this.ph;
          this.vy = 0;
          this.grounded = true;
          if (ch === 'I') this.onIce = true;
          if (ch === 'C') {
            const c = this.crumbles.get(`${tx},${botTy}`);
            if (c && c.phase === 'idle') {
              c.phase = 'shaking';
              c.timer = 0;
            }
          }
          return;
        }
        // One-way bridge 'P'
        if (ch === 'P' && this.dropThroughTimer <= 0) {
          const tileTop = botTy * TILE_SIZE;
          if (prevBottom <= tileTop + 10) {
            this.py = tileTop - this.ph;
            this.vy = 0;
            this.grounded = true;
            return;
          }
        }
      }
    } else {
      const topTy = Math.floor(this.py / TILE_SIZE);
      for (let tx = leftTx; tx <= rightTx; tx++) {
        if (this.isSolid(tx, topTy)) {
          this.py = (topTy + 1) * TILE_SIZE;
          this.vy = 0;
          return;
        }
      }
    }
  }

  private checkTileInteractions() {
    const x0 = Math.floor((this.px + 4) / TILE_SIZE);
    const x1 = Math.floor((this.px + this.pw - 4) / TILE_SIZE);
    const y0 = Math.floor((this.py + 4) / TILE_SIZE);
    const y1 = Math.floor((this.py + this.ph - 2) / TILE_SIZE);

    for (let ty = y0; ty <= y1; ty++) {
      for (let tx = x0; tx <= x1; tx++) {
        const ch = this.getTile(tx, ty);
        const key = `${tx},${ty}`;
        const cx = tx * TILE_SIZE + TILE_SIZE / 2;
        const cy = ty * TILE_SIZE + TILE_SIZE / 2;

        if (ch === 'o' && !this.collected.has(key)) {
          this.collected.add(key);
          this.gems++;
          this.comboCount++;
          this.comboTimer = 2.2;
          this.dashAvailable = true;
          sound.gem(this.comboCount);
          this.spawnBurst(cx, cy, '#38bdf8', 7, 130, 120);
          this.addFloatText(cx, cy - 12, this.comboCount > 1 ? `×${this.comboCount}` : '+1', '#7dd3fc');
        } else if (ch === '*' && !this.collected.has(key)) {
          this.collected.add(key);
          this.stars++;
          sound.star();
          this.hitstopTimer = 0.035;
          this.spawnBurst(cx, cy, '#fde047', 18, 220, 140);
          this.addFloatText(cx, cy - 16, '★ STAR', '#fde047');
        } else if (ch === 'k' && !this.collected.has(key)) {
          this.collected.add(key);
          this.unlockedDoors = true;
          sound.key();
          sound.door();
          this.spawnBurst(cx, cy, '#fbbf24', 16, 180, 120);
          this.addFloatText(cx, cy - 16, 'UNLOCKED', '#fde047');
        } else if (ch === 'K' && this.activeCheckpointKey !== key) {
          this.activeCheckpointKey = key;
          sound.checkpoint();
          this.spawnBurst(cx, cy - 8, '#10b981', 14, 150, 140);
          this.addFloatText(cx, cy - 20, 'CHECKPOINT', '#6ee7b7');
        } else if (ch === 'S') {
          if (this.vy >= -40) {
            this.vy = -850;
            this.grounded = false;
            this.dashAvailable = true;
            this.dashTimer = 0;
            this.squashX = 0.72;
            this.squashY = 1.32;
            this.shakeMag = Math.max(this.shakeMag, 4);
            this.springTimers.set(key, 1);
            sound.spring();
            this.spawnBurst(cx, ty * TILE_SIZE + TILE_SIZE - 14, '#fbbf24', 10, 160, 180);
          }
        } else if (ch === 'R' && this.py + this.ph > ty * TILE_SIZE + TILE_SIZE - 18) {
          this.vx = Math.max(this.vx, 580);
          this.facing = 1;
        } else if (ch === 'Q' && this.py + this.ph > ty * TILE_SIZE + TILE_SIZE - 18) {
          this.vx = Math.min(this.vx, -580);
          this.facing = -1;
        } else if (ch === '^' && this.py + this.ph > ty * TILE_SIZE + TILE_SIZE - 18) {
          this.killPlayer();
          return;
        } else if (ch === 'v' && this.py < ty * TILE_SIZE + 18) {
          this.killPlayer();
          return;
        } else if (ch === 'L') {
          this.killPlayer();
          return;
        } else if (ch === 'E' && !this.completed) {
          this.completeLevel();
          return;
        }
      }
    }

    // Bottom fall-out safety
    if (this.py > this.level.height * TILE_SIZE + 80) {
      this.killPlayer();
    }
  }

  private checkEntityInteractions() {
    const pcx = this.px + this.pw / 2;
    const pcy = this.py + this.ph / 2;

    for (const e of this.crawlers) {
      if (!e.alive) continue;
      const dx = Math.abs(pcx - e.x);
      const dy = Math.abs(pcy - (e.y - 12));
      if (dx < 24 && dy < 26) {
        if (this.vy > 40 && this.py + this.ph - 10 < e.y - 8) {
          // Stomp!
          e.alive = false;
          e.respawnTimer = 6;
          this.vy = this.jumpHeld ? -580 : -430;
          this.dashAvailable = true;
          this.squashX = 1.24;
          this.squashY = 0.78;
          this.hitstopTimer = 0.045;
          this.shakeMag = Math.max(this.shakeMag, 6);
          sound.stomp();
          this.spawnBurst(e.x, e.y - 12, '#fb7185', 14, 210);
          this.addFloatText(e.x, e.y - 26, 'BONK!', '#fda4af');
        } else {
          this.killPlayer();
          return;
        }
      }
    }

    for (const saw of this.saws) {
      const dist = Math.hypot(pcx - saw.x, pcy - saw.y);
      if (dist < saw.radius + 10) {
        this.killPlayer();
        return;
      }
    }
  }

  private killPlayer() {
    if (this.deadRespawnTimer > 0 || this.completed) return;
    this.deaths++;
    this.deadRespawnTimer = 0.55;
    this.hitstopTimer = 0.055;
    this.shakeMag = 10;
    sound.death();
    this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, this.skin.primaryColor, 20, 260, 320);
    this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, '#f8fafc', 10, 180, 180);
  }

  private completeLevel() {
    this.completed = true;
    this.shakeMag = 6;
    sound.victory();
    this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, '#fde047', 28, 280, 220);
    this.spawnBurst(this.px + this.pw / 2, this.py + this.ph / 2, '#38bdf8', 22, 240, 200);
    this.emitHud();
    this.callbacks.onLevelComplete({
      elapsedMs: Math.round(this.elapsedMs),
      gems: this.gems,
      totalGems: this.level.gemCount,
      stars: this.stars,
      totalStars: this.level.starCount,
      deaths: this.deaths,
    });
  }

  private centerCameraOnPlayer(instant: boolean, dt = 0.016) {
    const viewWorldW = this.viewW / this.zoom;
    const viewWorldH = this.viewH / this.zoom;
    const worldW = this.level.width * TILE_SIZE;
    const worldH = this.level.height * TILE_SIZE;
    const lookAhead = this.facing * 52;
    let targetX = this.px + this.pw / 2 + lookAhead - viewWorldW * 0.45;
    let targetY = this.py + this.ph / 2 - viewWorldH * 0.56;
    targetX = Math.max(0, Math.min(Math.max(0, worldW - viewWorldW), targetX));
    targetY = Math.max(0, Math.min(Math.max(0, worldH - viewWorldH), targetY));

    if (instant) {
      this.camX = targetX;
      this.camY = targetY;
    } else {
      const k = Math.min(1, dt * 7.5);
      this.camX += (targetX - this.camX) * k;
      this.camY += (targetY - this.camY) * k;
    }
  }

  private clampEditorCamera() {
    const pad = TILE_SIZE * 4;
    const worldW = this.level.width * TILE_SIZE;
    const worldH = this.level.height * TILE_SIZE;
    this.camX = Math.max(-pad, Math.min(worldW - this.viewW / this.zoom + pad, this.camX));
    this.camY = Math.max(-pad, Math.min(worldH - this.viewH / this.zoom + pad, this.camY));
  }

  private emitHud() {
    this.callbacks.onHudUpdate({
      gems: this.gems,
      totalGems: this.level.gemCount,
      stars: this.stars,
      totalStars: this.level.starCount,
      elapsedMs: this.elapsedMs,
      deaths: this.deaths,
      hasKey: this.unlockedDoors,
      dashReady: this.dashAvailable && this.dashCooldown <= 0,
      checkpointActive: this.activeCheckpointKey !== null,
      comboCount: this.comboCount,
      zoom: this.zoom,
    });
  }

  // ==================== RENDER ====================
  private render() {
    const ctx = this.ctx;
    const theme = THEMES[this.level.theme] || THEMES.highlands;

    // 1. Full HD painted parallax background
    this.drawBackdrop(ctx, theme);

    // 2. Ambient biome motes (leaves / snow / dust / embers)
    this.drawAmbientMotes(ctx, theme);

    // 3. Camera transform with shake
    const sx = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const sy = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;

    ctx.save();
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.camX + sx, -this.camY + sy);

    // Subtle editor grid
    if (this.mode === 'edit') {
      this.drawEditorGrid(ctx);
    }

    // Visible tile range
    const startCol = Math.max(0, Math.floor(this.camX / TILE_SIZE) - 1);
    const endCol = Math.min(this.level.width - 1, Math.ceil((this.camX + this.viewW / this.zoom) / TILE_SIZE) + 1);
    const startRow = Math.max(0, Math.floor(this.camY / TILE_SIZE) - 1);
    const endRow = Math.min(this.level.height - 1, Math.ceil((this.camY + this.viewH / this.zoom) / TILE_SIZE) + 1);

    for (let y = startRow; y <= endRow; y++) {
      for (let x = startCol; x <= endCol; x++) {
        const ch = this.getTile(x, y);
        if (ch === '.') continue;
        const key = `${x},${y}`;

        // Hide collected collectibles & dynamic entities during play
        if (this.mode !== 'edit') {
          if ((ch === 'o' || ch === '*' || ch === 'k') && this.collected.has(key)) continue;
          if (ch === '@' || ch === 'H' || ch === 'V' || ch === 'e' || ch === 'O') continue;
          if (ch === 'C') {
            const c = this.crumbles.get(key);
            if (c && c.phase === 'broken') continue;
          }
        }

        const neighbors = {
          top: this.getTile(x, y - 1),
          bottom: this.getTile(x, y + 1),
          left: this.getTile(x - 1, y),
          right: this.getTile(x + 1, y),
        };

        let crumbleProgress = 0;
        if (ch === 'C') {
          const c = this.crumbles.get(key);
          if (c && c.phase === 'shaking') crumbleProgress = Math.min(1, c.timer / 0.48);
        } else if (ch === 'K') {
          crumbleProgress = this.activeCheckpointKey === key ? 1 : 0;
        }

        drawTile(ctx, ch, x * TILE_SIZE, y * TILE_SIZE, x, y, theme, this.worldTime, neighbors, {
          crumbleProgress,
          springCompress: this.springTimers.get(key) || 0,
          locked: !this.unlockedDoors,
        });
      }
    }

    // Dynamic entities in play/title modes
    if (this.mode !== 'edit') {
      for (const p of this.movingPlats) {
        drawMovingPlatform(ctx, p.x, p.y, p.w, p.h, theme);
      }
      for (const e of this.crawlers) {
        if (!e.alive) continue;
        drawCrawler(ctx, e.x, e.y, e.dir, this.worldTime, e.squash);
      }
      for (const saw of this.saws) {
        drawSaw(ctx, saw.x, saw.y, saw.radius, this.worldTime);
      }
    }

    // Dash afterimages
    for (const a of this.afterimages) {
      drawCharacter(ctx, {
        x: a.x,
        y: a.y,
        facing: a.facing,
        anim: a.anim,
        time: this.worldTime,
        skin: this.skin,
        opacity: (a.life / a.maxLife) * 0.45,
      });
    }

    // Remote multiplayer players
    if (this.mode === 'play') {
      for (const rp of this.remotePlayers.values()) {
        drawCharacter(ctx, {
          x: (rp.renderX ?? rp.x) + this.pw / 2,
          y: (rp.renderY ?? rp.y) + this.ph,
          facing: rp.facing,
          anim: rp.anim,
          time: this.worldTime,
          skin: rp.skin,
          opacity: 0.9,
          nameTag: rp.name,
          finished: rp.finished,
        });
      }
    }

    // Local player (only in play mode, or subtle preview at spawn on title)
    if (this.mode === 'play' && this.deadRespawnTimer <= 0) {
      drawCharacter(ctx, {
        x: this.px + this.pw / 2,
        y: this.py + this.ph,
        facing: this.facing,
        anim: this.anim,
        time: this.worldTime,
        skin: this.skin,
        squashX: this.squashX,
        squashY: this.squashY,
        hasKey: this.unlockedDoors,
        dashReady: this.dashAvailable,
      });
    } else if (this.mode === 'title') {
      drawCharacter(ctx, {
        x: this.spawnX + this.pw / 2,
        y: this.spawnY + this.ph,
        facing: 1,
        anim: 'idle',
        time: this.worldTime,
        skin: this.skin,
        scale: 1.05,
      });
    }

    // Editor hover & rect preview
    if (this.mode === 'edit' && this.editorHover) {
      if (this.editorTool === 'rect' && this.rectStart) {
        const x0 = Math.min(this.rectStart.x, this.editorHover.x);
        const x1 = Math.max(this.rectStart.x, this.editorHover.x);
        const y0 = Math.min(this.rectStart.y, this.editorHover.y);
        const y1 = Math.max(this.rectStart.y, this.editorHover.y);
        ctx.fillStyle = 'rgba(251, 191, 36, 0.24)';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.fillRect(x0 * TILE_SIZE, y0 * TILE_SIZE, (x1 - x0 + 1) * TILE_SIZE, (y1 - y0 + 1) * TILE_SIZE);
        ctx.strokeRect(x0 * TILE_SIZE, y0 * TILE_SIZE, (x1 - x0 + 1) * TILE_SIZE, (y1 - y0 + 1) * TILE_SIZE);
      } else {
        const hx = this.editorHover.x * TILE_SIZE;
        const hy = this.editorHover.y * TILE_SIZE;
        ctx.save();
        ctx.globalAlpha = 0.6;
        if (this.editorTool !== 'erase' && this.editorTool !== 'pick') {
          drawTile(ctx, this.selectedTile, hx, hy, this.editorHover.x, this.editorHover.y, theme, this.worldTime);
        }
        ctx.restore();
        ctx.strokeStyle = this.editorTool === 'erase' ? '#ef4444' : '#fde047';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(hx + 1, hy + 1, TILE_SIZE - 2, TILE_SIZE - 2);
      }
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * (p.life / p.maxLife)), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating score popups
    ctx.font = '700 14px "Outfit", system-ui, sans-serif';
    ctx.textAlign = 'center';
    for (const ft of this.floatingTexts) {
      ctx.globalAlpha = Math.max(0, ft.life / ft.maxLife);
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();

    // Subtle atmospheric vignette in play mode for crisp foreground contrast
    if (this.mode === 'title') {
      // Measured left-side calm scrim for Title lockup legibility
      const scrim = ctx.createLinearGradient(0, 0, this.viewW * 0.56, 0);
      scrim.addColorStop(0, 'rgba(9, 15, 28, 0.72)');
      scrim.addColorStop(0.55, 'rgba(9, 15, 28, 0.36)');
      scrim.addColorStop(1, 'rgba(9, 15, 28, 0)');
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private drawBackdrop(ctx: CanvasRenderingContext2D, theme: ThemeStyle) {
    // Graceful gradient base fallback
    const grad = ctx.createLinearGradient(0, 0, 0, this.viewH);
    grad.addColorStop(0, theme.skyTop);
    grad.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    const img = this.bgCache.get(theme.id);
    if (img && img.complete && img.naturalWidth > 0) {
      const imgAspect = img.naturalWidth / img.naturalHeight;
      const viewAspect = this.viewW / this.viewH;
      let drawW: number;
      let drawH: number;
      if (viewAspect > imgAspect) {
        drawW = this.viewW * 1.18;
        drawH = drawW / imgAspect;
      } else {
        drawH = this.viewH * 1.12;
        drawW = drawH * imgAspect;
      }
      const maxParallaxX = Math.max(0, drawW - this.viewW);
      const maxParallaxY = Math.max(0, drawH - this.viewH);
      const worldW = Math.max(1, this.level.width * TILE_SIZE - this.viewW / this.zoom);
      const worldH = Math.max(1, this.level.height * TILE_SIZE - this.viewH / this.zoom);
      const normX = Math.max(0, Math.min(1, this.camX / worldW));
      const normY = Math.max(0, Math.min(1, this.camY / worldH));
      ctx.drawImage(img, -normX * maxParallaxX, -normY * maxParallaxY, drawW, drawH);

      // Subtle atmospheric separation haze so foreground tiles pop in HD
      ctx.fillStyle = theme.fogTint;
      ctx.fillRect(0, 0, this.viewW, this.viewH);
    }
  }

  private drawAmbientMotes(ctx: CanvasRenderingContext2D, theme: ThemeStyle) {
    ctx.save();
    ctx.fillStyle = theme.ambientColor;
    for (const m of this.motes) {
      ctx.globalAlpha = theme.ambientType === 'snow' ? 0.55 : theme.ambientType === 'embers' ? 0.5 : 0.32;
      ctx.beginPath();
      if (theme.ambientType === 'leaves') {
        ctx.ellipse(m.x, m.y, m.size * 1.3, m.size * 0.7, this.worldTime + m.phase, 0, Math.PI * 2);
      } else {
        ctx.arc(m.x, m.y, m.size * 0.75, 0, Math.PI * 2);
      }
      ctx.fill();
    }
    ctx.restore();
  }

  private drawEditorGrid(ctx: CanvasRenderingContext2D) {
    const w = this.level.width * TILE_SIZE;
    const h = this.level.height * TILE_SIZE;
    ctx.fillStyle = 'rgba(10, 15, 28, 0.22)';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(248, 250, 252, 0.14)';
    ctx.lineWidth = 1 / this.zoom;
    ctx.beginPath();
    for (let x = 0; x <= this.level.width; x++) {
      ctx.moveTo(x * TILE_SIZE, 0);
      ctx.lineTo(x * TILE_SIZE, h);
    }
    for (let y = 0; y <= this.level.height; y++) {
      ctx.moveTo(0, y * TILE_SIZE);
      ctx.lineTo(w, y * TILE_SIZE);
    }
    ctx.stroke();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 2 / this.zoom;
    ctx.strokeRect(0, 0, w, h);
  }
}
