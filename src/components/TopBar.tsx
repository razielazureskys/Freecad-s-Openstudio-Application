import {Download, Menu} from 'lucide-react';
import {AppView} from '../types/workbench';

interface TopBarProps {
  activeView: AppView;
  onSelectView: (view: AppView) => void;
  onDownloadZip: () => void;
  isDownloading: boolean;
  onToggleMobileTree: () => void;
}

const NAV_ITEMS: {id: AppView; label: string}[] = [
  {id: 'explorer', label: 'Explorer'},
  {id: 'concepts', label: 'Concept Map'},
  {id: 'export', label: 'Export Preview'},
  {id: 'validation', label: 'Validation'},
];

export function TopBar({
  activeView,
  onSelectView,
  onDownloadZip,
  isDownloading,
  onToggleMobileTree,
}: TopBarProps) {
  return (
    <header className="h-14 shrink-0 flex items-center justify-between gap-8 px-4 lg:px-6 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800">
      {/* Zone 1: Single-line brand wordmark */}
      <div className="flex items-center gap-3 shrink-0">
        {activeView === 'explorer' && (
          <button
            type="button"
            onClick={onToggleMobileTree}
            aria-label="Toggle directory tree"
            className="lg:hidden p-2 -ml-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <button
          type="button"
          onClick={() => onSelectView('explorer')}
          className="font-display text-[17px] font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded"
        >
          OpenStudioBEM
        </button>
      </div>

      {/* Zone 2: Clean single-line text navigation links */}
      <nav aria-label="Workspace views" className="hidden md:flex items-center gap-6">
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              className={`relative h-14 flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                isActive
                  ? 'text-blue-700 dark:text-blue-400'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-700 dark:bg-blue-400"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onDownloadZip}
          disabled={isDownloading}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:bg-blue-400 dark:bg-blue-600 dark:hover:bg-blue-500 rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-600 dark:focus-visible:ring-offset-[#0F172A]"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isDownloading ? 'Packaging...' : 'Download Workbench'}</span>
        </button>
      </div>
    </header>
  );
}
