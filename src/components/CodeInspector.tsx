import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Minus,
  Plus,
  Search,
  WrapText,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {WorkbenchFile} from '../types/workbench';
import {parsePythonSymbols} from '../utils/symbolParser';
import {TOKEN_CLASS_MAP, tokenizeLines} from '../utils/syntaxHighlight';
import {downloadTextFile} from '../utils/zipExporter';

interface CodeInspectorProps {
  file: WorkbenchFile;
  focusLine: number | null;
  onClearFocusLine: () => void;
}

type InspectorTab = 'source' | 'symbols' | 'architecture';

export function CodeInspector({file, focusLine, onClearFocusLine}: CodeInspectorProps) {
  const [tab, setTab] = useState<InspectorTab>('source');
  const [copied, setCopied] = useState(false);
  const [wrapLines, setWrapLines] = useState(false);
  const [fontSize, setFontSize] = useState(13);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const [showFind, setShowFind] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [activeMatchIdx, setActiveMatchIdx] = useState(0);
  const codeContainerRef = useRef<HTMLDivElement>(null);

  const tokenized = useMemo(
    () => tokenizeLines(file.content, file.language),
    [file.content, file.language],
  );
  const symbols = useMemo(() => parsePythonSymbols(file), [file]);
  const lineCount = tokenized.length;
  const byteSize = useMemo(() => new Blob([file.content]).size, [file.content]);

  const matchingLines = useMemo(() => {
    const q = findQuery.trim().toLowerCase();
    if (!q) return [];
    const lines = file.content.split('\n');
    const hits: number[] = [];
    lines.forEach((line, idx) => {
      if (line.toLowerCase().includes(q)) hits.push(idx + 1);
    });
    return hits;
  }, [file.content, findQuery]);

  useEffect(() => {
    setSelectedLine(null);
    setActiveMatchIdx(0);
  }, [file.path]);

  useEffect(() => {
    if (focusLine !== null) {
      setTab('source');
      setSelectedLine(focusLine);
      requestAnimationFrame(() => {
        const el = codeContainerRef.current?.querySelector(`[data-line="${focusLine}"]`);
        el?.scrollIntoView({block: 'center', behavior: 'smooth'});
      });
      onClearFocusLine();
    }
  }, [focusLine, onClearFocusLine]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setTab('source');
        setShowFind(true);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const jumpToMatch = (nextIdx: number) => {
    if (matchingLines.length === 0) return;
    const wrapped = (nextIdx + matchingLines.length) % matchingLines.length;
    setActiveMatchIdx(wrapped);
    const lineNum = matchingLines[wrapped];
    setSelectedLine(lineNum);
    const el = codeContainerRef.current?.querySelector(`[data-line="${lineNum}"]`);
    el?.scrollIntoView({block: 'center', behavior: 'smooth'});
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(file.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const pathSegments = file.path.split('/');
  const matchSet = useMemo(() => new Set(matchingLines), [matchingLines]);

  return (
    <section className="flex flex-col flex-1 min-w-0 h-full bg-[#F8FAFC] dark:bg-[#0B1120]">
      {/* Breadcrumb & Actions Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-3 px-4 lg:px-5 py-2.5 bg-white dark:bg-[#0F172A] border-b border-slate-200 dark:border-slate-800">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 font-mono text-[13px] text-slate-900 dark:text-slate-100 truncate">
            <span className="text-slate-400">OpenStudioBEM</span>
            {pathSegments.map((seg, i) => (
              <span key={seg + i} className="flex items-center gap-1.5">
                <span className="text-slate-300 dark:text-slate-600">/</span>
                <span className={i === pathSegments.length - 1 ? 'font-semibold' : 'text-slate-500 dark:text-slate-400'}>
                  {seg}
                </span>
              </span>
            ))}
          </div>
          <div className="mt-0.5 flex items-center gap-2 text-[12px] text-slate-500 dark:text-slate-400 tabular-nums">
            <span>{file.runtime}</span>
            <span aria-hidden="true">·</span>
            <span>{lineCount} lines</span>
            <span aria-hidden="true">·</span>
            <span>{(byteSize / 1024).toFixed(1)} KB</span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-[#0B1120] rounded-md">
            {(
              [
                {id: 'source', label: 'Source'},
                {id: 'symbols', label: symbols.length > 0 ? `Symbols (${symbols.length})` : 'Symbols'},
                {id: 'architecture', label: 'Design Notes'},
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={() => downloadTextFile(file.name, file.content)}
            aria-label={`Download ${file.name}`}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Save</span>
          </button>
        </div>
      </div>

      {/* Source Toolbar */}
      {tab === 'source' && (
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 lg:px-5 py-1.5 bg-[#0F172A] border-b border-slate-800 text-slate-300">
          <div className="flex items-center gap-3 text-[11.5px]">
            <button
              type="button"
              onClick={() => setWrapLines((w) => !w)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
                wrapLines ? 'bg-slate-800 text-blue-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <WrapText className="w-3.5 h-3.5" />
              <span>Soft Wrap</span>
            </button>
            <button
              type="button"
              onClick={() => setShowFind((s) => !s)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded transition-colors ${
                showFind ? 'bg-slate-800 text-blue-300' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Find</span>
            </button>
          </div>

          <div className="flex items-center gap-1 text-[11.5px] font-mono tabular-nums text-slate-400">
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(11, s - 1))}
              aria-label="Decrease code font size"
              className="p-1 hover:text-slate-100 rounded hover:bg-slate-800"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="w-9 text-center">{fontSize}px</span>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(18, s + 1))}
              aria-label="Increase code font size"
              className="p-1 hover:text-slate-100 rounded hover:bg-slate-800"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}

      {/* Optional In-file Search Bar */}
      {tab === 'source' && showFind && (
        <div className="shrink-0 flex items-center gap-2 px-4 lg:px-5 py-2 bg-[#162033] border-b border-slate-800">
          <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={findQuery}
            onChange={(e) => {
              setFindQuery(e.target.value);
              setActiveMatchIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') jumpToMatch(e.shiftKey ? activeMatchIdx - 1 : activeMatchIdx + 1);
              if (e.key === 'Escape') setShowFind(false);
            }}
            placeholder="Find text in current file..."
            className="flex-1 min-w-0 bg-slate-900/90 border border-slate-700 rounded px-2.5 py-1 text-xs font-mono text-slate-100 placeholder:text-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <span className="text-[11px] font-mono tabular-nums text-slate-400 whitespace-nowrap">
            {matchingLines.length === 0 ? '0 matches' : `${activeMatchIdx + 1} / ${matchingLines.length}`}
          </span>
          <button
            type="button"
            onClick={() => jumpToMatch(activeMatchIdx - 1)}
            aria-label="Previous match"
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => jumpToMatch(activeMatchIdx + 1)}
            aria-label="Next match"
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowFind(false)}
            aria-label="Close search"
            className="p-1 text-slate-400 hover:text-white rounded hover:bg-slate-800"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Main Content Area */}
      {tab === 'source' && (
        <div
          ref={codeContainerRef}
          className="flex-1 overflow-auto bg-[#0F172A] text-slate-100 font-mono"
          style={{fontSize: `${fontSize}px`, lineHeight: 1.62}}
        >
          <div className="py-3 min-w-fit">
            {tokenized.map((tokens, idx) => {
              const lineNum = idx + 1;
              const isSelected = selectedLine === lineNum;
              const isMatch = findQuery.trim().length > 0 && matchSet.has(lineNum);
              return (
                <div
                  key={lineNum}
                  data-line={lineNum}
                  onClick={() => setSelectedLine(isSelected ? null : lineNum)}
                  className={`flex px-4 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-blue-500/20'
                      : isMatch
                        ? 'bg-amber-400/15'
                        : 'hover:bg-slate-800/50'
                  }`}
                >
                  <span className="select-none w-10 pr-4 text-right text-slate-500 tabular-nums shrink-0">
                    {lineNum}
                  </span>
                  <span className={`flex-1 ${wrapLines ? 'whitespace-pre-wrap break-words' : 'whitespace-pre'}`}>
                    {tokens.length === 0 ? ' ' : tokens.map((tok, tIdx) => (
                      <span key={tIdx} className={TOKEN_CLASS_MAP[tok.type]}>
                        {tok.text}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'symbols' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-3xl">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Module Symbols
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Classes, dataclasses, protocols, and functions parsed from <span className="font-mono text-slate-900 dark:text-slate-200">{file.name}</span>. Click any entry to jump directly to its definition line.
            </p>

            {symbols.length === 0 ? (
              <div className="mt-6 py-10 px-6 text-center bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg">
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  No Python symbol definitions exist in this {file.language.toUpperCase()} file.
                </p>
                <button
                  type="button"
                  onClick={() => setTab('source')}
                  className="mt-3 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                >
                  Return to source view
                </button>
              </div>
            ) : (
              <div className="mt-5 divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-[#0F172A] overflow-hidden">
                {symbols.map((sym) => (
                  <button
                    key={`${sym.name}-${sym.line}`}
                    type="button"
                    onClick={() => {
                      setTab('source');
                      setSelectedLine(sym.line);
                      requestAnimationFrame(() => {
                        const el = codeContainerRef.current?.querySelector(`[data-line="${sym.line}"]`);
                        el?.scrollIntoView({block: 'center', behavior: 'smooth'});
                      });
                    }}
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div className="flex items-baseline justify-between gap-4">
                      <div className="flex items-baseline gap-2 min-w-0">
                        <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {sym.parent ? `${sym.parent}.${sym.name}` : sym.name}
                        </span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0">
                          {sym.kind}
                        </span>
                      </div>
                      <span className="font-mono text-xs tabular-nums text-blue-700 dark:text-blue-400 shrink-0">
                        Line {sym.line}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                      {sym.signature}
                    </p>
                    {sym.docstring && (
                      <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                        {sym.docstring}
                      </p>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'architecture' && (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="max-w-2xl space-y-6">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Design & Boundary Notes
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {file.summary}
              </p>
            </div>

            <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Architectural Role
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {file.architectureNote}
              </p>
            </div>

            {file.sketchupAdaptation && (
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  OpenStudio SketchUp → FreeCAD Adaptation
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                  {file.sketchupAdaptation}
                </p>
              </div>
            )}

            <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Runtime Constraints
              </h3>
              <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
                Target execution context: <span className="font-medium text-slate-900 dark:text-slate-100">{file.runtime}</span>.
                {file.layer === 'core' || file.layer === 'adapters' || file.layer === 'tests'
                  ? ' Safe to import and test under standard CPython without FreeCAD binaries or Qt.'
                  : ' Executed inside the embedded FreeCAD Python interpreter.'}
              </p>
            </div>

            {file.language === 'svg' && (
              <div className="pt-5 border-t border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                  Rendered Icon Preview
                </h3>
                <div className="inline-flex items-center justify-center w-24 h-24 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <div
                    className="w-14 h-14"
                    dangerouslySetInnerHTML={{__html: file.content}}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
