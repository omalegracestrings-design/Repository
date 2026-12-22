import { Coins, Home, RotateCcw, ShieldCheck, Sparkles } from 'lucide-react';

interface ResultScreenProps {
  win: boolean;
  levelIndex: number;
  levelName: string;
  levelSparks: number;
  totalSparks: number;
  bestLevel: number;
  flawless?: boolean;
  onRetry: () => void;
  onNext: () => void;
  onHome: () => void;
}

export function ResultScreen({
  win,
  levelIndex,
  levelName,
  levelSparks,
  totalSparks,
  bestLevel,
  flawless,
  onRetry,
  onNext,
  onHome,
}: ResultScreenProps) {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-stone-900/40 backdrop-blur-sm px-6">
      <div className="anim-pop w-full max-w-sm rounded-3xl bg-cream-50 shadow-lift border border-cream-300 p-6 text-center">
        <div
          className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center -rotate-3 ${
            win ? 'bg-gradient-to-br from-gold-300 to-gold-500' : 'bg-gradient-to-br from-stone-300 to-stone-400'
          }`}
        >
          <span className="text-3xl" role="img" aria-hidden>
            {win ? '🏆' : '💥'}
          </span>
        </div>
        <h2 className="mt-4 font-display text-2xl font-extrabold text-stone-800">
          {win ? 'Level Cleared!' : 'Blasted!'}
        </h2>
        <p className="mt-1 text-sm font-semibold text-stone-500">
          {win ? `${levelName} is safe — on to the next map!` : 'The foes got the best of you this time.'}
        </p>

        <div className="mt-5 rounded-2xl bg-white border border-cream-300 shadow-soft p-4">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 font-bold text-stone-500">
              <Sparkles className="w-4 h-4 text-meadow-600" /> Level reward
            </span>
            <span className="font-display font-extrabold text-stone-800 tabular-nums">+{levelSparks}</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-sm">
            <span className="flex items-center gap-1.5 font-bold text-stone-500">
              <Coins className="w-4 h-4 text-gold-500" /> Total Sparks
            </span>
            <span className="font-display font-extrabold text-gold-600 tabular-nums">{totalSparks.toLocaleString()}</span>
          </div>
        </div>

        {win && flawless && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-gold-50 border border-gold-300 px-3 py-2.5">
            <span className="text-lg">🏅</span>
            <p className="text-xs font-bold text-gold-700 text-left">Flawless Victory badge earned — not a single heart lost!</p>
          </div>
        )}

        {win && (
          <div className="mt-3 flex items-center gap-2 rounded-2xl bg-meadow-50 border border-meadow-200 px-3 py-2.5">
            <ShieldCheck className="w-4 h-4 text-meadow-700 shrink-0" />
            <p className="text-xs font-bold text-meadow-800 text-left">
              Level {levelIndex + 2} unlocked{bestLevel < levelIndex + 1 ? ' — new best!' : '!'} Progress is saved automatically.
            </p>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2">
          {win ? (
            <button
              onClick={onNext}
              className="w-full rounded-2xl bg-gradient-to-b from-meadow-400 to-meadow-600 text-white font-display font-extrabold text-lg py-3.5 shadow-lift border-b-4 border-meadow-800 active:translate-y-0.5 active:border-b-2 transition-all"
            >
              NEXT LEVEL
            </button>
          ) : (
            <button
              onClick={onRetry}
              className="w-full rounded-2xl bg-gradient-to-b from-gold-400 to-gold-600 text-white font-display font-extrabold text-lg py-3.5 shadow-lift border-b-4 border-gold-700 active:translate-y-0.5 active:border-b-2 transition-all"
            >
              TRY AGAIN
            </button>
          )}
          <button
            onClick={onHome}
            className="w-full rounded-2xl bg-white text-stone-600 font-display font-extrabold text-sm py-3 shadow-soft border border-cream-300 active:scale-[0.98] transition-transform flex items-center justify-center gap-2"
          >
            {win ? <Home className="w-4 h-4" /> : <RotateCcw className="w-4 h-4" />}
            {win ? 'Back to Map' : 'Back to Map'}
          </button>
        </div>
      </div>
    </div>
  );
}
