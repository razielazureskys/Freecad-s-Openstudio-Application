import {ArrowDownLeft, ArrowUpRight, Moon, Sun} from 'lucide-react';
import {useMemo} from 'react';
import {FILE_BY_PATH, getDependents} from '../data/workbenchIndex';
import {WorkbenchFile} from '../types/workbench';
import {parsePythonSymbols} from '../utils/symbolParser';

interface InspectorRailProps {
  file: WorkbenchFile;
  onSelectFile: (path: string, line?: number) => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function InspectorRail({
  file,
  onSelectFile,
  darkMode,
  onToggleDarkMode,
}: InspectorRailProps) {
  const dependents = useMemo(() => getDependents(file.path), [file.path]);
  const symbols = useMemo(() => parsePythonSymbols(file).slice(0, 10), [file]);

  return (
    <aside className="hidden xl:flex flex-col w-[280px] shrink-0 h-full bg-white dark:bg-[#0F172A] border-l border-slate-200 dark:border-slate-800">
      <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
        {/* Module Overview */}
        <div className="p-4 space-y-2">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Module Summary
          </h3>
          <p className="text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-400">
            {file.summary}
          </p>
          <div className="pt-1 flex items-center gap-2 text-[11.5px] text-slate-500 dark:text-slate-400">
            <span>Layer: {file.layer}</span>
            <span aria-hidden="true">·</span>
            <span>{file.language}</span>
          </div>
        </div>

        {/* Dependency Graph */}
        <div className="p-4 space-y-3">
          <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Dependencies
          </h3>

          <div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 dark:text-slate-400 mb-1.5">
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Imports ({file.imports.length})</span>
            </div>
            {file.imports.length === 0 ? (
              <p className="text-[12px] text-slate-400 dark:text-slate-500">
                Zero internal module imports.
              </p>
            ) : (
              <ul className="space-y-1">
                {file.imports.map((imp) => (
                  <li key={imp}>
                    <button
                      type="button"
                      onClick={() => FILE_BY_PATH[imp] && onSelectFile(imp)}
                      className="w-full text-left font-mono text-[11.5px] text-blue-700 dark:text-blue-400 hover:underline truncate"
                    >
                      {imp}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-[11.5px] text-slate-500 dark:text-slate-400 mb-1.5">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              <span>Imported by ({dependents.length})</span>
            </div>
            {dependents.length === 0 ? (
              <p className="text-[12px] text-slate-400 dark:text-slate-500">
                Top-level entry or leaf module.
              </p>
            ) : (
              <ul className="space-y-1">
                {dependents.map((dep) => (
                  <li key={dep.path}>
                    <button
                      type="button"
                      onClick={() => onSelectFile(dep.path)}
                      className="w-full text-left font-mono text-[11.5px] text-blue-700 dark:text-blue-400 hover:underline truncate"
                    >
                      {dep.path}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {/* Quick Symbol Jump */}
        {symbols.length > 0 && (
          <div className="p-4 space-y-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Jump to Symbol
            </h3>
            <ul className="space-y-1">
              {symbols.map((sym) => (
                <li key={`${sym.name}-${sym.line}`}>
                  <button
                    type="button"
                    onClick={() => onSelectFile(file.path, sym.line)}
                    className="w-full flex items-center justify-between gap-2 text-left py-0.5 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded px-1 -mx-1 transition-colors"
                  >
                    <span className="font-mono text-[11.5px] text-slate-700 dark:text-slate-300 truncate">
                      {sym.name}
                    </span>
                    <span className="font-mono text-[10.5px] tabular-nums text-slate-400 shrink-0">
                      :{sym.line}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* SketchUp Note */}
        {file.sketchupAdaptation && (
          <div className="p-4 space-y-1.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              SketchUp → FreeCAD
            </h3>
            <p className="text-[12px] leading-relaxed text-slate-600 dark:text-slate-400">
              {file.sketchupAdaptation}
            </p>
          </div>
        )}
      </div>

      {/* Theme Appearance Switch */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0">
        <span className="text-xs text-slate-500 dark:text-slate-400">Appearance</span>
        <button
          type="button"
          onClick={onToggleDarkMode}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-md hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
        >
          {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          <span>{darkMode ? 'Light' : 'Dark'}</span>
        </button>
      </div>
    </aside>
  );
}
