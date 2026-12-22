import { ACHIEVEMENTS } from '@/game/achievements';
import { Award, Lock } from 'lucide-react';

const ICON_FALLBACK: Record<string, string> = {
  bomb: '💣', crosshair: '🎯', skull: '💀', crown: '👑',
  coin: '🪙', coins: '💰', gem: '💎', hammer: '🔨', wreck: '🧨',
  link: '🔗', network: '🕸️', shield: '🛡️', map: '🗺️', ruins: '🏛️', star: '⭐',
};

interface AchievementsPanelProps {
  unlocked: Set<string>;
}

export function AchievementsPanel({ unlocked }: AchievementsPanelProps) {
  return (
    <div className="mt-8 w-full">
      <div className="flex items-center gap-2 px-1 mb-2">
        <Award className="w-4 h-4 text-gold-500" />
        <span className="text-xs font-extrabold uppercase tracking-wide text-stone-500">
          Badges · {unlocked.size}/{ACHIEVEMENTS.length}
        </span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {ACHIEVEMENTS.map((a) => {
          const got = unlocked.has(a.id);
          return (
            <div
              key={a.id}
              title={`${a.name} — ${a.desc}`}
              className={`relative aspect-square rounded-2xl flex items-center justify-center border-2 transition-all ${
                got
                  ? 'bg-gradient-to-br from-gold-200 to-gold-400 border-gold-500 shadow-soft'
                  : 'bg-cream-100 border-cream-300'
              }`}
            >
              <span className={`text-xl ${got ? '' : 'opacity-25 grayscale'}`}>
                {ICON_FALLBACK[a.icon] ?? '🏅'}
              </span>
              {!got && (
                <Lock className="absolute bottom-1 right-1 w-3 h-3 text-stone-400" />
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] font-semibold text-stone-400 text-center">
        Hover a badge to see how to earn it.
      </p>
    </div>
  );
}
