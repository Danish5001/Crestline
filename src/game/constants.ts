import { LevelTheme, SkinArchetype, SkinConfig, SkinHeadgear, SkinTrail, SkinVisorStyle, TileChar } from './types';

export const TILE_SIZE = 48;

export interface ThemeStyle {
  id: LevelTheme;
  label: string;
  bgImage: string;
  skyTop: string;
  skyBottom: string;
  fogTint: string;
  stoneBase: string;
  stoneDark: string;
  stoneLight: string;
  grassTop: string;
  grassMid: string;
  grassHighlight: string;
  brickBase: string;
  brickMortar: string;
  platformWood: string;
  platformDark: string;
  accent: string;
  ambientColor: string;
  ambientType: 'leaves' | 'dust' | 'snow' | 'embers';
}

export const THEMES: Record<LevelTheme, ThemeStyle> = {
  highlands: {
    id: 'highlands',
    label: 'Sunlit Highlands',
    bgImage: '/src/assets/images/bg_sunlit_highlands_1797710673758.jpg',
    skyTop: '#2b77b2',
    skyBottom: '#b9e2ec',
    fogTint: 'rgba(218, 240, 245, 0.14)',
    stoneBase: '#7c7666',
    stoneDark: '#524e43',
    stoneLight: '#a69f8b',
    grassTop: '#56b847',
    grassMid: '#3a9133',
    grassHighlight: '#8de069',
    brickBase: '#c6b694',
    brickMortar: '#8b7b5d',
    platformWood: '#9b6b3e',
    platformDark: '#694423',
    accent: '#f59e0b',
    ambientColor: '#e2f7d4',
    ambientType: 'leaves',
  },
  canyon: {
    id: 'canyon',
    label: 'Amber Canyon',
    bgImage: '/src/assets/images/bg_amber_canyon_1797710675061.jpg',
    skyTop: '#4c5f7a',
    skyBottom: '#f2b880',
    fogTint: 'rgba(246, 186, 128, 0.14)',
    stoneBase: '#9e5c3e',
    stoneDark: '#6d3b25',
    stoneLight: '#c9825c',
    grassTop: '#d49a52',
    grassMid: '#ad7236',
    grassHighlight: '#f0be7a',
    brickBase: '#c77f4e',
    brickMortar: '#7e4826',
    platformWood: '#7a4f36',
    platformDark: '#4f301e',
    accent: '#fb923c',
    ambientColor: '#fde6c4',
    ambientType: 'dust',
  },
  frost: {
    id: 'frost',
    label: 'Frost Summit',
    bgImage: '/src/assets/images/bg_frost_summit_1797710674881.jpg',
    skyTop: '#40709e',
    skyBottom: '#c9eaf6',
    fogTint: 'rgba(210, 240, 255, 0.16)',
    stoneBase: '#5d738a',
    stoneDark: '#3c4e61',
    stoneLight: '#8ba4bd',
    grassTop: '#eef7fc',
    grassMid: '#c4dfef',
    grassHighlight: '#ffffff',
    brickBase: '#87a8c2',
    brickMortar: '#516d85',
    platformWood: '#6d8299',
    platformDark: '#435568',
    accent: '#38bdf8',
    ambientColor: '#f0faff',
    ambientType: 'snow',
  },
  citadel: {
    id: 'citadel',
    label: 'Dusk Citadel',
    bgImage: '/src/assets/images/bg_dusk_citadel_1797710675504.jpg',
    skyTop: '#1d2444',
    skyBottom: '#935875',
    fogTint: 'rgba(130, 88, 128, 0.16)',
    stoneBase: '#424961',
    stoneDark: '#262b3d',
    stoneLight: '#697291',
    grassTop: '#56648a',
    grassMid: '#3a4666',
    grassHighlight: '#7c8eb8',
    brickBase: '#525b78',
    brickMortar: '#2e3447',
    platformWood: '#6b4c47',
    platformDark: '#422c29',
    accent: '#fbbf24',
    ambientColor: '#ffd285',
    ambientType: 'embers',
  },
};

export interface TileMeta {
  char: TileChar;
  label: string;
  category: 'terrain' | 'mech' | 'items' | 'hazards' | 'flow';
  shortKey?: string;
}

export const TILE_CATALOG: TileMeta[] = [
  { char: 'G', label: 'Turf', category: 'terrain', shortKey: '1' },
  { char: '#', label: 'Stone', category: 'terrain', shortKey: '2' },
  { char: 'B', label: 'Brick', category: 'terrain', shortKey: '3' },
  { char: 'I', label: 'Ice', category: 'terrain', shortKey: '4' },
  { char: 'P', label: 'Bridge', category: 'terrain', shortKey: '5' },
  { char: '=', label: 'Ladder', category: 'terrain' },

  { char: 'C', label: 'Crumble', category: 'mech', shortKey: '6' },
  { char: 'S', label: 'Spring', category: 'mech', shortKey: '7' },
  { char: 'H', label: 'Slide ↔', category: 'mech' },
  { char: 'V', label: 'Slide ↕', category: 'mech' },
  { char: 'R', label: 'Boost →', category: 'mech' },
  { char: 'Q', label: 'Boost ←', category: 'mech' },

  { char: 'o', label: 'Gem', category: 'items', shortKey: '8' },
  { char: '*', label: 'Star', category: 'items' },
  { char: 'k', label: 'Key', category: 'items' },
  { char: 'D', label: 'Door', category: 'items' },

  { char: '^', label: 'Spikes', category: 'hazards', shortKey: '9' },
  { char: 'v', label: 'Top Spikes', category: 'hazards' },
  { char: 'e', label: 'Crawler', category: 'hazards' },
  { char: 'O', label: 'Saw Orb', category: 'hazards' },
  { char: 'L', label: 'Magma', category: 'hazards' },

  { char: '@', label: 'Spawn', category: 'flow' },
  { char: 'K', label: 'Checkpt', category: 'flow' },
  { char: 'E', label: 'Goal', category: 'flow' },
];

export const ARCHETYPE_OPTIONS: { id: SkinArchetype; label: string }[] = [
  { id: 'runner', label: 'Runner' },
  { id: 'knight', label: 'Knight' },
  { id: 'ranger', label: 'Ranger' },
  { id: 'robot', label: 'Bot' },
  { id: 'fox', label: 'Fox' },
  { id: 'astronaut', label: 'Astro' },
];

export const HEADGEAR_OPTIONS: { id: SkinHeadgear; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'headband', label: 'Band' },
  { id: 'crown', label: 'Crown' },
  { id: 'cap', label: 'Cap' },
  { id: 'horns', label: 'Horns' },
  { id: 'wizard', label: 'Hat' },
  { id: 'halo', label: 'Halo' },
  { id: 'antenna', label: 'Antenna' },
];

export const TRAIL_OPTIONS: { id: SkinTrail; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'scarf', label: 'Scarf' },
  { id: 'cape', label: 'Cape' },
  { id: 'jetpack', label: 'Jetpack' },
  { id: 'comet', label: 'Comet' },
];

export const VISOR_OPTIONS: { id: SkinVisorStyle; label: string }[] = [
  { id: 'classic', label: 'Classic' },
  { id: 'visor', label: 'Visor' },
  { id: 'determined', label: 'Focused' },
  { id: 'happy', label: 'Cheer' },
  { id: 'cyclops', label: 'Core' },
];

export const SKIN_PALETTE_SWATCHES = [
  '#f59e0b', '#ef4444', '#10b981', '#0ea5e9',
  '#6366f1', '#ec4899', '#f8fafc', '#1e293b',
  '#14b8a6', '#d97706', '#7c3aed', '#64748b',
];

export const DEFAULT_SKIN: SkinConfig = {
  archetype: 'runner',
  primaryColor: '#f59e0b',
  secondaryColor: '#1e293b',
  visorColor: '#38bdf8',
  accentColor: '#ef4444',
  headgear: 'headband',
  trail: 'scarf',
  visorStyle: 'classic',
};

export const SKIN_PRESETS: { name: string; skin: SkinConfig }[] = [
  {
    name: 'Trailblazer',
    skin: DEFAULT_SKIN,
  },
  {
    name: 'Gilded Knight',
    skin: {
      archetype: 'knight',
      primaryColor: '#e2e8f0',
      secondaryColor: '#334155',
      visorColor: '#fbbf24',
      accentColor: '#dc2626',
      headgear: 'crown',
      trail: 'cape',
      visorStyle: 'determined',
    },
  },
  {
    name: 'Moss Ranger',
    skin: {
      archetype: 'ranger',
      primaryColor: '#10b981',
      secondaryColor: '#064e3b',
      visorColor: '#fef08a',
      accentColor: '#f59e0b',
      headgear: 'cap',
      trail: 'scarf',
      visorStyle: 'classic',
    },
  },
  {
    name: 'Cinder Fox',
    skin: {
      archetype: 'fox',
      primaryColor: '#f97316',
      secondaryColor: '#fff7ed',
      visorColor: '#38bdf8',
      accentColor: '#0f172a',
      headgear: 'none',
      trail: 'comet',
      visorStyle: 'happy',
    },
  },
  {
    name: 'Alloy Bot',
    skin: {
      archetype: 'robot',
      primaryColor: '#94a3b8',
      secondaryColor: '#0f172a',
      visorColor: '#2dd4bf',
      accentColor: '#38bdf8',
      headgear: 'antenna',
      trail: 'jetpack',
      visorStyle: 'visor',
    },
  },
  {
    name: 'Starwalker',
    skin: {
      archetype: 'astronaut',
      primaryColor: '#f8fafc',
      secondaryColor: '#334155',
      visorColor: '#f59e0b',
      accentColor: '#0ea5e9',
      headgear: 'halo',
      trail: 'jetpack',
      visorStyle: 'visor',
    },
  },
];
