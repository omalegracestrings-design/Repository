import { useEffect, useRef } from 'react';
import { Coins, Crown, Play, Trophy } from 'lucide-react';

export interface LeaderRow {
  id: string;
  name: string;
  sparks: number;
  best_level: number;
}

interface HomeScreenProps {
  playerName: string;
  sparks: number;
  bestLevel: number;
  leaders: LeaderRow[];
  onPlay: () => void;
  onNameChange: (name: string) => void;
}

export function HomeScreen({ playerName, sparks, bestLevel, leaders, onPlay, onNameChange }: HomeScreenProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.value = playerName;
    const on = () => onNameChange(el.value.slice(0, 14));
    el.addEventListener('input', on);
    return () => el.removeEventListener('input', on);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-300 via-sky-100 to-cream-100 flex flex-col items-center">
      <div className="w-full max-w-md flex-1 flex flex-col items-center px-5 pt-10 pb-8">
        <div className="relative">
          <div className="w-24 h-24 rounded-3xl bg-white shadow-lift border-4 border-gold-300 flex items-center justify-center rotate-3">
            <span className="text-5xl" role="img" aria-hidden>
              💣
            </span>
          </div>
          <div className="absolute -bottom-3 -right-4 w-12 h-12 rounded-full bg-gradient-to-br from-gold-300 to-gold-500 border-4 border-white shadow-soft flex items-center justify-center -rotate-6">
            <span className="font-display font-extrabold text-amber-900 text-lg">S</span>
          </div>
        </div>

        <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-stone-800 text-center leading-tight">
          CRYPTO <span className="text-shimmer">BLASTERS</span>
        </h1>
        <p className="mt-2 text-center text-stone-600 font-semibold text-sm leading-relaxed">
          Blast through meadows, ruins and caves. Defeat every foe, crack open the blocks and collect golden Sparks.
        </p>

        <div className="mt-6 w-full flex items-center gap-3">
          <div className="flex-1 rounded-2xl bg-white shadow-soft border border-cream-300 px-4 py-3">
            <div className="flex items-center gap-2">
              <Coins className="w-5 h-5 text-gold-500" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-stone-400">Your Sparks</div>
                <div className="font-display font-extrabold text-lg text-stone-800 tabular-nums">{sparks.toLocaleString()}</div>
              </div>
            </div>
          </div>
          <div className="flex-1 rounded-2xl bg-white shadow-soft border border-cream-300 px-4 py-3">
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-meadow-600" />
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wide text-stone-400">Best Level</div>
                <div className="font-display font-extrabold text-lg text-stone-800 tabular-nums">{bestLevel + 1}</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-4 w-full">
          <label className="text-[11px] font-bold uppercase tracking-wide text-stone-500 px-1">Hero name</label>
          <input
            ref={inputRef}
            defaultValue={playerName}
            maxLength={14}
            placeholder="Adventurer"
            className="mt-1 w-full rounded-2xl bg-white shadow-soft border border-cream-300 px-4 py-3 font-display font-bold text-stone-800 placeholder:text-stone-300 focus:outline-none focus:ring-2 focus:ring-gold-400"
          />
        </div>

        <button
          onClick={onPlay}
          className="mt-6 w-full rounded-2xl bg-gradient-to-b from-meadow-400 to-meadow-600 text-white font-display font-extrabold text-xl py-4 shadow-lift border-b-4 border-meadow-800 active:translate-y-0.5 active:border-b-2 transition-all flex items-center justify-center gap-2"
        >
          <Play className="w-6 h-6 fill-white" />
          {bestLevel > 0 ? `CONTINUE - LEVEL ${bestLevel + 1}` : 'START ADVENTURE'}
        </button>

        <div className="mt-8 w-full">
          <div className="flex items-center gap-2 px-1 mb-2">
            <Crown className="w-4 h-4 text-gold-500" />
            <span className="text-xs font-extrabold uppercase tracking-wide text-stone-500">Top Blasters</span>
          </div>
          <div className="rounded-2xl bg-white shadow-soft border border-cream-300 divide-y divide-cream-200 overflow-hidden">
            {leaders.length === 0 && (
              <div className="px-4 py-4 text-sm font-semibold text-stone-400 text-center">
                No scores yet — be the first legend!
              </div>
            )}
            {leaders.slice(0, 5).map((r, i) => (
              <div key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                <span
                  className={`w-7 h-7 rounded-full flex items-center justify-center font-display font-extrabold text-xs ${
                    i === 0
                      ? 'bg-gold-400 text-amber-950'
                      : i === 1
                        ? 'bg-stone-300 text-stone-700'
                        : i === 2
                          ? 'bg-orange-200 text-orange-800'
                          : 'bg-cream-200 text-stone-500'
                  }`}
                >
                  {i + 1}
                </span>
                <span className="flex-1 font-bold text-stone-700 truncate">{r.name}</span>
                <span className="font-display font-extrabold text-stone-800 tabular-nums">{r.sparks.toLocaleString()}</span>
                <span className="text-[10px] font-bold text-stone-400">LV {r.best_level + 1}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
