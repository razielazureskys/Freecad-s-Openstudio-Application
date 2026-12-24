import {
  ChevronDown,
  ChevronRight,
  FileCode2,
  FileImage,
  FileText,
  Folder,
  FolderOpen,
  Search,
  X,
} from 'lucide-react';
import {useMemo, useState} from 'react';
import {ALL_WORKBENCH_FILES, buildDirectoryTree, EXPORT_SCHEMAS} from '../data/workbenchIndex';
import {ExportSchemaId, TreeNode, WorkbenchFile, WorkbenchLayer} from '../types/workbench';

interface DirectoryTreeProps {
  selectedPath: string;
  activeSchema: ExportSchemaId;
  onSelectFile: (path: string) => void;
  onSelectSchema: (schema: ExportSchemaId) => void;
  onOpenExportView: () => void;
}

type LayerFilter = 'all' | 'core' | 'freecad_bridge' | 'gui' | 'adapters';

const LAYER_FILTERS: {id: LayerFilter; label: string}[] = [
  {id: 'all', label: 'All'},
  {id: 'core', label: 'Core'},
  {id: 'freecad_bridge', label: 'Bridge'},
  {id: 'gui', label: 'GUI'},
  {id: 'adapters', label: 'Adapters'},
];

function FileTypeIcon({file}: {file: WorkbenchFile}) {
  if (file.language === 'svg') {
    return <FileImage className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />;
  }
  if (file.language === 'markdown') {
    return <FileText className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />;
  }
  return <FileCode2 className="w-3.5 h-3.5 shrink-0 text-slate-400 dark:text-slate-500" />;
}

export function DirectoryTree({
  selectedPath,
  activeSchema,
  onSelectFile,
  onSelectSchema,
  onOpenExportView,
}: DirectoryTreeProps) {
  const [query, setQuery] = useState('');
  const [layerFilter, setLayerFilter] = useState<LayerFilter>('all');
  const [collapsedDirs, setCollapsedDirs] = useState<Set<string>>(() => new Set(['resources/icons']));

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_WORKBENCH_FILES.filter((file) => {
      if (layerFilter !== 'all') {
        const matchesLayer: WorkbenchLayer[] =
          layerFilter === 'gui'
            ? ['gui', 'resources']
            : [layerFilter];
        if (!matchesLayer.includes(file.layer)) return false;
      }
      if (!q) return true;
      return (
        file.path.toLowerCase().includes(q) ||
        file.summary.toLowerCase().includes(q) ||
        file.content.toLowerCase().includes(q)
      );
    });
  }, [query, layerFilter]);

  const tree = useMemo(() => buildDirectoryTree(filteredFiles), [filteredFiles]);

  const toggleDir = (dirPath: string) => {
    setCollapsedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirPath)) next.delete(dirPath);
      else next.add(dirPath);
      return next;
    });
  };

  const renderNode = (node: TreeNode, depth: number) => {
    if (node.isDirectory) {
      const isRoot = node.path === '';
      const isCollapsed = !isRoot && !query.trim() && collapsedDirs.has(node.path);

      return (
        <div key={node.path || 'root'}>
          <button
            type="button"
            onClick={() => !isRoot && toggleDir(node.path)}
            style={{paddingLeft: `${10 + depth * 12}px`}}
            className={`w-full flex items-center gap-1.5 pr-3 h-7 text-left text-[13px] transition-colors ${
              isRoot
                ? 'font-semibold text-slate-900 dark:text-slate-100 cursor-default'
                : 'font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
            }`}
          >
            {!isRoot ? (
              isCollapsed ? (
                <ChevronRight className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 shrink-0 text-slate-400" />
              )
            ) : null}
            {isCollapsed ? (
              <Folder className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 shrink-0 text-slate-500 dark:text-slate-400" />
            )}
            <span className="truncate font-mono text-[12.5px]">{node.name}/</span>
          </button>
          {!isCollapsed && node.children.map((child) => renderNode(child, depth + 1))}
        </div>
      );
    }

    const file = node.file!;
    const isSelected = file.path === selectedPath;
    const isActiveAdapter = file.adapterSchema === activeSchema;
    const lineCount = file.content.replace(/\n$/, '').split('\n').length;

    return (
      <button
        key={file.path}
        type="button"
        onClick={() => onSelectFile(file.path)}
        style={{paddingLeft: `${14 + depth * 12}px`}}
        className={`w-full flex items-center justify-between gap-2 pr-3 h-7 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
          isSelected
            ? 'bg-blue-50 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200'
            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <FileTypeIcon file={file} />
          <span
            className={`truncate font-mono text-[12px] ${
              isSelected ? 'font-semibold' : isActiveAdapter ? 'font-medium text-blue-700 dark:text-blue-300' : ''
            }`}
          >
            {node.name}
          </span>
        </span>
        <span className="font-mono text-[11px] tabular-nums text-slate-400 dark:text-slate-500 shrink-0">
          {isActiveAdapter ? 'active' : lineCount}
        </span>
      </button>
    );
  };

  return (
    <aside className="flex flex-col h-full w-full bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800">
      {/* Search + Layer Filter */}
      <div className="p-3 space-y-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter modules or symbols..."
            aria-label="Filter workbench files"
            className="w-full h-8 pl-8 pr-7 text-xs bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 dark:bg-[#0B1120] rounded-md">
          {LAYER_FILTERS.map((f) => {
            const active = layerFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setLayerFilter(f.id)}
                className={`flex-1 px-1.5 py-1 text-[11px] font-medium rounded whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-50 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Tree Visualization */}
      <div className="flex-1 overflow-y-auto py-2">
        {filteredFiles.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <p className="text-xs text-slate-500 dark:text-slate-400">No files match "{query}".</p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setLayerFilter('all');
              }}
              className="mt-2 text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          renderNode(tree, 0)
        )}
      </div>

      {/* Compact Export Schema Selector */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B1120]/70 shrink-0">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[12px] font-medium text-slate-700 dark:text-slate-300">
            Export Schema
          </span>
          <button
            type="button"
            onClick={onOpenExportView}
            className="text-[11px] font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            Preview output
          </button>
        </div>
        <div className="flex items-center gap-1 p-0.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-md">
          {EXPORT_SCHEMAS.map((schema) => {
            const selected = schema.id === activeSchema;
            return (
              <button
                key={schema.id}
                type="button"
                onClick={() => {
                  onSelectSchema(schema.id);
                  onSelectFile(schema.adapterPath);
                }}
                className={`flex-1 py-1.5 text-[11px] font-medium rounded whitespace-nowrap transition-colors ${
                  selected
                    ? 'bg-white dark:bg-[#0F172A] text-blue-700 dark:text-blue-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {schema.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
