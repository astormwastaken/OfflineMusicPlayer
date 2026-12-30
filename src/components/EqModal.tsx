import { SlidersHorizontal, X } from 'lucide-react';
import { usePlayerStore } from '../store/playerStore';
import { useUIStore } from '../store/uiStore';
import { cn, EQ_LABELS, EQ_PRESETS } from '../utils';

export function EqModal() {
  const eqOpen = useUIStore((s) => s.eqOpen);
  const setEqOpen = useUIStore((s) => s.setEqOpen);

  const eqEnabled = usePlayerStore((s) => s.eqEnabled);
  const eqPreset = usePlayerStore((s) => s.eqPreset);
  const eqGains = usePlayerStore((s) => s.eqGains);
  const setEqEnabled = usePlayerStore((s) => s.setEqEnabled);
  const setEqPreset = usePlayerStore((s) => s.setEqPreset);
  const setEqBand = usePlayerStore((s) => s.setEqBand);

  if (!eqOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
      onClick={() => setEqOpen(false)}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-zinc-800 bg-[#12161f] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-zinc-100">5-Band Equalizer</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setEqEnabled(!eqEnabled)}
              className={cn(
                'rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer',
                eqEnabled
                  ? 'bg-emerald-500 text-zinc-950'
                  : 'bg-zinc-800 text-zinc-400 hover:text-zinc-200'
              )}
            >
              {eqEnabled ? 'ON' : 'OFF'}
            </button>
            <button
              onClick={() => setEqOpen(false)}
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 cursor-pointer"
              aria-label="Close equalizer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Presets */}
        <div className="flex flex-wrap gap-1.5 mb-5">
          {EQ_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => setEqPreset(preset.id)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-medium transition cursor-pointer',
                eqPreset === preset.id
                  ? 'bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40'
                  : 'bg-zinc-800/80 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200'
              )}
            >
              {preset.name}
            </button>
          ))}
        </div>

        {/* Band Sliders */}
        <div
          className={cn(
            'grid grid-cols-5 gap-3 py-3 rounded-xl bg-zinc-900/70 border border-zinc-800/80 px-3',
            !eqEnabled && 'opacity-50'
          )}
        >
          {EQ_LABELS.map((label, idx) => {
            const val = eqGains[idx] ?? 0;
            return (
              <div key={label} className="flex flex-col items-center gap-2">
                <span className="text-[11px] tabular-nums text-emerald-300 font-medium">
                  {val > 0 ? `+${val}` : val}dB
                </span>
                <div className="flex h-32 items-center justify-center">
                  <input
                    type="range"
                    min={-12}
                    max={12}
                    step={0.5}
                    value={val}
                    onChange={(e) => setEqBand(idx, parseFloat(e.target.value))}
                    className="w-28 -rotate-90 accent-emerald-400 cursor-pointer"
                    aria-label={`${label} band`}
                  />
                </div>
                <span className="text-[10px] font-medium text-zinc-400">{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
