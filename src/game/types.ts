export interface Vec {
  x: number;
  y: number;
}

export type EnemyKind = 'slime' | 'bat' | 'pirate';

export interface Enemy {
  id: number;
  pos: Vec;
  dir: Vec;
  speed: number;
  kind: EnemyKind;
  moveTimer: number;
  alive: boolean;
  wobble: number;
}

export interface Bomb {
  pos: Vec;
  timer: number;
  range: number;
  moving: Vec | null;
}

export interface GameEvents {
  onEnemyKilled?: () => void;
  onBlockBroken?: () => void;
  onChain?: (chainLength: number) => void;
  onLevelClear?: () => void;
  onHurt?: () => void;
}

export interface Explosion {
  cells: { x: number; y: number; dir: number; edge: boolean }[];
  life: number;
  maxLife: number;
}

export interface Coin {
  pos: Vec;
  value: number;
  bob: number;
}

export interface PowerUp {
  pos: Vec;
  kind: 'bomb' | 'flame' | 'speed' | 'heart';
  bob: number;
}

export interface FloatText {
  pos: Vec;
  text: string;
  life: number;
  color: string;
}

export interface Particle {
  pos: Vec;
  vel: Vec;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  gravity: number;
}

export const TILE = 40;
export const PLAYER_SPEED = 2.6;
export const BOMB_FUSE = 2.2;
export const EXPLOSION_LIFE = 0.5;

export function tileAt(tiles: TileKind[][], x: number, y: number): TileKind {
  if (y < 0 || y >= tiles.length || x < 0 || x >= tiles[0].length) return 'wall';
  return tiles[y][x];
}

export type TileKind = 'ground' | 'wall' | 'block' | 'grass';
