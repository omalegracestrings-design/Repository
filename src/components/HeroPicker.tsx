import { useState } from 'react';
import { Heart, Sparkles, Zap } from 'lucide-react';
import { HEROES, PERK_LABEL, type Hero } from '@/game/heroes';

interface HeroPickerProps {
  selected: string;
  onSelect: (id: string) => void;
  onBack: () => void;
}

const perkIcon: Record<Hero['perk'], typeof Zap> = {
  bombs: Zap,
  flame: Sparkles,
  speed: Zap,
  heart: Heart,
};

export function HeroPicker({ selected, onSelect, onBack }: HeroPickerProps) {
  const [hover, setHover] = useState<string | null>(null);
  const active = HEROES.find((h) => h.id === selected) ?? HEROES[0];

  return (
    <div className="min-h-screen bg-gradient-to-b from-sky-300 via-sky-100 to-cream-100 flex flex-col items-center">
      <div className="w-full max-w-lg px-5 pt-8 pb-8">
        <div className="flex items-center justify-between">
          <button
            onClick={onBack}
            className="rounded-full bg-white shadow-soft border border-cream-300 px-4 py-2 text-sm font-extrabold text-stone-600 active:scale-95 transition-transform"
          >
            Back
          </button>
          <h1 className="font-display text-2xl font-extrabold text-stone-800">Choose Your Hero</h1>
          <div className="w-16" />
        </div>

        <div className="mt-5 rounded-2xl bg-white shadow-soft border border-cream-300 p-4 flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl shadow-soft"
            style={{ background: `linear-gradient(135deg, ${active.helmetColor}33, ${active.bodyColor}33)` }}
          >
            <span
              className="w-10 h-10 rounded-full block"
              style={{ background: `linear-gradient(180deg, ${active.helmetColor} 45%, ${active.headColor} 45%)` }}
            />
          </div>
          <div className="flex-1">
            <div className="font-display font-extrabold text-lg text-stone-800">{active.name}</div>
            <div className="text-xs font-bold text-stone-400">{active.title}</div>
            <div className="mt-1 inline-flex items-center gap-1 rounded-full bg-meadow-50 border border-meadow-200 px-2.5 py-0.5">
              <Sparkles className="w-3 h-3 text-meadow-600" />
              <span className="text-[11px] font-extrabold text-meadow-800">{PERK_LABEL[active.perk]}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-5 gap-2">
          {HEROES.map((h) => {
            const isSel = h.id === selected;
            return (
              <button
                key={h.id}
                onClick={() => onSelect(h.id)}
                onMouseEnter={() => setHover(h.id)}
                onMouseLeave={() => setHover(null)}
                className={`relative rounded-2xl p-2 shadow-soft border-2 transition-all active:scale-95 ${
                  isSel ? 'border-gold-500 bg-gold-50 scale-105' : 'border-transparent bg-white'
                }`}
                aria-label={`Select ${h.name}`}
              >
                <span
                  className="w-full aspect-square rounded-full block border-2 border-white shadow-soft"
                  style={{ background: `linear-gradient(180deg, ${h.helmetColor} 45%, ${h.headColor} 45%)` }}
                />
                <span className="mt-1 block text-[10px] font-extrabold text-stone-600 truncate">{h.name}</span>
                {hover === h.id && !isSel && (
                  <span className="absolute inset-x-0 -top-8 mx-auto w-max rounded-lg bg-stone-800 text-white text-[10px] font-bold px-2 py-1">
                    {h.title}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
