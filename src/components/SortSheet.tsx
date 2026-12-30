import {
  ArrowDownWideNarrow,
  ArrowUpNarrowWide,
  Calendar,
  Check,
  Clock,
  FileClock,
  GripVertical,
  ListMusic,
  Mic2,
  SortAsc,
  Disc3,
} from 'lucide-react';
import { SortDirection, SortField } from '../types';
import { cn } from '../utils';

interface SortSheetProps {
  open: boolean;
  onClose: () => void;
  sortField: SortField;
  sortDirection: SortDirection;
  onSelectSort: (field: SortField, direction?: SortDirection) => void;
  allowCustom?: boolean;
}

const SORT_OPTIONS: Array<{
  id: SortField;
  label: string;
  desc: string;
  icon: typeof SortAsc;
  defaultDir: SortDirection;
}> = [
  { id: 'title', label: 'Name', desc: 'Track title alphabetically', icon: SortAsc, defaultDir: 'asc' },
  {
    id: 'dateAdded',
    label: 'Added to Library',
    desc: 'When you imported it',
    icon: Clock,
    defaultDir: 'desc',
  },
  {
    id: 'created',
    label: 'Created Date',
    desc: 'File creation / modified date',
    icon: FileClock,
    defaultDir: 'desc',
  },
  { id: 'year', label: 'Date (Year)', desc: 'Release year tag', icon: Calendar, defaultDir: 'desc' },
  { id: 'artist', label: 'Artist', desc: 'Artist name', icon: Mic2, defaultDir: 'asc' },
  { id: 'album', label: 'Album', desc: 'Album name', icon: Disc3, defaultDir: 'asc' },
  { id: 'duration', label: 'Duration', desc: 'Track length', icon: ListMusic, defaultDir: 'desc' },
  {
    id: 'custom',
    label: 'Custom Order',
    desc: 'Reorder tracks manually',
    icon: GripVertical,
    defaultDir: 'asc',
  },
];

export function getSortLabel(field: SortField): string {
  return SORT_OPTIONS.find((o) => o.id === field)?.label ?? 'Name';
}

export function SortSheet({
  open,
  onClose,
  sortField,
  sortDirection,
  onSelectSort,
  allowCustom = true,
}: SortSheetProps) {
  if (!open) return null;

  const options = allowCustom ? SORT_OPTIONS : SORT_OPTIONS.filter((o) => o.id !== 'custom');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-xs p-0 md:p-4"
      onClick={onClose}
    >
      <div
        className="w-full md:max-w-sm rounded-t-3xl md:rounded-2xl border border-zinc-700/80 bg-[#141822] shadow-2xl overflow-hidden animate-slide-up md:animate-scale-in pb-[calc(env(safe-area-inset-bottom,0px)+8px)] md:pb-2"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Sort By</h2>
            <p className="text-[11px] text-zinc-400">
              {sortField === 'custom'
                ? 'Use ↑ / ↓ arrows on each track to reorder'
                : `Currently: ${getSortLabel(sortField)} (${sortDirection === 'asc' ? 'Ascending' : 'Descending'})`}
            </p>
          </div>
          {sortField !== 'custom' && (
            <button
              onClick={() => onSelectSort(sortField, sortDirection === 'asc' ? 'desc' : 'asc')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-zinc-700 active:scale-95 transition cursor-pointer"
            >
              {sortDirection === 'asc' ? (
                <>
                  <ArrowUpNarrowWide className="w-3.5 h-3.5" /> Asc
                </>
              ) : (
                <>
                  <ArrowDownWideNarrow className="w-3.5 h-3.5" /> Desc
                </>
              )}
            </button>
          )}
        </div>

        <div className="p-2 space-y-0.5 max-h-[60dvh] overflow-y-auto scroll-touch">
          {options.map((opt) => {
            const Icon = opt.icon;
            const active = sortField === opt.id;
            return (
              <button
                key={opt.id}
                onClick={() => {
                  if (active && opt.id !== 'custom') {
                    onSelectSort(opt.id, sortDirection === 'asc' ? 'desc' : 'asc');
                  } else {
                    onSelectSort(opt.id, opt.defaultDir);
                  }
                  onClose();
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 md:py-2.5 text-left transition active:scale-[0.99] cursor-pointer',
                  active
                    ? 'bg-emerald-500/15 text-emerald-200'
                    : 'text-zinc-200 hover:bg-zinc-800'
                )}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={cn(
                      'w-4 h-4 shrink-0',
                      active ? 'text-emerald-400' : 'text-zinc-400'
                    )}
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium">{opt.label}</div>
                    <div className="text-[11px] text-zinc-500">{opt.desc}</div>
                  </div>
                </div>
                {active && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
              </button>
            );
          })}

          <button
            onClick={onClose}
            className="md:hidden mt-1 w-full rounded-xl bg-zinc-800/90 py-3 text-center text-sm font-semibold text-zinc-200 active:bg-zinc-700 cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
