import {ArrowRight, Check, Copy, Download} from 'lucide-react';
import {useMemo, useState} from 'react';
import {EXPORT_SCHEMA_MAP, EXPORT_SCHEMAS} from '../data/workbenchIndex';
import {ExportSchemaId, FileLanguage, SampleBuildingParams} from '../types/workbench';
import {computeEnvelopeMetrics, generateExportPayload} from '../utils/exportGenerator';
import {TOKEN_CLASS_MAP, tokenizeLines} from '../utils/syntaxHighlight';
import {downloadTextFile} from '../utils/zipExporter';

interface ExportPreviewViewProps {
  activeSchema: ExportSchemaId;
  onSelectSchema: (schema: ExportSchemaId) => void;
  onOpenFile: (path: string) => void;
}

const DEFAULT_PARAMS: SampleBuildingParams = {
  buildingName: 'North Annex Office',
  storyName: 'Level 1',
  spaceName: 'Open Studio 101',
  thermalZoneName: 'Perimeter South Zone',
  lengthM: 12.0,
  widthM: 8.0,
  heightM: 3.2,
  wwrPercent: 30,
  northAxisDeg: 15,
  constructionPreset: 'ashrae_90_1',
  includeOverhang: true,
  overhangDepthM: 1.2,
};

export function ExportPreviewView({
  activeSchema,
  onSelectSchema,
  onOpenFile,
}: ExportPreviewViewProps) {
  const [params, setParams] = useState<SampleBuildingParams>(DEFAULT_PARAMS);
  const [copied, setCopied] = useState(false);

  const schemaMeta = EXPORT_SCHEMA_MAP[activeSchema];
  const metrics = useMemo(() => computeEnvelopeMetrics(params), [params]);
  const payload = useMemo(
    () => generateExportPayload(activeSchema, params),
    [activeSchema, params],
  );
  const language: FileLanguage =
    activeSchema === 'json' ? 'json' : activeSchema === 'gbxml' ? 'xml' : 'python';
  const tokenized = useMemo(() => tokenizeLines(payload, language), [payload, language]);

  const updateParam = <K extends keyof SampleBuildingParams>(
    key: K,
    value: SampleBuildingParams[K],
  ) => {
    setParams((prev) => ({...prev, [key]: value}));
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const outputFilename = `${params.buildingName.toLowerCase().replace(/[^a-z0-9]+/g, '_')}${schemaMeta.outputExtension}`;

  return (
    <main className="flex-1 overflow-y-auto bg-[#F6F8FA] dark:bg-[#0B1120]">
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-8 space-y-8">
        {/* Heading */}
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            Export Schema Selector & Live Preview
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            All three adapters consume the exact same pure-Python <span className="font-mono text-slate-900 dark:text-slate-200">BuildingModel</span> contract via <span className="font-mono text-slate-900 dark:text-slate-200">core/ports.py</span>. Select a target format and edit sample geometry to inspect the generated output in real time.
          </p>
        </div>

        {/* Schema Selection Cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {EXPORT_SCHEMAS.map((schema) => {
            const isSelected = schema.id === activeSchema;
            return (
              <button
                key={schema.id}
                type="button"
                onClick={() => onSelectSchema(schema.id)}
                className={`text-left p-5 rounded-lg border transition-colors ${
                  isSelected
                    ? 'bg-white dark:bg-[#0F172A] border-blue-700 dark:border-blue-500 ring-1 ring-blue-700/30'
                    : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {schema.label}
                  </h2>
                  <span
                    className={`font-mono text-xs ${
                      isSelected
                        ? 'text-blue-700 dark:text-blue-400 font-semibold'
                        : 'text-slate-400'
                    }`}
                  >
                    {isSelected ? 'Selected' : schema.outputExtension}
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {schema.summary}
                </p>
                <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11.5px] text-slate-500 dark:text-slate-400">
                  <span className="truncate">{schema.externalDependency}</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300 shrink-0 ml-2">
                    v{schema.version}
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        {/* Computed Envelope Summary Strip */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Floor Area</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.floorAreaM2.toFixed(1)} m²
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Conditioned Volume</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.volumeM3.toFixed(1)} m³
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Glazing / Wall Area</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.glazingAreaM2.toFixed(1)} / {metrics.grossWallAreaM2.toFixed(1)} m²
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Surfaces / Openings</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
              {metrics.envelopeSurfaceCount} / {metrics.windowCount}
            </p>
          </div>
        </section>

        {/* Editor + Live Payload Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Parameters Panel */}
          <div className="lg:col-span-4 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                Sample Space Parameters
              </h2>
              <button
                type="button"
                onClick={() => setParams(DEFAULT_PARAMS)}
                className="text-xs text-blue-700 dark:text-blue-400 hover:underline"
              >
                Reset
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <label className="block">
                <span className="text-slate-600 dark:text-slate-400">Building Name</span>
                <input
                  type="text"
                  value={params.buildingName}
                  onChange={(e) => updateParam('buildingName', e.target.value)}
                  className="mt-1 w-full h-8 px-2.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="text-slate-600 dark:text-slate-400">Story</span>
                  <input
                    type="text"
                    value={params.storyName}
                    onChange={(e) => updateParam('storyName', e.target.value)}
                    className="mt-1 w-full h-8 px-2.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 dark:text-slate-400">Space</span>
                  <input
                    type="text"
                    value={params.spaceName}
                    onChange={(e) => updateParam('spaceName', e.target.value)}
                    className="mt-1 w-full h-8 px-2.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-slate-600 dark:text-slate-400">Thermal Zone</span>
                <input
                  type="text"
                  value={params.thermalZoneName}
                  onChange={(e) => updateParam('thermalZoneName', e.target.value)}
                  className="mt-1 w-full h-8 px-2.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="block">
                  <span className="text-slate-600 dark:text-slate-400">Length (m)</span>
                  <input
                    type="number"
                    min={2}
                    max={60}
                    step={0.5}
                    value={params.lengthM}
                    onChange={(e) => updateParam('lengthM', Math.max(2, Number(e.target.value) || 2))}
                    className="mt-1 w-full h-8 px-2 font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 dark:text-slate-400">Width (m)</span>
                  <input
                    type="number"
                    min={2}
                    max={60}
                    step={0.5}
                    value={params.widthM}
                    onChange={(e) => updateParam('widthM', Math.max(2, Number(e.target.value) || 2))}
                    className="mt-1 w-full h-8 px-2 font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-600 dark:text-slate-400">Height (m)</span>
                  <input
                    type="number"
                    min={2.4}
                    max={12}
                    step={0.1}
                    value={params.heightM}
                    onChange={(e) => updateParam('heightM', Math.max(2.4, Number(e.target.value) || 3))}
                    className="mt-1 w-full h-8 px-2 font-mono tabular-nums bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                </label>
              </div>

              <label className="block">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>Window-to-Wall Ratio</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {params.wwrPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={70}
                  step={5}
                  value={params.wwrPercent}
                  onChange={(e) => updateParam('wwrPercent', Number(e.target.value))}
                  className="mt-1.5 w-full accent-blue-700"
                />
              </label>

              <label className="block">
                <div className="flex justify-between text-slate-600 dark:text-slate-400">
                  <span>North Axis</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {params.northAxisDeg}°
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={355}
                  step={5}
                  value={params.northAxisDeg}
                  onChange={(e) => updateParam('northAxisDeg', Number(e.target.value))}
                  className="mt-1.5 w-full accent-blue-700"
                />
              </label>

              <label className="block">
                <span className="text-slate-600 dark:text-slate-400">Construction Preset</span>
                <select
                  value={params.constructionPreset}
                  onChange={(e) =>
                    updateParam(
                      'constructionPreset',
                      e.target.value as SampleBuildingParams['constructionPreset'],
                    )
                  }
                  className="mt-1 w-full h-8 px-2.5 bg-slate-50 dark:bg-[#0B1120] border border-slate-200 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  <option value="ashrae_90_1">ASHRAE 90.1 Baseline (U 0.48)</option>
                  <option value="passive_envelope">Passive Envelope (U 0.15)</option>
                  <option value="light_commercial">Light Commercial (U 0.65)</option>
                </select>
              </label>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={params.includeOverhang}
                    onChange={(e) => updateParam('includeOverhang', e.target.checked)}
                    className="rounded border-slate-300 text-blue-700 focus:ring-blue-600"
                  />
                  <span className="text-slate-700 dark:text-slate-300">Include south solar overhang</span>
                </label>

                {params.includeOverhang && (
                  <label className="block">
                    <div className="flex justify-between text-slate-600 dark:text-slate-400">
                      <span>Overhang Projection</span>
                      <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                        {params.overhangDepthM.toFixed(1)} m
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={3.0}
                      step={0.2}
                      value={params.overhangDepthM}
                      onChange={(e) => updateParam('overhangDepthM', Number(e.target.value))}
                      className="mt-1.5 w-full accent-blue-700"
                    />
                  </label>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenFile(schemaMeta.adapterPath)}
              className="w-full inline-flex items-center justify-between px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
            >
              <span>Open {schemaMeta.adapterPath.split('/')[1]}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Live Output Code Pane */}
          <div className="lg:col-span-8 flex flex-col rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0F172A] min-h-[500px] max-h-[680px]">
            <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-[#0B1120] border-b border-slate-800">
              <div className="flex items-center gap-2 text-xs font-mono text-slate-300">
                <span className="font-semibold text-white">{outputFilename}</span>
                <span className="text-slate-600">·</span>
                <span className="tabular-nums text-slate-400">{tokenized.length} lines</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 rounded transition-colors"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile(outputFilename, payload, schemaMeta.mimeType)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded transition-colors"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto font-mono text-[12.5px] leading-[1.6] py-3">
              {tokenized.map((tokens, idx) => (
                <div key={idx} className="flex px-4 hover:bg-slate-800/40">
                  <span className="select-none w-9 pr-3 text-right text-slate-500 tabular-nums shrink-0">
                    {idx + 1}
                  </span>
                  <span className="whitespace-pre">
                    {tokens.length === 0 ? ' ' : tokens.map((t, ti) => (
                      <span key={ti} className={TOKEN_CLASS_MAP[t.type]}>
                        {t.text}
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Trade-Off Comparison Matrix */}
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Adapter Comparison Matrix
          </h2>
          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[700px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  <th className="py-3 px-4">Criterion</th>
                  {EXPORT_SCHEMAS.map((s) => (
                    <th key={s.id} className="py-3 px-4 text-slate-900 dark:text-slate-100 font-semibold">
                      {s.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-400">
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">External Dependency</td>
                  {EXPORT_SCHEMAS.map((s) => <td key={s.id} className="py-3 px-4">{s.externalDependency}</td>)}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">Geometry Fidelity</td>
                  {EXPORT_SCHEMAS.map((s) => <td key={s.id} className="py-3 px-4">{s.geometryFidelity}</td>)}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">Round-Trip Support</td>
                  {EXPORT_SCHEMAS.map((s) => <td key={s.id} className="py-3 px-4">{s.roundTrip}</td>)}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">CI Testability</td>
                  {EXPORT_SCHEMAS.map((s) => <td key={s.id} className="py-3 px-4">{s.ciTestability}</td>)}
                </tr>
                <tr>
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">Key Trade-Off</td>
                  {EXPORT_SCHEMAS.map((s) => <td key={s.id} className="py-3 px-4">{s.tradeoffs}</td>)}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
