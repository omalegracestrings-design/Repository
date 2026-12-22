import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from '@/game/engine';
import { LEVEL_THEMES, levelDef } from '@/game/levels';
import { Hud } from '@/components/Hud';
import { TouchControls } from '@/components/TouchControls';
import { HomeScreen, type LeaderRow } from '@/components/HomeScreen';
import { ResultScreen } from '@/components/ResultScreen';
import { supabase } from '@/lib/supabase';
import { usePersistentState } from '@/lib/usePersistentState';

type Screen = 'home' | 'game';

const DEVICE_ID_KEY = 'cb-device-id';
const NAME_KEY = 'cb-name';
const SPARKS_KEY = 'cb-sparks';
const LEVEL_KEY = 'cb-level';
const UPGRADES_KEY = 'cb-upgrades';

interface Upgrades {
  maxBombs: number;
  bombRange: number;
  speed: number;
  hp: number;
}

const DEFAULT_UPGRADES: Upgrades = { maxBombs: 1, bombRange: 2, speed: 2.6, hp: 3 };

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
  const [leaders, setLeaders] = useState<LeaderRow[]>([]);
  const [levelSparks, setLevelSparks] = useState(0);
  const [gained, setGained] = useState<number | null>(null);
  const [result, setResult] = useState<null | { win: boolean }>(null);
  const [hud, setHud] = useState({ hp: 3, maxBombs: 1, bombRange: 2, speed: 2.6, enemiesLeft: 0 });

  const level = screen === 'game' ? bestLevel : 0;
  const def = levelDef(level);
  const theme = LEVEL_THEMES[level % LEVEL_THEMES.length];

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
      const g = new Game(canvas, {
        onScore: (amount) => {
          setLevelSparks((s) => s + amount);
          setGained(amount);
          window.setTimeout(() => setGained(null), 900);
        },
        onDeath: () => {
          setResult({ win: false });
        },
        onLevelClear: () => {
          setResult({ win: true });
        },
      });
      gameRef.current = g;
      g.startLevel(
        levelIndex,
        carrySparks,
        upgrades.hp,
        upgrades.maxBombs,
        upgrades.bombRange,
        upgrades.speed
      );
      g.unblock();
      syncHud();
      window.clearInterval(hudTimerRef.current);
      hudTimerRef.current = window.setInterval(syncHud, 250);
    },
    [syncHud, upgrades]
  );

  // start/retry/next all mount the game screen and start the level
  const enterLevel = useCallback(
    (levelIndex: number) => {
      setScreen('game');
      // wait for canvas mount
      requestAnimationFrame(() => {
        startLevel(levelIndex, sparks);
      });
    },
    [sparks, startLevel]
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
        const g2 = g;
        if (g2) {
          setUpgrades({
            maxBombs: g2.maxBombs,
            bombRange: g2.bombRange,
            speed: g2.speed,
            hp: Math.max(3, g2.hp),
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

  if (screen === 'home') {
    return (
      <HomeScreen
        playerName={playerName}
        sparks={sparks}
        bestLevel={bestLevel}
        leaders={leaders}
        onPlay={() => enterLevel(bestLevel)}
        onNameChange={setPlayerName}
      />
    );
  }

  return (
    <div className="h-screen flex flex-col bg-gradient-to-b from-sky-200 to-sky-50 overflow-hidden">
      <Hud
        sparks={sparks + levelSparks}
        hp={hud.hp}
        maxHp={3}
        bombs={hud.maxBombs}
        range={hud.bombRange}
        speed={hud.speed}
        level={level}
        levelName={theme.name}
        levelSparks={levelSparks}
        targetSparks={def.sparks}
        enemiesLeft={hud.enemiesLeft}
        gained={gained}
      />
      <div className="flex-1 min-h-0 px-2 pt-2">
        <div className="w-full h-full max-w-xl mx-auto rounded-3xl overflow-hidden shadow-lift border-4 border-white bg-sky-100 relative">
          <canvas ref={canvasRef} className="w-full h-full block" />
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
