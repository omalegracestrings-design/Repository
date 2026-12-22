import {
  TILE,
  BOMB_FUSE,
  EXPLOSION_LIFE,
  PLAYER_SPEED,
  tileAt,
  type Bomb,
  type Coin,
  type Enemy,
  type EnemyKind,
  type Explosion,
  type FloatText,
  type GameEvents,
  type Particle,
  type PowerUp,
  type TileKind,
  type Vec,
} from './types';
import { LEVEL_THEMES, levelDef, type LevelTheme } from './levels';
import type { Hero } from './heroes';

export interface GameCallbacks {
  onScore: (amount: number, at: Vec) => void;
  onDeath: () => void;
  onLevelClear: () => void;
  onCoin?: (value: number) => void;
}

interface AutoState {
  path: Vec[];
  target: 'coin' | 'enemy' | 'powerup' | 'safe' | null;
  stuckTimer: number;
  lastPos: Vec;
  bombCooldown: number;
}

const DIRS: Vec[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

function rnd(n: number) {
  return Math.floor(Math.random() * n);
}

export class Game {
  tiles: TileKind[][] = [];
  cols = 13;
  rows = 13;
  theme: LevelTheme = LEVEL_THEMES[0];
  levelIndex = 0;

  player: Vec = { x: 1, y: 1 };
  playerFacing: Vec = { x: 0, y: 1 };
  moveProgress = 0;
  maxHp = 3;
  hp = 3;
  invuln = 0;

  bombs: Bomb[] = [];
  maxBombs = 1;
  bombRange = 2;
  speed = PLAYER_SPEED;

  enemies: Enemy[] = [];
  explosions: Explosion[] = [];
  coins: Coin[] = [];
  powerups: PowerUp[] = [];
  particles: Particle[] = [];
  floats: FloatText[] = [];

  heldDir: Vec | null = null;
  heldKeys = new Set<string>();
  bombRequested = false;
  auto = false;
  hero: Hero | null = null;
  events: GameEvents = {};
  private chainCount = 0;
  private chainCounter = 0;
  private autoState: AutoState = { path: [], target: null, stuckTimer: 0, lastPos: { x: 1, y: 1 }, bombCooldown: 0 };

  levelSparks = 0;
  cleared = false;
  dead = false;
  blocked = true;
  shake = 0;
  time = 0;
  enemyIdCounter = 1;
  private keys = new Set<string>();
  private cb: GameCallbacks;
  private raf = 0;
  private last = 0;
  private ctx: CanvasRenderingContext2D;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, cb: GameCallbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.cb = cb;
  }

  startLevel(levelIndex: number, sparksCarried: number, hp: number, maxBombs: number, bombRange: number, speed: number, hero: Hero | null, events: GameEvents) {
    const def = levelDef(levelIndex);
    this.levelIndex = levelIndex;
    this.theme = LEVEL_THEMES[levelIndex % LEVEL_THEMES.length];
    this.hero = hero;
    this.events = events;
    this.cols = def.cols;
    this.rows = def.rows;
    this.levelSparks = 0;
    this.cleared = false;
    this.dead = false;
    this.hp = hp;
    this.maxHp = 3;
    this.maxBombs = maxBombs;
    this.bombRange = bombRange;
    this.speed = speed;
    this.bombs = [];
    this.explosions = [];
    this.coins = [];
    this.powerups = [];
    this.particles = [];
    this.floats = [];
    this.invuln = 2;
    this.blocked = true;

    this.autoState = { path: [], target: null, stuckTimer: 0, lastPos: { x: 1, y: 1 }, bombCooldown: 0 };

    this.generateLevel(def.enemies, def.blockDensity);
    this.resize();
    this.last = performance.now();
    if (!this.raf) this.raf = requestAnimationFrame(this.loop);
  }

  private generateLevel(enemyCount: number, density: number) {
    const t: TileKind[][] = [];
    for (let y = 0; y < this.rows; y++) {
      const row: TileKind[] = [];
      for (let x = 0; x < this.cols; x++) {
        if (x === 0 || y === 0 || x === this.cols - 1 || y === this.rows - 1) row.push('wall');
        else if (x % 2 === 0 && y % 2 === 0) row.push('wall');
        else row.push('ground');
      }
      t.push(row);
    }

    const safe = (x: number, y: number) => x + y <= 3;
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        if (t[y][x] !== 'ground' || safe(x, y)) continue;
        if (Math.random() < density) t[y][x] = 'block';
      }
    }

    this.tiles = t;

    this.coins = [];
    const coinCount = 6 + rnd(4);
    for (let i = 0; i < coinCount; i++) {
      const spot = this.freeSpot();
      if (spot) this.coins.push({ pos: spot, value: 10, bob: Math.random() * Math.PI * 2 });
    }

    this.enemies = [];
    for (let i = 0; i < enemyCount; i++) {
      const spot = this.freeSpotAwayFromPlayer();
      if (!spot) continue;
      const kinds: EnemyKind[] = ['slime', 'bat', 'pirate'];
      const kind = kinds[Math.min(2, Math.floor(i / 3) + (levelIndexBonus(this.levelIndex)))];
      this.enemies.push({
        id: this.enemyIdCounter++,
        pos: spot,
        dir: DIRS[rnd(4)],
        speed: kind === 'bat' ? 1.7 : kind === 'pirate' ? 1.3 : 1.1,
        kind,
        moveTimer: 0,
        alive: true,
        wobble: Math.random() * Math.PI * 2,
      });
    }
  }

  private freeSpot(): Vec | null {
    for (let tries = 0; tries < 200; tries++) {
      const x = 1 + rnd(this.cols - 2);
      const y = 1 + rnd(this.rows - 2);
      if (this.tiles[y][x] === 'ground' && !this.occupied(x, y)) return { x, y };
    }
    return null;
  }

  private freeSpotAwayFromPlayer(): Vec | null {
    for (let tries = 0; tries < 200; tries++) {
      const x = 1 + rnd(this.cols - 2);
      const y = 1 + rnd(this.rows - 2);
      if (this.tiles[y][x] !== 'ground') continue;
      if (Math.abs(x - this.player.x) + Math.abs(y - this.player.y) < 6) continue;
      if (!this.occupied(x, y)) return { x, y };
    }
    return null;
  }

  private occupied(x: number, y: number): boolean {
    if (this.enemies.some((e) => e.alive && e.pos.x === x && e.pos.y === y)) return true;
    if (this.player.x === x && this.player.y === y) return true;
    return false;
  }

  // ---------- input ----------

  pressDir(d: Vec) {
    this.heldDir = d;
  }

  releaseDir(d: Vec) {
    if (this.heldDir && this.heldDir.x === d.x && this.heldDir.y === d.y) this.heldDir = null;
  }

  requestBomb() {
    this.bombRequested = true;
  }

  // ---------- lifecycle ----------

  stop() {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
  }

  resume() {
    if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.loop);
    }
  }

  private loop = (now: number) => {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.blocked) this.update(dt);
    else this.time += dt;
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  };

  unblock() {
    this.blocked = false;
    this.last = performance.now();
  }

  // ---------- update ----------

  private update(dt: number) {
    this.time += dt;
    if (this.bombRequested) {
      this.bombRequested = false;
      this.placeBomb();
    }
    if (this.auto) this.autoState.bombCooldown = Math.max(0, this.autoState.bombCooldown - dt);
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 3);
    if (this.invuln > 0) this.invuln -= dt;

    this.autoState.lastPos = { x: this.player.x, y: this.player.y };

    this.updatePlayer(dt);
    if (this.auto) this.updateAuto(dt);
    this.updateEnemies(dt);
    this.updateBombs(dt);
    this.updateExplosions(dt);
    this.updateCoins(dt);
    this.updatePowerups(dt);
    this.updateParticles(dt);

    if (!this.cleared && this.enemies.every((e) => !e.alive)) {
      this.cleared = true;
      this.events.onLevelClear?.();
      this.cb.onLevelClear();
    }
  }

  private updatePlayer(dt: number) {
    if (this.auto) this.driveAuto();
    let dir: Vec | null = this.heldDir;
    if (!dir && this.heldKeys.size) {
      const up = this.heldKeys.has('ArrowUp') || this.heldKeys.has('w');
      const down = this.heldKeys.has('ArrowDown') || this.heldKeys.has('s');
      const left = this.heldKeys.has('ArrowLeft') || this.heldKeys.has('a');
      const right = this.heldKeys.has('ArrowRight') || this.heldKeys.has('d');
      if (up) dir = { x: 0, y: -1 };
      else if (down) dir = { x: 0, y: 1 };
      else if (left) dir = { x: -1, y: 0 };
      else if (right) dir = { x: 1, y: 0 };
    }
    if (!dir) return;

    this.playerFacing = dir;
    const nx = this.player.x + dir.x * this.speed * dt * 2.4;
    const ny = this.player.y + dir.y * this.speed * dt * 2.4;

    if (this.canStand(Math.round(nx), this.player.y)) this.player.x = nx;
    if (this.canStand(this.player.x, Math.round(ny))) this.player.y = ny;

    this.player.x = Math.max(0.6, Math.min(this.cols - 1.4, this.player.x));
    this.player.y = Math.max(0.6, Math.min(this.rows - 1.4, this.player.y));

    // enemy contact
    if (this.invuln <= 0) {
      for (const e of this.enemies) {
        if (!e.alive) continue;
        if (Math.abs(e.pos.x - this.player.x) < 0.7 && Math.abs(e.pos.y - this.player.y) < 0.7) {
          this.hurt();
          break;
        }
      }
    }
  }

  private canStand(x: number, y: number): boolean {
    const cx = Math.round(x);
    const cy = Math.round(y);
    const t = tileAt(this.tiles, cx, cy);
    if (t !== 'ground' && t !== 'grass') return false;
    const onBomb = this.bombs.some((b) => b.pos.x === cx && b.pos.y === cy);
    if (onBomb) {
      // you may stay on (and walk off) the tile where you dropped the bomb
      return Math.abs(cx - this.player.x) < 0.75 && Math.abs(cy - this.player.y) < 0.75;
    }
    return true;
  }

  // ---------- auto-play AI ----------

  /** Cells a bomb dropped at (bx,by) with range r would hit (ignoring walls' stopping). */
  private blastCells(bx: number, by: number, r: number): Set<string> {
    const s = new Set<string>([`${bx},${by}`]);
    for (const d of DIRS) {
      for (let i = 1; i <= r; i++) {
        const x = bx + d.x * i;
        const y = by + d.y * i;
        const t = tileAt(this.tiles, x, y);
        if (t === 'wall') break;
        s.add(`${x},${y}`);
        if (t === 'block') break;
      }
    }
    return s;
  }

  /** True if the tile is inside a live bomb's future blast. */
  private isDangerous(x: number, y: number): boolean {
    for (const b of this.bombs) {
      if (this.blastCells(b.pos.x, b.pos.y, b.range).has(`${x},${y}`)) return true;
    }
    return false;
  }

  /** BFS over walkable tiles; blocked tiles count as impassable. */
  private bfs(from: Vec, isTarget: (x: number, y: number) => boolean, maxDepth = 220): Vec[] | null {
    const key = (x: number, y: number) => `${x},${y}`;
    const walkable = (x: number, y: number) => {
      const t = tileAt(this.tiles, x, y);
      if (t !== 'ground' && t !== 'grass') return false;
      if (this.bombs.some((b) => b.pos.x === x && b.pos.y === y)) return false;
      return true;
    };
    const start = { x: Math.round(from.x), y: Math.round(from.y) };
    const prev = new Map<string, string | null>([[key(start.x, start.y), null]]);
    const queue: Vec[] = [start];
    let head = 0;
    while (head < queue.length && queue.length < maxDepth * 4) {
      const cur = queue[head++];
      if (key(cur.x, cur.y) !== key(start.x, start.y) && isTarget(cur.x, cur.y)) {
        const path: Vec[] = [];
        let k: string | null = key(cur.x, cur.y);
        while (k && k !== key(start.x, start.y)) {
          const [px, py] = k.split(',').map(Number);
          path.push({ x: px, y: py });
          k = prev.get(k) ?? null;
        }
        return path.reverse();
      }
      for (const d of DIRS) {
        const nx = cur.x + d.x;
        const ny = cur.y + d.y;
        const nk = key(nx, ny);
        if (prev.has(nk) || !walkable(nx, ny)) continue;
        prev.set(nk, key(cur.x, cur.y));
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  }

  /** Follow the precomputed step path by setting heldDir each frame. */
  private followPath(): boolean {
    const st = this.autoState;
    if (st.path.length === 0) return false;
    const next = st.path[0];
    const dx = next.x - this.player.x;
    const dy = next.y - this.player.y;
    if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) {
      st.path.shift();
      return this.followPath();
    }
    this.heldDir = Math.abs(dx) > Math.abs(dy) ? { x: Math.sign(dx), y: 0 } : { x: 0, y: Math.sign(dy) };
    return true;
  }

  private driveAuto() {
    const st = this.autoState;
    const px = Math.round(this.player.x);
    const py = Math.round(this.player.y);

    // stuck detection: replan if not progressing
    if (Math.abs(this.player.x - st.lastPos.x) + Math.abs(this.player.y - st.lastPos.y) < 0.02) {
      st.stuckTimer += 1;
    } else {
      st.stuckTimer = 0;
    }
    if (st.stuckTimer > 90) {
      st.path = [];
      st.stuckTimer = 0;
    }

    // 1. in danger: flee to the nearest safe tile
    if (this.isDangerous(px, py)) {
      const safe = this.bfs(this.player, (x, y) => !this.isDangerous(x, y));
      if (safe && safe.length) {
        st.path = safe;
        st.target = 'safe';
        this.followPath();
        return;
      }
    }

    // 2. follow current plan
    if (st.path.length > 0) {
      const next = st.path[0];
      if (this.isDangerous(next.x, next.y)) st.path = [];
      else if (this.followPath()) return;
    }

    // 3. adjacent enemy: bomb it if we can escape
    const enemyNear = this.enemies.some(
      (e) => e.alive && Math.abs(e.pos.x - px) + Math.abs(e.pos.y - py) <= 1
    );
    if (enemyNear && st.bombCooldown <= 0 && this.bombs.length < this.maxBombs) {
      const escape = this.bfs({ x: px, y: py }, (x, y) => !this.isDangerous(x, y));
      if (escape && escape.length) {
        this.bombs.push({ pos: { x: px, y: py }, timer: BOMB_FUSE, range: this.bombRange, moving: null });
        st.bombCooldown = 1.2;
        st.path = escape;
        st.target = 'safe';
        this.followPath();
        return;
      }
    }

    // 4. target selection: powerup > coin > enemy (bomb the block in front of it)
    const wantsPower = this.hp <= 2;
    const pickPower = this.bfs(this.player, (x, y) => this.powerups.some((p) => p.pos.x === x && p.pos.y === y));
    if (pickPower && pickPower.length) {
      st.path = pickPower;
      st.target = 'powerup';
      this.followPath();
      return;
    }
    const coinPath = this.bfs(this.player, (x, y) => this.coins.some((c) => c.pos.x === x && c.pos.y === y));
    if (coinPath && coinPath.length) {
      st.path = coinPath;
      st.target = 'coin';
      this.followPath();
      return;
    }
    const enemyPath = this.bfs(this.player, (x, y) =>
      this.enemies.some((e) => e.alive && Math.abs(e.pos.x - x) + Math.abs(e.pos.y - y) <= 1)
    );
    if (enemyPath && enemyPath.length) {
      if (enemyPath.length === 1 && st.bombCooldown <= 0 && this.bombs.length < this.maxBombs) {
        const escape = this.bfs(this.player, (x, y) => !this.isDangerous(x, y));
        if (escape && escape.length) {
          this.bombs.push({ pos: { x: px, y: py }, timer: BOMB_FUSE, range: this.bombRange, moving: null });
          st.bombCooldown = 1.2;
          st.path = escape;
          st.target = 'safe';
          this.followPath();
          return;
        }
      }
      st.path = enemyPath;
      st.target = 'enemy';
      this.followPath();
      return;
    }

    // 5. nothing reachable: bomb a nearby block to open the maze
    if (st.bombCooldown <= 0 && this.bombs.length < this.maxBombs) {
      const blockAdj = this.bfs(this.player, (x, y) =>
        DIRS.some((d) => tileAt(this.tiles, x + d.x, y + d.y) === 'block')
      );
      if (blockAdj && blockAdj.length <= 3) {
        const escape = this.bfs({ x: px, y: py }, (x, y) => !this.isDangerous(x, y));
        if (escape && escape.length) {
          this.bombs.push({ pos: { x: px, y: py }, timer: BOMB_FUSE, range: this.bombRange, moving: null });
          st.bombCooldown = 1.5;
          st.path = escape;
          st.target = 'safe';
          this.followPath();
          return;
        }
      }
      if (blockAdj && blockAdj.length) {
        st.path = blockAdj;
        st.target = 'safe';
        this.followPath();
        return;
      }
    }

    // 6. wander to keep unstuck
    this.heldDir = DIRS[rnd(4)];
  }


  private hurt() {
    this.hp -= 1;
    this.invuln = 2;
    this.shake = 0.6;
    this.spawnBurst(this.player, 8, '#E85D5D');
    this.events.onHurt?.();
    if (this.hp <= 0) {
      this.dead = true;
      this.blocked = true;
      this.cb.onDeath();
    }
  }

  private updateEnemies(dt: number) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.wobble += dt * 6;
      e.moveTimer -= dt;
      const sp = e.speed * dt * 2.4;
      const nx = e.pos.x + e.dir.x * sp;
      const ny = e.pos.y + e.dir.y * sp;
      const cx = Math.round(nx);
      const cy = Math.round(ny);
      const passable = (t: TileKind) => t === 'ground' || t === 'grass';
      const targetOk = passable(tileAt(this.tiles, cx, cy));
      const bombHere = this.bombs.some((b) => b.pos.x === cx && b.pos.y === cy);

      if (targetOk && !bombHere) {
        e.pos.x = nx;
        e.pos.y = ny;
      } else {
        e.pos.x = Math.round(e.pos.x);
        e.pos.y = Math.round(e.pos.y);
        if (e.moveTimer <= 0) {
          e.moveTimer = 0.6 + Math.random() * 1.2;
          const options = DIRS.filter((d) => {
            const tx = Math.round(e.pos.x) + d.x;
            const ty = Math.round(e.pos.y) + d.y;
            return passable(tileAt(this.tiles, tx, ty)) && !this.bombs.some((b) => b.pos.x === tx && b.pos.y === ty);
          });
          // chase bias: prefer direction toward player
          let chosen = options.length ? options[rnd(options.length)] : { x: -e.dir.x, y: -e.dir.y };
          if (options.length && Math.random() < 0.55) {
            let best = options[0];
            let bestDist = Infinity;
            for (const d of options) {
              const dist = Math.abs(Math.round(e.pos.x) + d.x - this.player.x) + Math.abs(Math.round(e.pos.y) + d.y - this.player.y);
              if (dist < bestDist) {
                bestDist = dist;
                best = d;
              }
            }
            chosen = best;
          }
          e.dir = chosen;
        }
      }
    }
  }

  private updateBombs(dt: number) {
    for (const b of [...this.bombs]) {
      b.timer -= dt;
      if (b.timer <= 0) {
        this.chainCounter = 0;
        this.detonate(b);
        if (this.chainCounter >= 2) this.events.onChain?.(this.chainCounter);
      }
    }
  }

  private placeBomb() {
    const cx = Math.round(this.player.x);
    const cy = Math.round(this.player.y);
    if (this.bombs.some((b) => b.pos.x === cx && b.pos.y === cy)) return;
    if (this.bombs.length >= this.maxBombs) return;
    this.bombs.push({ pos: { x: cx, y: cy }, timer: BOMB_FUSE, range: this.bombRange, moving: null });
  }

  private detonate(bomb: Bomb) {
    this.chainCounter++;
    this.bombs = this.bombs.filter((x) => x !== bomb);
    const cells: { x: number; y: number; dir: number; edge: boolean }[] = [{ x: bomb.pos.x, y: bomb.pos.y, dir: -1, edge: false }];
    const chains: Bomb[] = [];
    for (const d of DIRS) {
      for (let i = 1; i <= bomb.range; i++) {
        const x = bomb.pos.x + d.x * i;
        const y = bomb.pos.y + d.y * i;
        const t = tileAt(this.tiles, x, y);
        if (t === 'wall') break;
        const isEdge = i === bomb.range;
        cells.push({ x, y, dir: DIRS.indexOf(d), edge: isEdge });
        if (t === 'block') {
          this.breakBlock(x, y);
          break;
        }
        const chained = this.bombs.find((b2) => b2.pos.x === x && b2.pos.y === y);
        if (chained && !chains.includes(chained)) chains.push(chained);
        // destroy coins / powerups in blast
        this.coins = this.coins.filter((c) => !(c.pos.x === x && c.pos.y === y));
        this.powerups = this.powerups.filter((p) => !(p.pos.x === x && p.pos.y === y));
      }
    }
    this.explosions.push({ cells, life: EXPLOSION_LIFE, maxLife: EXPLOSION_LIFE });
    this.shake = Math.max(this.shake, 0.5);
    this.spawnBurst(bomb.pos, 16, '#FBBF24');

    for (const c of chains) this.detonate(c);

    // kill enemies in blast
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (cells.some((c) => c.x === Math.round(e.pos.x) && c.y === Math.round(e.pos.y))) {
        e.alive = false;
        this.spawnBurst(e.pos, 12, '#F87171');
        this.addSparks(25, e.pos);
        this.floats.push({ pos: { ...e.pos }, text: '+25', life: 1, color: '#B45309' });
        this.events.onEnemyKilled?.();
      }
    }

    // hit player
    if (cells.some((c) => c.x === Math.round(this.player.x) && c.y === Math.round(this.player.y)) && this.invuln <= 0) {
      this.hurt();
    }
  }

  private breakBlock(x: number, y: number) {
    this.tiles[y][x] = 'ground';
    this.spawnBurst({ x, y }, 14, this.theme.blockBody);
    this.events.onBlockBroken?.();
    // chance to reveal pickup
    const roll = Math.random();
    if (roll < 0.1) this.coins.push({ pos: { x, y }, value: 25, bob: 0 });
    else if (roll < 0.16) {
      const kinds: PowerUp['kind'][] = ['bomb', 'flame', 'speed', 'heart'];
      const kind = kinds[rnd(kinds.length)];
      this.powerups.push({ pos: { x, y }, kind, bob: 0 });
    }
  }

  private updateExplosions(dt: number) {
    for (const ex of this.explosions) ex.life -= dt;
    this.explosions = this.explosions.filter((e) => e.life > 0);
  }

  private updateCoins(dt: number) {
    for (const c of [...this.coins]) {
      c.bob += dt * 3;
      if (Math.abs(c.pos.x - this.player.x) < 0.6 && Math.abs(c.pos.y - this.player.y) < 0.6) {
        this.coins = this.coins.filter((x) => x !== c);
        this.addSparks(c.value, c.pos);
        this.floats.push({ pos: { ...c.pos }, text: `+${c.value}`, life: 1, color: '#B45309' });
      }
    }
  }

  private updatePowerups(dt: number) {
    for (const p of [...this.powerups]) {
      p.bob += dt * 3;
      if (Math.abs(p.pos.x - this.player.x) < 0.6 && Math.abs(p.pos.y - this.player.y) < 0.6) {
        this.powerups = this.powerups.filter((x) => x !== p);
        if (p.kind === 'bomb') this.maxBombs += 1;
        if (p.kind === 'flame') this.bombRange += 1;
        if (p.kind === 'speed') this.speed += 0.5;
        if (p.kind === 'heart') this.hp = Math.min(this.maxHp, this.hp + 1);
        const labels = { bomb: '+1 Bomb', flame: '+1 Blast', speed: 'Speed Up', heart: '+1 Heart' };
        this.floats.push({ pos: { ...p.pos }, text: labels[p.kind], life: 1.2, color: '#16A34A' });
      }
    }
  }

  private addSparks(amount: number, at: Vec) {
    this.levelSparks += amount;
    this.cb.onScore(amount, at);
  }

  private updateParticles(dt: number) {
    for (const p of this.particles) {
      p.life -= dt;
      p.pos.x += p.vel.x * dt;
      p.pos.y += p.vel.y * dt;
      p.vel.y += p.gravity * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const f of this.floats) f.life -= dt;
    this.floats = this.floats.filter((f) => f.life > 0);
  }

  spawnBurst(at: Vec, n: number, color: string) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 90;
      this.particles.push({
        pos: { x: at.x + 0.5, y: at.y + 0.5 },
        vel: { x: Math.cos(a) * sp, y: Math.sin(a) * sp - 40 },
        life: 0.4 + Math.random() * 0.4,
        maxLife: 0.8,
        size: 2 + Math.random() * 4,
        color,
        gravity: 220,
      });
    }
  }

  // ---------- render ----------

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const rect = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.round(rect.width * dpr);
    this.canvas.height = Math.round(rect.height * dpr);
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.ctx.scale(dpr, dpr);
  }

  private draw() {
    const ctx = this.ctx;
    const w = this.canvas.width / (Math.min(2, window.devicePixelRatio || 1));
    const h = this.canvas.height / (Math.min(2, window.devicePixelRatio || 1));
    const th = this.theme;

    // sky gradient
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, th.sky[0]);
    sky.addColorStop(1, th.sky[1]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    if (this.shake > 0) {
      ctx.translate((Math.random() - 0.5) * this.shake * 10, (Math.random() - 0.5) * this.shake * 10);
    }

    // clouds
    ctx.save();
    ctx.globalAlpha = 0.85;
    for (let i = 0; i < 5; i++) {
      const cx = ((i * 0.23 + this.time * 0.004) % 1.2) * w;
      const cy = h * 0.08 + (i % 3) * h * 0.045;
      drawCloud(ctx, cx, cy, 26 + (i % 3) * 10);
    }
    ctx.restore();

    // board metrics
    const boardW = this.cols * TILE;
    const boardH = this.rows * TILE;
    const scale = Math.min(w / (boardW + 16), (h - 16) / (boardH + 16));
    const ox = (w - boardW * scale) / 2;
    const oy = (h - boardH * scale) / 2 + 4;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // ground
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const t = this.tiles[y][x];
        const px = x * TILE;
        const py = y * TILE;
        if (t === 'wall') {
          ctx.fillStyle = th.wallBody;
          roundRect(ctx, px, py, TILE, TILE, 6);
          ctx.fill();
          ctx.fillStyle = th.wallTop;
          roundRect(ctx, px + 2, py + 2, TILE - 4, TILE * 0.45, 5);
          ctx.fill();
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? th.ground : th.groundAlt;
          ctx.fillRect(px, py, TILE, TILE);
        }
      }
    }

    // grid hint
    ctx.strokeStyle = th.grid;
    ctx.lineWidth = 1;
    for (let x = 1; x < this.cols; x++) {
      ctx.beginPath();
      ctx.moveTo(x * TILE, 0);
      ctx.lineTo(x * TILE, this.rows * TILE);
      ctx.stroke();
    }
    for (let y = 1; y < this.rows; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * TILE);
      ctx.lineTo(this.cols * TILE, y * TILE);
      ctx.stroke();
    }

    // blocks
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (this.tiles[y][x] === 'block') drawBlock(ctx, x, y, th);
      }
    }

    // powerups
    for (const p of this.powerups) drawPowerUp(ctx, p);

    // coins
    for (const c of this.coins) drawCoin(ctx, c);

    // explosions
    for (const ex of this.explosions) drawExplosion(ctx, ex, th);

    // bombs
    for (const b of this.bombs) drawBomb(ctx, b, this.time);

    // enemies
    for (const e of this.enemies) {
      if (e.alive) drawEnemy(ctx, e);
    }

    // player
    drawPlayer(ctx, this, th);

    // particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.pos.x * TILE, p.pos.y * TILE, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // floats
    ctx.textAlign = 'center';
    ctx.font = '800 16px Nunito, sans-serif';
    for (const f of this.floats) {
      ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
      ctx.fillStyle = f.color;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      const tx = f.pos.x * TILE + TILE / 2;
      const ty = f.pos.y * TILE - (1 - f.life) * 40;
      ctx.strokeText(f.text, tx, ty);
      ctx.fillText(f.text, tx, ty);
    }
    ctx.globalAlpha = 1;

    ctx.restore(); // board
    ctx.restore(); // shake
  }
}

// ---------- drawing helpers ----------

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(x, y, s * 0.5, 0, Math.PI * 2);
  ctx.arc(x + s * 0.5, y - s * 0.18, s * 0.65, 0, Math.PI * 2);
  ctx.arc(x + s * 1.1, y, s * 0.5, 0, Math.PI * 2);
  ctx.arc(x + s * 0.55, y + s * 0.18, s * 0.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawBlock(ctx: CanvasRenderingContext2D, x: number, y: number, th: LevelTheme) {
  const px = x * TILE;
  const py = y * TILE;
  ctx.fillStyle = th.blockEdge;
  roundRect(ctx, px + 2, py + 2, TILE - 4, TILE - 4, 8);
  ctx.fill();
  ctx.fillStyle = th.blockBody;
  roundRect(ctx, px + 3, py + 3, TILE - 6, TILE - 8, 7);
  ctx.fill();
  ctx.fillStyle = th.blockTop;
  roundRect(ctx, px + 4, py + 4, TILE - 8, TILE * 0.4, 6);
  ctx.fill();
}

function drawCoin(ctx: CanvasRenderingContext2D, c: Coin) {
  const cx = c.pos.x * TILE + TILE / 2;
  const cy = c.pos.y * TILE + TILE / 2 + Math.sin(c.bob) * 3;
  const w = 9 + Math.sin(c.bob * 1.4) * 2.5;
  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 2, w, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createLinearGradient(cx - w, cy - 12, cx + w, cy + 12);
  g.addColorStop(0, '#FDE68A');
  g.addColorStop(0.5, '#F59E0B');
  g.addColorStop(1, '#D97706');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, cy, w, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FEF3C7';
  ctx.font = '800 13px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('S', cx, cy + 1);
}

function drawPowerUp(ctx: CanvasRenderingContext2D, p: PowerUp) {
  const cx = p.pos.x * TILE + TILE / 2;
  const cy = p.pos.y * TILE + TILE / 2 + Math.sin(p.bob) * 3;
  const colors: Record<PowerUp['kind'], string> = {
    bomb: '#3B82F6',
    flame: '#EF4444',
    speed: '#22C55E',
    heart: '#EC4899',
  };
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = colors[p.kind];
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = colors[p.kind];
  ctx.font = '800 13px Nunito, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glyphs = { bomb: 'B', flame: 'F', speed: 'S', heart: 'H' };
  ctx.fillText(glyphs[p.kind], cx, cy + 1);
}

function drawExplosion(ctx: CanvasRenderingContext2D, ex: Explosion, th: LevelTheme) {
  const t = ex.life / ex.maxLife;
  for (const c of ex.cells) {
    const cx = c.x * TILE + TILE / 2;
    const cy = c.y * TILE + TILE / 2;
    const r = TILE * (0.34 + 0.14 * t) * (c.edge ? 0.8 : 1);
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * 1.3);
    g.addColorStop(0, `rgba(255,244,200,${0.95 * t})`);
    g.addColorStop(0.55, `rgba(251,191,36,${0.9 * t})`);
    g.addColorStop(1, `rgba(239,88,16,0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBomb(ctx: CanvasRenderingContext2D, b: Bomb, time: number) {
  const cx = b.pos.x * TILE + TILE / 2;
  const cy = b.pos.y * TILE + TILE / 2;
  const pulse = 1 + Math.sin(time * 14) * 0.06 * (1.2 - b.timer / BOMB_FUSE);
  const r = 13 * pulse;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + r * 0.85, r * 0.9, r * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, 2, cx, cy, r * 1.2);
  g.addColorStop(0, '#4B5563');
  g.addColorStop(1, '#1F2937');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  // fuse
  ctx.strokeStyle = '#A16207';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + r * 0.3, cy - r * 0.85);
  ctx.quadraticCurveTo(cx + r * 0.9, cy - r * 1.3, cx + r * 0.5, cy - r * 1.7);
  ctx.stroke();
  const sparkT = (time * 6) % 1;
  ctx.fillStyle = `rgba(251,191,36,${0.6 + 0.4 * Math.sin(time * 20)})`;
  ctx.beginPath();
  ctx.arc(cx + r * 0.5, cy - r * 1.7, 3 + sparkT * 2, 0, Math.PI * 2);
  ctx.fill();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy) {
  const cx = e.pos.x * TILE + TILE / 2;
  const cy = e.pos.y * TILE + TILE / 2 + Math.sin(e.wobble) * 2;
  const sq = 1 + Math.sin(e.wobble * 1.3) * 0.05;
  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.beginPath();
  ctx.ellipse(cx, e.pos.y * TILE + TILE - 6, 12, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  const body: Record<EnemyKind, [string, string]> = {
    slime: ['#4ADE80', '#16A34A'],
    bat: ['#818CF8', '#4F46E5'],
    pirate: ['#FB923C', '#EA580C'],
  };
  const [c1, c2] = body[e.kind];
  const g = ctx.createLinearGradient(cx, cy - 14, cx, cy + 14);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  if (e.kind === 'bat') {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 12, 11 * sq, 0, 0, Math.PI * 2);
    ctx.fill();
    // wings
    const flap = Math.sin(e.wobble * 2.5) * 6;
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 2);
    ctx.quadraticCurveTo(cx - 22, cy - 10 - flap, cx - 20, cy + 4);
    ctx.quadraticCurveTo(cx - 14, cy, cx - 10, cy + 4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 10, cy - 2);
    ctx.quadraticCurveTo(cx + 22, cy - 10 - flap, cx + 20, cy + 4);
    ctx.quadraticCurveTo(cx + 14, cy, cx + 10, cy + 4);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 13, 12 * sq, 0, 0, Math.PI * 2);
    ctx.fill();
    if (e.kind === 'pirate') {
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 8, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(cx - 8, cy - 9, 16, 3);
    }
  }
  // eyes
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx - 4.5, cy - 2, 3.6, 0, Math.PI * 2);
  ctx.arc(cx + 4.5, cy - 2, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1F2937';
  const exo = e.dir ? e.dir.x * 1.4 : 0;
  ctx.beginPath();
  ctx.arc(cx - 4.5 + exo, cy - 2, 1.8, 0, Math.PI * 2);
  ctx.arc(cx + 4.5 + exo, cy - 2, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawPlayer(ctx: CanvasRenderingContext2D, g: Game, th: LevelTheme) {
  const p = g.player;
  const hero = g.hero;
  const headColor = hero?.headColor ?? '#FFE0B2';
  const headShade = hero?.headColor ?? '#FFCC80';
  const helmetColor = hero?.helmetColor ?? '#F59E0B';
  const bodyColor = hero?.bodyColor ?? '#2D6DB5';
  const cx = p.x * TILE + TILE / 2;
  const cy = p.y * TILE + TILE / 2 + Math.sin(g.time * 8) * 1.2;
  const blink = g.invuln > 0 && Math.floor(g.time * 12) % 2 === 0;
  ctx.globalAlpha = blink ? 0.4 : 1;

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(cx, p.y * TILE + TILE - 6, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // body (round overalls guy)
  ctx.fillStyle = bodyColor;
  roundRect(ctx, cx - 12, cy - 6, 24, 18, 9);
  ctx.fill();
  // head
  const hg = ctx.createLinearGradient(cx, cy - 24, cx, cy - 6);
  hg.addColorStop(0, headColor);
  hg.addColorStop(1, headShade);
  ctx.fillStyle = hg;
  ctx.beginPath();
  ctx.arc(cx, cy - 13, 11, 0, Math.PI * 2);
  ctx.fill();
  // helmet
  ctx.fillStyle = helmetColor;
  ctx.beginPath();
  ctx.arc(cx, cy - 15, 11.5, Math.PI, 0);
  ctx.fill();
  roundRect(ctx, cx - 12, cy - 16, 24, 5, 3);
  ctx.fill();
  // face
  const fx = g.playerFacing.x * 2;
  const fy = g.playerFacing.y * 1.5;
  ctx.fillStyle = '#1F2937';
  ctx.beginPath();
  ctx.arc(cx - 4 + fx, cy - 11 + fy, 2, 0, Math.PI * 2);
  ctx.arc(cx + 4 + fx, cy - 11 + fy, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1F2937';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(cx + fx, cy - 8 + fy, 3, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  // arms
  ctx.fillStyle = '#FFCC80';
  roundRect(ctx, cx - 16, cy - 2, 6, 12, 3);
  ctx.fill();
  roundRect(ctx, cx + 10, cy - 2, 6, 12, 3);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function levelIndexBonus(i: number): number {
  return i >= 6 ? 1 : 0;
}
