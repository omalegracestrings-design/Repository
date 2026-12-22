export type TileKind = 'ground' | 'wall' | 'grass' | 'ruin' | 'bush' | 'sand' | 'water';

export interface LevelTheme {
  sky: [string, string];
  ground: string;
  groundAlt: string;
  grid: string;
  border: string;
  wallTop: string;
  wallBody: string;
  blockTop: string;
  blockBody: string;
  blockEdge: string;
  accent: string;
  name: string;
}

export const LEVEL_THEMES: LevelTheme[] = [
  {
    name: 'Meadow Grove',
    sky: ['#8ED8F8', '#DCF4FF'],
    ground: '#7FCB6F',
    groundAlt: '#93D682',
    grid: 'rgba(60,140,60,0.18)',
    border: '#4C9A45',
    wallTop: '#A9B8C4',
    wallBody: '#8B9BAA',
    blockTop: '#D8A05C',
    blockBody: '#C08A4C',
    blockEdge: '#9A6B36',
    accent: '#F59E0B',
  },
  {
    name: 'Sunlit Ruins',
    sky: ['#9BD9F0', '#FDF2D2'],
    ground: '#E8C97F',
    groundAlt: '#F0D68F',
    grid: 'rgba(180,140,60,0.18)',
    border: '#C9A050',
    wallTop: '#EFE3C8',
    wallBody: '#D9C9A6',
    blockTop: '#C9B090',
    blockBody: '#B49B76',
    blockEdge: '#8F7A55',
    accent: '#E67E22',
  },
  {
    name: 'Palm Cove',
    sky: ['#7FCDEF', '#E2F7FF'],
    ground: '#F5E3B0',
    groundAlt: '#F8EABF',
    grid: 'rgba(200,160,80,0.2)',
    border: '#56B4D3',
    wallTop: '#FFD9A0',
    wallBody: '#F0BE7C',
    blockTop: '#7CC97E',
    blockBody: '#5FAE62',
    blockEdge: '#3F8A44',
    accent: '#0EA5A4',
  },
  {
    name: 'Highland Falls',
    sky: ['#A8DEF5', '#EFFAFF'],
    ground: '#8FD07E',
    groundAlt: '#A0D98D',
    grid: 'rgba(70,150,70,0.18)',
    border: '#3E8E52',
    wallTop: '#C7CFD8',
    wallBody: '#A7B2BE',
    blockTop: '#9FBEDD',
    blockBody: '#86A8CC',
    blockEdge: '#6385AB',
    accent: '#2563EB',
  },
  {
    name: 'Golden Caverns',
    sky: ['#FBE6A9', '#FFF7DD'],
    ground: '#E3B667',
    groundAlt: '#EBC476',
    grid: 'rgba(160,110,40,0.2)',
    border: '#B48A3E',
    wallTop: '#E8D9BC',
    wallBody: '#C9B592',
    blockTop: '#D4A85C',
    blockBody: '#BD9248',
    blockEdge: '#8F6C2E',
    accent: '#D97706',
  },
];

export interface LevelDef {
  index: number;
  cols: number;
  rows: number;
  enemies: number;
  blockDensity: number;
  sparks: number;
}

export function levelDef(index: number): LevelDef {
  const n = Math.max(0, index);
  return {
    index: n,
    cols: Math.min(21, 15 + Math.floor(n / 2) * 2),
    rows: Math.min(21, 13 + Math.floor(n / 3) * 2),
    enemies: Math.min(14, 2 + Math.floor(n * 0.8)),
    blockDensity: Math.min(0.8, 0.55 + n * 0.03),
    sparks: 60 + n * 25,
  };
}
