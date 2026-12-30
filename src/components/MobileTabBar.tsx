import { Disc3, Library, Mic2, Music, Settings } from 'lucide-react';
import { useUIStore } from '../store/uiStore';
import { NavView } from '../types';
import { cn } from '../utils';

interface MobileTabBarProps {
  onOpenLibraryHub: () => void;
  libraryHubActive: boolean;
}

export function MobileTabBar({ onOpenLibraryHub, libraryHubActive }: MobileTabBarProps) {
  const activeView = useUIStore((s) => s.activeView);
  const setView = useUIStore((s) => s.setView);

  const isCollectionActive =
    libraryHubActive ||
    activeView === 'favorites' ||
    activeView === 'recent' ||
    activeView === 'genres' ||
    activeView === 'folders' ||
    activeView === 'playlist';

  const tabs: Array<{
    id: string;
    label: string;
    icon: typeof Music;
    active: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'tracks',
      label: 'Tracks',
      icon: Music,
      active: !libraryHubActive && activeView === 'tracks',
      onClick: () => setView('tracks' as NavView),
    },
    {
      id: 'albums',
      label: 'Albums',
      icon: Disc3,
      active: !libraryHubActive && activeView === 'albums',
      onClick: () => setView('albums' as NavView),
    },
    {
      id: 'artists',
      label: 'Artists',
      icon: Mic2,
      active: !libraryHubActive && activeView === 'artists',
      onClick: () => setView('artists' as NavView),
    },
    {
      id: 'library',
      label: 'Library',
      icon: Library,
      active: isCollectionActive,
      onClick: onOpenLibraryHub,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: Settings,
      active: !libraryHubActive && activeView === 'settings',
      onClick: () => setView('settings' as NavView),
    },
  ];

  return (
    <nav
      aria-label="Mobile Navigation"
      className="md:hidden shrink-0 border-t border-zinc-800/80 bg-[#0b0e14]/95 backdrop-blur-xl pb-safe"
    >
      <div className="grid grid-cols-5 h-14 px-safe">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={tab.onClick}
              className={cn(
                'flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition active:scale-95 cursor-pointer',
                tab.active ? 'text-emerald-400' : 'text-zinc-500'
              )}
            >
              <Icon className="w-5 h-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
