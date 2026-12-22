import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Bot } from 'lucide-react';
import { Game } from '@/game/engine';
import { LEVEL_THEMES, levelDef } from '@/game/levels';
import { ACHIEVEMENTS } from '@/game/achievements';
import { heroById } from '@/game/heroes';
import { Hud } from '@/components/Hud';
import { TouchControls } from '@/components/TouchControls';
import { HomeScreen, type LeaderRow } from '@/components/HomeScreen';
import { ResultScreen } from '@/components/ResultScreen';
import { HeroPicker } from '@/components/HeroPicker';
import { supabase } from '@/lib/supabase';
import { usePersistentState } from '@/lib/usePersistentState';

type Screen = 'home' | 'game' | 'heroes';

const DEVICE_ID_KEY = 'cb-device-id';
const NAME_KEY = 'cb-name';
const SPARKS_KEY = 'cb-sparks';
const LEVEL_KEY = 'cb-level';
const UPGRADES_KEY = 'cb-upgrades';
const HERO_KEY = 'cb-hero';
const AUTO_KEY = 'cb-auto';
const ACHV_KEY = 'cb-achievements';
const STATS_KEY = 'cb-stats';

interface Upgrades {
  maxBombs: number;
  bombRange: number;
  speed: number;
  hp: number;
}

interface LifeStats {
  enemies: number;
  blocks: number;
  noHitStreak: boolean;
  lastLevelIndex: number;
}

const DEFAULT_UPGRADES: Upgrades = { maxBombs: 1, bombRange: 2, speed: 2.6, hp: 3 };
const DEFAULT_STATS: LifeStats = { enemies: 0, blocks: 0, noHitStreak: false, lastLevelIndex: 0 };

function getDeviceId(): string {
  let id = localStorage.getItem(DEVICE_ID_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, id);
  }
  return id;
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const hudTimerRef = useRef<number | undefined>(undefined);
  const [screen, setScreen] = useState<Screen>('home');
  const [playerName, setPlayerName] = usePersistentState(NAME_KEY, 'Adventurer');
  const [sparks, setSparks] = usePersistentState(SPARKS_KEY, 0);
  const [bestLevel, setBestLevel] = usePersistentState(LEVEL_KEY, 0);
  const [upgrades, setUpgrades] = usePersistentState<Upgrades>(UPGRADES_KEY, DEFAULT_UPGRADES);
  const [heroId, setHeroId] = usePersistentState(HERO_KEY, 'blaze');
  const [autoPlay, setAutoPlay] = usePersistentState(AUTO_KEY, false);
  const [achievements, setAchievements] = usePersistentState<string[]>(ACHV_KEY, []);
  const [stats, setStats] = usePersistentState<LifeStats>(STATS_KEY, DEFAULT_STATS);
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [levelSparks, setLevelSparks] = useState(0);
  const [gained, setGained] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [result, setResult] = useState<null | { win: boolean; lostHp: boolean }>(null);
  const [hud, setHud] = useState({ hp: 3, maxBombs: 1, bombRange: 2, speed: 2.6, enemiesLeft: 0 });

  const level = screen === 'game' ? bestLevel : 0;
  const def = levelDef(level);
  const theme = LEVEL_THEMES[level % LEVEL_THEMES.length];
  const hero = heroById(heroId);
  const achvSet = useMemo(() => new Set(achievements), [achievements]);

  const unlock = useCallback(
    (ids: string[]) => {
      setAchievements((prev) => {
        const fresh = ids.filter((id) => !prev.includes(id));
        if (!fresh.length) return prev;
        setToast(ACHIEVEMENTS.find((a) => a.id === fresh[0])?.name ?? 'Badge earned!');
        window.setTimeout(() => setToast(null), 2600);
        return [...prev, ...fresh];
      });
    },
    [setAchievements]
  );

  const saveStatsToServer = useCallback(
    async (ids: string[], enemies: number, blocks: number) => {
      try {
        const { error } = await supabase.rpc('save_stats', {
          p_id: getDeviceId(),
          p_achievements: JSON.stringify(ids),
          p_enemies: enemies,
          p_blocks: blocks,
        });
        if (error) throw error;
      } catch {
        // offline or rejected — local stats are kept
      }
    },
    []
  );

  const saveToServer = useCallback(
    async (name: string, total: number, best: number) => {
      try {
        const { error } = await supabase.rpc('save_progress', {
          p_id: getDeviceId(),
          p_name: name,
          p_sparks: total,
          p_best: best,
        });
        if (error) throw error;
      } catch {
        // offline, rate limited, or rejected value — local progress is kept
      }
    },
    []
  );

  const loadLeaders = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('players')
        .select('id, name, sparks, best_level')
        .order('sparks', { ascending: false })
        .limit(10);
      if (error) throw error;
      setLeaders(data ?? []);
    } catch {
      setLeaders([]);
    }
  }, []);

  useEffect(() => {
    loadLeaders();
  }, [loadLeaders]);

  // keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const g = gameRef.current;
      if (!g) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (e.key === ' ' && !e.repeat) g.requestBomb();
      g.heldKeys.add(e.key);
    };
    const up = (e: KeyboardEvent) => {
      gameRef.current?.heldKeys.delete(e.key);
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const syncHud = useCallback(() => {
    const g = gameRef.current;
    if (!g) return;
    setHud({
      hp: g.hp,
      maxBombs: g.maxBombs,
      bombRange: g.bombRange,
      speed: g.speed,
      enemiesLeft: g.enemies.filter((e) => e.alive).length,
    });
  }, []);

  const startLevel = useCallback(
    (levelIndex: number, carrySparks: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      gameRef.current?.stop();
      gameRef.current = null;
      setResult(null);
      setLevelSparks(0);

      const lvlStats = { enemies: 0, blocks: 0, hurt: false };
      const checkAchv = () => {
        const ids: string[] = [];
        const totalEnemies = stats.enemies + lvlStats.enemies;
        const totalBlocks = stats.blocks + lvlStats.blocks;
        if (totalEnemies >= 1) ids.push('first-blast');
        if (totalEnemies >= 25) ids.push('pest-controller');
        if (totalEnemies >= 100) ids.push('exterminator');
        if (totalEnemies >= 250) ids.push('legend-grove');
        const totalSparks = sparks + carrySparks;
        if (totalSparks >= 1000) ids.push('spark-seeker');
        if (totalSparks >= 5000) ids.push('spark-collector');
        if (totalSparks >= 20000) ids.push('spark-tycoon');
        if (totalBlocks >= 100) ids.push('wrecker');
        if (totalBlocks >= 500) ids.push('demolition');
        if (levelIndex >= 1) ids.push('ruin-runner');
        if (levelIndex >= 3) ids.push('pathfinder');
        if (levelIndex + 1 >= 10) ids.push('grandmaster');
        unlock(ids);
        saveStatsToServer([...achvSet, ...ids], totalEnemies, totalBlocks);
      };

      const g = new Game(canvas, {
        onScore: (amount) => {
          setLevelSparks((s) => s + amount);
          setGained(amount);
          window.setTimeout(() => setGained(null), 900);
        },
        onDeath: () => {
          setResult({ win: false, lostHp: true });
        },
        onLevelClear: () => {
          setResult({ win: true, lostHp: lvlStats.hurt });
        },
      });
      g.events = {
        onEnemyKilled: () => {
          lvlStats.enemies++;
          checkAchv();
        },
        onBlockBroken: () => {
          lvlStats.blocks++;
          checkAchv();
        },
        onChain: (chain) => {
          if (chain >= 3) unlock(['chain-3']);
          if (chain >= 5) unlock(['chain-5']);
        },
        onHurt: () => {
          lvlStats.hurt = true;
        },
        onLevelClear: () => {
          if (!lvlStats.hurt) unlock(['flawless']);
          setStats((s) => ({
            ...s,
            enemies: s.enemies + lvlStats.enemies,
            blocks: s.blocks + lvlStats.blocks,
          }));
        },
      };
      gameRef.current = g;
      const perk = hero.perk;
      g.startLevel(
        levelIndex,
        carrySparks,
        perk === 'heart' ? upgrades.hp + 1 : upgrades.hp,
        perk === 'bombs' ? upgrades.maxBombs + 1 : upgrades.maxBombs,
        perk === 'flame' ? upgrades.bombRange + 1 : upgrades.bombRange,
        perk === 'speed' ? upgrades.speed + 0.5 : upgrades.speed,
        hero,
        g.events
      );
      g.auto = autoPlay;
      g.unblock();
      syncHud();
      window.clearInterval(hudTimerRef.current);
      hudTimerRef.current = window.setInterval(syncHud, 250);
    },
    [achvSet, autoPlay, hero, setStats, stats.blocks, stats.enemies, syncHud, unlock, upgrades, sparks, saveStatsToServer]
  );

  const enterLevel = useCallback(
    (levelIndex: number) => {
      setScreen('game');
      requestAnimationFrame(() => {
        startLevel(levelIndex, 0);
      });
    },
    [startLevel]
  );

  const handleHome = useCallback(() => {
    gameRef.current?.stop();
    gameRef.current = null;
    window.clearInterval(hudTimerRef.current);
    setResult(null);
    setScreen('home');
    loadLeaders();
  }, [loadLeaders]);

  const commitResult = useCallback(
    (win: boolean) => {
      const g = gameRef.current;
      const earned = g ? g.levelSparks : 0;
      const newTotal = sparks + earned;
      let newBest = bestLevel;
      if (win) {
        newBest = Math.max(bestLevel, level + 1);
        setBestLevel(newBest);
        if (g) {
          setUpgrades({
            maxBombs: g.maxBombs,
            bombRange: g.bombRange,
            speed: g.speed,
            hp: Math.max(3, g.hp),
          });
        }
      }
      setSparks(newTotal);
      saveToServer(playerName || 'Adventurer', newTotal, newBest);
    },
    [bestLevel, level, playerName, saveToServer, setBestLevel, setSparks, setUpgrades, sparks]
  );

  const onResultNext = useCallback(() => {
    commitResult(true);
    const next = level + 1;
    setBestLevel(Math.max(bestLevel, next));
    enterLevel(next);
  }, [bestLevel, commitResult, enterLevel, level, setBestLevel]);

  const onResultRetry = useCallback(() => {
    commitResult(false);
    enterLevel(level);
  }, [commitResult, enterLevel, level]);

  // pause when tab hidden
  useEffect(() => {
    const onVis = () => {
      const g = gameRef.current;
      if (!g) return;
      if (document.hidden) g.stop();
      else g.resume();
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  if (screen === 'heroes') {
    return (
      <HeroPicker
        selected={heroId}
        onSelect={(id) => {
          setHeroId(id);
          setScreen('home');
        }}
        onBack={() => setScreen('home')}
      />
    );
  }

  if (screen === 'home') {
    return (
      <HomeScreen
        playerName={playerName}
        sparks={sparks}
        bestLevel={bestLevel}
        heroId={heroId}
        autoPlay={autoPlay}
        achievements={achvSet}
        leaders={leaders}
        onPlay={() => enterLevel(bestLevel)}
        onNameChange={setPlayerName}
        onOpenHeroes={() => setScreen('heroes')}
        onToggleAuto={() => setAutoPlay(!autoPlay)}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gradient-to-b from-sky-200 to-sky-50 overflow-hidden">
      <Hud
        sparks={sparks + levelSparks}
        hp={hud.hp}
        maxHp={upgrades.hp + (hero.perk === 'heart' ? 1 : 0)}
        bombs={hud.maxBombs}
        range={hud.bombRange}
        speed={hud.speed}
        level={level}
        levelName={theme.name}
        levelSparks={levelSparks}
        targetSparks={def.sparks}
        enemiesLeft={hud.enemiesLeft}
        gained={gained}
        auto={autoPlay}
      />
      <div className="flex-1 min-h-0 px-2 pt-2">
        <div className="w-full h-full max-w-xl mx-auto rounded-3xl overflow-hidden shadow-lift border-4 border-white bg-sky-100 relative">
          <canvas ref={canvasRef} className="w-full h-full block" />
          {autoPlay && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-meadow-600/90 text-white px-3 py-1 shadow-soft pointer-events-none">
              <Bot className="w-3.5 h-3.5" />
              <span className="text-[10px] font-extrabold tracking-wide">AUTO PLAY</span>
            </div>
          )}
          {toast && (
            <div className="absolute top-12 left-1/2 -translate-x-1/2 anim-pop pointer-events-none">
              <div className="flex items-center gap-2 rounded-2xl bg-white shadow-lift border-2 border-gold-400 px-4 py-2">
                <span className="text-xl">🏅</span>
                <div>
                  <div className="text-[9px] font-bold uppercase tracking-wide text-gold-600">Badge earned</div>
                  <div className="font-display font-extrabold text-sm text-stone-800">{toast}</div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <TouchControls
        onDirDown={(d) => gameRef.current?.pressDir(d)}
        onDirUp={(d) => gameRef.current?.releaseDir(d)}
        onBomb={() => gameRef.current?.requestBomb()}
      />
      {result && (
        <ResultScreen
          win={result.win}
          levelIndex={level}
          levelName={theme.name}
          levelSparks={levelSparks}
          totalSparks={sparks + levelSparks}
          bestLevel={bestLevel}
          flawless={result.win && !result.lostHp}
          onRetry={onResultRetry}
          onNext={onResultNext}
          onHome={() => {
            commitResult(result.win);
            handleHome();
          }}
        />
      )}
    </div>
  );
}
