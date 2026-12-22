import { Bot, Coins, Flame, Gauge, Heart, Plus, Sparkles, Bomb as BombIcon } from 'lucide-react';

interface HudProps {
  sparks: number;
  hp: number;
  maxHp: number;
  bombs: number;
  range: number;
  speed: number;
  level: number;
  levelName: string;
  levelSparks: number;
  targetSparks: number;
  enemiesLeft: number;
  gained: number | null;
  auto?: boolean;
}

export function Hud({
  sparks,
  hp,
  maxHp,
  bombs,
  range,
  speed,
  level,
  levelName,
  levelSparks,
  targetSparks,
  enemiesLeft,
  gained,
  auto,
}: HudProps) {
  const pct = Math.min(100, Math.round((levelSparks / targetSparks) * 100));
  return (
    <div className="w-full max-w-xl mx-auto px-3 pt-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 rounded-full bg-white/90 shadow-soft px-3 py-1.5 border border-cream-300">
          <Coins className="w-4 h-4 text-gold-500" />
          <span className="font-display font-extrabold text-stone-800 text-sm tabular-nums">{sparks.toLocaleString()}</span>
          <span className="text-[10px] font-bold text-gold-600 uppercase tracking-wide">$SPARKS</span>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-white/90 shadow-soft px-3 py-1.5 border border-cream-300">
          {Array.from({ length: maxHp }).map((_, i) => (
            <Heart
              key={i}
              className={`w-4 h-4 ${i < hp ? 'text-rose-500 fill-rose-400' : 'text-stone-300'}`}
            />
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 rounded-full bg-white/90 shadow-soft px-3 py-1.5 border border-cream-300">
          <span className="text-[11px] font-bold text-stone-500">LV {level + 1}</span>
          <span className="text-[11px] font-extrabold text-meadow-700">{levelName}</span>
          {auto && (
            <span className="inline-flex items-center gap-1 rounded-full bg-meadow-100 px-1.5 py-0.5">
              <Bot className="w-3 h-3 text-meadow-700" />
              <span className="text-[9px] font-extrabold text-meadow-800">AUTO</span>
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold text-stone-600">
          <span className="inline-flex items-center gap-1">
            <BombIcon className="w-3.5 h-3.5 text-sky-600" /> {bombs}
          </span>
          <span className="inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-orange-500" /> {range}
          </span>
          <span className="inline-flex items-center gap-1">
            <Gauge className="w-3.5 h-3.5 text-meadow-600" /> {speed.toFixed(1)}
          </span>
        </div>
      </div>

      <div className="mt-2 flex items-center gap-2">
        <div className="relative flex-1 h-4 rounded-full bg-cream-200 shadow-insetsoft overflow-hidden border border-cream-300">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gold-300 via-gold-400 to-gold-500 transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="text-[10px] font-extrabold text-amber-900 tabular-nums">
              {levelSparks} / {targetSparks} SPARKS
            </span>
          </div>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-white/90 shadow-soft px-2.5 py-1.5 border border-cream-300 text-[11px] font-extrabold text-stone-700">
          <Sparkles className="w-3.5 h-3.5 text-meadow-600" />
          {enemiesLeft} left
        </div>
      </div>

      {gained !== null && (
        <div className="pointer-events-none fixed left-1/2 top-24 -translate-x-1/2 anim-float">
          <div className="flex items-center gap-1 rounded-full bg-gold-400 text-amber-950 font-display font-extrabold px-4 py-1.5 shadow-lift">
            <Plus className="w-4 h-4" strokeWidth={3} />
            {gained} Sparks
          </div>
        </div>
      )}
    </div>
  );
}
