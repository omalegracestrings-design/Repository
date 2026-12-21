import { Bomb } from 'lucide-react';

interface TouchControlsProps {
  onDirDown: (dir: { x: number; y: number }) => void;
  onDirUp: (dir: { x: number; y: number }) => void;
  onBomb: () => void;
}

const btn =
  'w-14 h-14 rounded-2xl bg-white/95 shadow-soft border border-cream-300 flex items-center justify-center text-stone-600 active:bg-meadow-100 active:scale-95 transition-transform select-none';

export function TouchControls({ onDirDown, onDirUp, onBomb }: TouchControlsProps) {
  const dirs = [
    { key: 'up', dir: { x: 0, y: -1 }, label: '↑' },
    { key: 'left', dir: { x: -1, y: 0 }, label: '←' },
    { key: 'right', dir: { x: 1, y: 0 }, label: '→' },
    { key: 'down', dir: { x: 0, y: 1 }, label: '↓' },
  ];

  const bind = (dir: { x: number; y: number }) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
      onDirDown(dir);
    },
    onPointerUp: () => onDirUp(dir),
    onPointerLeave: () => onDirUp(dir),
    onPointerCancel: () => onDirUp(dir),
  });

  return (
    <div className="flex items-end justify-between px-6 pb-5 pt-2 select-none">
      <div className="grid grid-cols-3 grid-rows-3 gap-1.5">
        {dirs.map((d, i) => (
          <button
            key={d.key}
            {...bind(d.dir)}
            className={`${btn} font-display text-xl font-extrabold ${
              i === 0 ? 'col-start-2 row-start-1' : i === 1 ? 'col-start-1 row-start-2' : i === 2 ? 'col-start-3 row-start-2' : 'col-start-2 row-start-3'
            }`}
            aria-label={`Move ${d.key}`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <button
        onPointerDown={(e) => {
          e.preventDefault();
          onBomb();
        }}
        className="w-20 h-20 rounded-full bg-gradient-to-b from-rose-400 to-rose-500 shadow-lift border-4 border-white flex flex-col items-center justify-center text-white active:scale-95 transition-transform select-none"
        aria-label="Drop bomb"
      >
        <Bomb className="w-8 h-8" />
        <span className="text-[10px] font-extrabold tracking-wide">DROP</span>
      </button>
    </div>
  );
}
