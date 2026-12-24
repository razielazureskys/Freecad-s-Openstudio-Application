import {ArrowRight, Check, Copy} from 'lucide-react';
import {useEffect, useState} from 'react';
import {ASSUMPTIONS_AND_LIMITATIONS, INSTALL_CHECKLIST_ITEMS} from '../data/workbenchIndex';

interface ValidationViewProps {
  onOpenFile: (path: string) => void;
}

type OsId = 'linux' | 'macos' | 'windows';

const OS_PATHS: Record<OsId, {label: string; modDir: string; copyCmd: string}> = {
  linux: {
    label: 'Linux',
    modDir: '~/.local/share/FreeCAD/Mod/OpenStudioBEM',
    copyCmd: 'unzip OpenStudioBEM-workbench.zip -d ~/.local/share/FreeCAD/Mod/',
  },
  macos: {
    label: 'macOS',
    modDir: '~/Library/Application Support/FreeCAD/Mod/OpenStudioBEM',
    copyCmd: 'unzip OpenStudioBEM-workbench.zip -d "$HOME/Library/Application Support/FreeCAD/Mod/"',
  },
  windows: {
    label: 'Windows',
    modDir: '%APPDATA%\\FreeCAD\\Mod\\OpenStudioBEM',
    copyCmd: 'Expand-Archive OpenStudioBEM-workbench.zip -DestinationPath "$env:APPDATA\\FreeCAD\\Mod\\"',
  },
};

const TEST_SUITES = [
  {
    file: 'tests/test_geometry_utils.py',
    scope: 'Pure Python 3D planar geometry invariants',
    cases: [
      'test_horizontal_roof_area_and_normal',
      'test_south_facing_wall_azimuth',
      'test_non_planar_detection',
      'test_colinear_seam_vertex_removal',
    ],
  },
  {
    file: 'tests/test_validation.py',
    scope: 'Pre-export thermal model diagnostics and severities',
    cases: ['test_unzoned_space_emits_warning', 'test_subsurface_overflow_blocks_export'],
  },
  {
    file: 'tests/test_adapters.py',
    scope: 'Serialization contracts across JSON, gbXML 7.03, and OS CLI',
    cases: [
      'test_json_roundtrip_structure',
      'test_gbxml_emits_valid_xml',
      'test_openstudio_cli_writes_sidecar_bundle',
    ],
  },
];

const CHECKLIST_STORAGE_KEY = 'openstudiobem_install_checklist_v1';

export function ValidationView({onOpenFile}: ValidationViewProps) {
  const [os, setOs] = useState<OsId>('linux');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(checkedIds));
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedIds]);

  const toggleItem = (id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const copyCommand = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  const testRunnerCmd = 'python3 -m unittest discover -s tests -v';
  const completedCount = checkedIds.length;
  const totalCount = INSTALL_CHECKLIST_ITEMS.length;

  return (
    <main className="flex-1 overflow-y-auto bg-[#F6F8FA] dark:bg-[#0B1120]">
      <div className="max-w-5xl mx-auto px-4 lg:px-8 py-8 space-y-10">
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Validation, Installation & Assumptions
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            The core geometry, validation, and export layers run under standard CPython with zero FreeCAD or Qt dependencies. Run the unit tests locally before placing the workbench inside FreeCAD's <span className="font-mono text-slate-900 dark:text-slate-200">Mod/</span> directory.
          </p>
        </div>

        {/* Unit Test Suite Specification */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Decoupled Unit Test Suite
            </h2>
            <div className="flex items-center gap-2 bg-[#0F172A] text-slate-100 px-3 py-1.5 rounded-md font-mono text-xs">
              <span>{testRunnerCmd}</span>
              <button
                type="button"
                onClick={() => copyCommand('unittest', testRunnerCmd)}
                aria-label="Copy unittest command"
                className="p-1 text-slate-400 hover:text-white transition-colors"
              >
                {copiedKey === 'unittest' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {TEST_SUITES.map((suite) => (
              <div
                key={suite.file}
                className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenFile(suite.file)}
                    className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline text-left"
                  >
                    {suite.file}
                  </button>
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{suite.scope}</p>
                  <ul className="mt-4 space-y-1.5 border-t border-slate-100 dark:border-slate-800 pt-3">
                    {suite.cases.map((tc) => (
                      <li key={tc} className="font-mono text-[11px] text-slate-700 dark:text-slate-300 truncate">
                        {tc}
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenFile(suite.file)}
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-blue-700 dark:hover:text-blue-400"
                >
                  <span>Inspect test module</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Manual Mod/ Installation Checklist */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Manual FreeCAD Installation Checklist
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                {completedCount} of {totalCount} steps checked · Saved locally in your browser
              </p>
            </div>

            <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-md">
              {(['linux', 'macos', 'windows'] as OsId[]).map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setOs(id)}
                  className={`px-3 py-1 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                    os === id
                      ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-50 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {OS_PATHS[id].label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
            <div className="px-5 py-3 bg-[#0F172A] text-slate-100 flex items-center justify-between gap-3 border-b border-slate-800">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400">Target path ({OS_PATHS[os].label})</p>
                <p className="font-mono text-xs truncate">{OS_PATHS[os].copyCmd}</p>
              </div>
              <button
                type="button"
                onClick={() => copyCommand('install', OS_PATHS[os].copyCmd)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded shrink-0"
              >
                {copiedKey === 'install' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedKey === 'install' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {INSTALL_CHECKLIST_ITEMS.map((item) => {
                const checked = checkedIds.includes(item.id);
                return (
                  <li key={item.id}>
                    <label className="flex items-start gap-3 px-5 py-3.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleItem(item.id)}
                        className="mt-0.5 rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                      />
                      <div>
                        <p
                          className={`text-sm font-medium ${
                            checked
                              ? 'line-through text-slate-400 dark:text-slate-500'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
                          {item.detail}
                        </p>
                      </div>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* Limitations & Assumptions */}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Assumptions & Known Limitations
          </h2>
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg divide-y divide-slate-100 dark:divide-slate-800">
            {ASSUMPTIONS_AND_LIMITATIONS.map((item) => (
              <div key={item.title} className="px-5 py-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
