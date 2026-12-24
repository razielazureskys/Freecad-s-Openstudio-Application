/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {X} from 'lucide-react';
import {useCallback, useEffect, useState} from 'react';
import {CodeInspector} from './components/CodeInspector';
import {ConceptMapView} from './components/ConceptMapView';
import {DirectoryTree} from './components/DirectoryTree';
import {ExportPreviewView} from './components/ExportPreviewView';
import {InspectorRail} from './components/InspectorRail';
import {TopBar} from './components/TopBar';
import {ValidationView} from './components/ValidationView';
import {ALL_WORKBENCH_FILES, FILE_BY_PATH} from './data/workbenchIndex';
import {AppView, ExportSchemaId} from './types/workbench';
import {downloadWorkbenchZip} from './utils/zipExporter';

const THEME_STORAGE_KEY = 'openstudiobem_theme';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('explorer');
  const [selectedPath, setSelectedPath] = useState<string>('core/models.py');
  const [focusLine, setFocusLine] = useState<number | null>(null);
  const [activeSchema, setActiveSchema] = useState<ExportSchemaId>('json');
  const [mobileTreeOpen, setMobileTreeOpen] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage restrictions
    }
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  const handleSelectFile = useCallback((path: string, line?: number) => {
    if (!FILE_BY_PATH[path]) return;
    setSelectedPath(path);
    setFocusLine(line ?? null);
    setActiveView('explorer');
    setMobileTreeOpen(false);
  }, []);

  const handleClearFocusLine = useCallback(() => {
    setFocusLine(null);
  }, []);

  const handleDownloadZip = useCallback(async () => {
    setIsDownloading(true);
    try {
      const count = await downloadWorkbenchZip(activeSchema);
      showToast(`Downloaded OpenStudioBEM ZIP (${count} files, default schema: ${activeSchema}).`);
    } catch {
      showToast('Unable to package ZIP archive in this browser.');
    } finally {
      setIsDownloading(false);
    }
  }, [activeSchema, showToast]);

  const activeFile = FILE_BY_PATH[selectedPath] ?? ALL_WORKBENCH_FILES[0];

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-[#F6F8FA] text-[#111827] dark:bg-[#0B1120] dark:text-[#E5E7EB]">
      <TopBar
        activeView={activeView}
        onSelectView={setActiveView}
        onDownloadZip={handleDownloadZip}
        isDownloading={isDownloading}
        onToggleMobileTree={() => setMobileTreeOpen((o) => !o)}
      />

      {/* Mobile Compact Navigation Bar */}
      <nav
        aria-label="Mobile workspace views"
        className="md:hidden shrink-0 flex items-center gap-1 px-2 py-1.5 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800 overflow-x-auto"
      >
        {(
          [
            {id: 'explorer', label: 'Explorer'},
            {id: 'concepts', label: 'Concepts'},
            {id: 'export', label: 'Export'},
            {id: 'validation', label: 'Validate'},
          ] as {id: AppView; label: string}[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveView(item.id)}
            className={`flex-1 px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors ${
              activeView === item.id
                ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {/* Main Workspace Area */}
      <div className="flex-1 min-h-0 flex relative overflow-hidden">
        {activeView === 'explorer' && (
          <>
            {/* Desktop Directory Tree */}
            <div className="hidden lg:flex w-[272px] shrink-0 h-full">
              <DirectoryTree
                selectedPath={activeFile.path}
                activeSchema={activeSchema}
                onSelectFile={(p) => handleSelectFile(p)}
                onSelectSchema={setActiveSchema}
                onOpenExportView={() => setActiveView('export')}
              />
            </div>

            {/* Mobile Tree Drawer */}
            {mobileTreeOpen && (
              <div className="lg:hidden fixed inset-0 z-40 flex">
                <div
                  className="fixed inset-0 bg-slate-900/50"
                  onClick={() => setMobileTreeOpen(false)}
                />
                <div className="relative z-50 w-[280px] max-w-[85vw] h-full shadow-xl flex flex-col">
                  <div className="flex items-center justify-between px-3 py-2 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800">
                    <span className="font-display text-sm font-semibold">Workbench Files</span>
                    <button
                      type="button"
                      onClick={() => setMobileTreeOpen(false)}
                      aria-label="Close directory tree"
                      className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="flex-1 min-h-0">
                    <DirectoryTree
                      selectedPath={activeFile.path}
                      activeSchema={activeSchema}
                      onSelectFile={(p) => handleSelectFile(p)}
                      onSelectSchema={setActiveSchema}
                      onOpenExportView={() => {
                        setMobileTreeOpen(false);
                        setActiveView('export');
                      }}
                    />
                  </div>
                </div>
              </div>
            )}

            <CodeInspector
              file={activeFile}
              focusLine={focusLine}
              onClearFocusLine={handleClearFocusLine}
            />

            <InspectorRail
              file={activeFile}
              onSelectFile={handleSelectFile}
              darkMode={darkMode}
              onToggleDarkMode={() => setDarkMode((d) => !d)}
            />
          </>
        )}

        {activeView === 'concepts' && <ConceptMapView onOpenFile={handleSelectFile} />}

        {activeView === 'export' && (
          <ExportPreviewView
            activeSchema={activeSchema}
            onSelectSchema={setActiveSchema}
            onOpenFile={handleSelectFile}
          />
        )}

        {activeView === 'validation' && <ValidationView onOpenFile={handleSelectFile} />}
      </div>

      {/* Transient Download Confirmation Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-lg bg-[#0F172A] text-white text-xs font-medium shadow-lg border border-slate-700"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
