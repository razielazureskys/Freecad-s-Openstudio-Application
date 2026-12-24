import {ArrowRight, Search} from 'lucide-react';
import {useMemo, useState} from 'react';
import {CONCEPT_MAPPINGS} from '../data/workbenchIndex';
import {SurfacePreviewData} from '../types/workbench';

interface ConceptMapViewProps {
  onOpenFile: (path: string) => void;
}

const SURFACES: SurfacePreviewData[] = [
  {
    id: 'roof',
    name: 'Level 1 Roof',
    surfaceType: 'RoofCeiling',
    boundary: 'Outdoors',
    azimuthDeg: 0,
    tiltDeg: 0,
    areaM2: 96.0,
    normal: [0, 0, 1],
    coinColorHex: '#3B82F6',
    sketchupBehavior: 'Loose horizontal Sketchup::Face tagged as RoofCeiling in OS attribute dict.',
    freecadBehavior: 'Top TopoShape face (+Z normal) scaled mm→m; OuterWire enforced CCW outward.',
  },
  {
    id: 'south_wall',
    name: 'South Exterior Wall',
    surfaceType: 'Wall',
    boundary: 'Outdoors',
    azimuthDeg: 180,
    tiltDeg: 90,
    areaM2: 38.4,
    normal: [0, -1, 0],
    coinColorHex: '#D97706',
    sketchupBehavior: 'Single mesh face carrying nested window face directly on the same plane.',
    freecadBehavior: 'Vertical B-Rep face with InnerWire hole or linked coplanar SubSurface polygon.',
  },
  {
    id: 'window',
    name: 'South Fixed Window',
    surfaceType: 'Window',
    boundary: 'Outdoors',
    azimuthDeg: 180,
    tiltDeg: 90,
    areaM2: 11.52,
    normal: [0, -1, 0],
    coinColorHex: '#38BDF8',
    sketchupBehavior: 'Drawn directly onto host wall face; SketchUp auto-splits the parent loop.',
    freecadBehavior: 'Validated to lie within host plane and strictly smaller than parent wall area.',
  },
  {
    id: 'east_wall',
    name: 'East Exterior Wall',
    surfaceType: 'Wall',
    boundary: 'Outdoors',
    azimuthDeg: 90,
    tiltDeg: 90,
    areaM2: 25.6,
    normal: [1, 0, 0],
    coinColorHex: '#B45309',
    sketchupBehavior: 'Adjacent face sharing edge vertices with South Wall inside Space group.',
    freecadBehavior: 'Discretized from B-Rep seam edge; redundant colinear points stripped automatically.',
  },
  {
    id: 'shading',
    name: 'South Solar Overhang',
    surfaceType: 'Shading',
    boundary: 'Outdoors',
    azimuthDeg: 180,
    tiltDeg: 0,
    areaM2: 14.4,
    normal: [0, 0, 1],
    coinColorHex: '#6366F1',
    sketchupBehavior: 'Grouped inside a separate ShadingSurfaceGroup.',
    freecadBehavior: 'Tagged via ShadingSurfaceProxy with transmittance and site/building flag.',
  },
];

type CategoryFilter = 'All' | 'Geometry' | 'Thermal Model' | 'Hierarchy' | 'Metadata';

const CATEGORIES: CategoryFilter[] = ['All', 'Geometry', 'Thermal Model', 'Hierarchy', 'Metadata'];

const LAYER_BOXES = [
  {
    title: 'gui/',
    subtitle: 'GuiCommands, PySide6/2 dialogs, icons',
    target: 'gui/commands.py',
    rule: 'Depends on bridge, adapters & core',
  },
  {
    title: 'freecad_bridge/',
    subtitle: 'App::FeaturePython, Coin3D, B-Rep mapper',
    target: 'freecad_bridge/brep_mapper.py',
    rule: 'Isolates FreeCAD / Part / Coin3D',
  },
  {
    title: 'core/',
    subtitle: 'Models, geometry math, validation, ports',
    target: 'core/models.py',
    rule: 'Pure Python — zero external deps',
  },
  {
    title: 'adapters/',
    subtitle: 'JSON, gbXML 7.03, OpenStudio CLI',
    target: 'adapters/json_adapter.py',
    rule: 'Implements ModelExporter protocol',
  },
];

export function ConceptMapView({onOpenFile}: ConceptMapViewProps) {
  const [selectedSurfaceId, setSelectedSurfaceId] = useState('south_wall');
  const [category, setCategory] = useState<CategoryFilter>('All');
  const [search, setSearch] = useState('');

  const selectedSurface = SURFACES.find((s) => s.id === selectedSurfaceId) ?? SURFACES[0];

  const filteredMappings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return CONCEPT_MAPPINGS.filter((m) => {
      if (category !== 'All' && m.category !== category) return false;
      if (!q) return true;
      return (
        m.sketchupConcept.toLowerCase().includes(q) ||
        m.freecadEquivalent.toLowerCase().includes(q) ||
        m.adaptationRequired.toLowerCase().includes(q) ||
        m.adapterResponsibility.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  return (
    <main className="flex-1 overflow-y-auto bg-[#F6F8FA] dark:bg-[#0B1120]">
      <div className="max-w-6xl mx-auto px-4 lg:px-8 py-8 space-y-10">
        {/* Intro */}
        <div className="max-w-3xl">
          <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 text-balance">
            OpenStudio SketchUp to FreeCAD Concept Map
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            SketchUp models thermal envelopes as loose face meshes in inches inside Ruby attribute groups. FreeCAD uses parametric OpenCASCADE B-Rep solids in millimeters with separate Coin3D view providers. Explore how each concept translates across layers below.
          </p>
        </div>

        {/* Interactive Isometric Thermal Space Schematic */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Interactive B-Rep Thermal Space
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any envelope surface to inspect its extracted domain attributes.
                </p>
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                Z-up · SI (m)
              </span>
            </div>

            <div className="flex-1 flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1120] border border-slate-100 dark:border-slate-800 rounded-md p-4">
              <svg
                viewBox="0 0 460 280"
                className="w-full max-w-[440px] h-auto"
                role="img"
                aria-label="Isometric thermal space with selectable roof, walls, window, and shading overhang"
              >
                {/* Ground plane hint */}
                <polygon
                  points="60,210 230,262 400,200 230,152"
                  fill="currentColor"
                  className="text-slate-200/70 dark:text-slate-800/70"
                />
                {/* Axis arrows */}
                <g className="text-slate-400 dark:text-slate-500" fontSize="10" fontFamily="JetBrains Mono, monospace">
                  <line x1="48" y1="224" x2="90" y2="238" stroke="currentColor" strokeWidth="1.2" />
                  <text x="94" y="242" fill="currentColor">X</text>
                  <line x1="48" y1="224" x2="80" y2="205" stroke="currentColor" strokeWidth="1.2" />
                  <text x="84" y="205" fill="currentColor">Y (N)</text>
                  <line x1="48" y1="224" x2="48" y2="180" stroke="currentColor" strokeWidth="1.2" />
                  <text x="42" y="173" fill="currentColor">Z</text>
                </g>

                {/* Roof */}
                <polygon
                  points="115,98 250,48 365,92 230,142"
                  fill={selectedSurfaceId === 'roof' ? '#2563EB' : '#93C5FD'}
                  fillOpacity={selectedSurfaceId === 'roof' ? 0.92 : 0.72}
                  stroke="#0F172A"
                  strokeWidth={selectedSurfaceId === 'roof' ? 2.5 : 1.5}
                  className="cursor-pointer transition-opacity hover:opacity-95"
                  onClick={() => setSelectedSurfaceId('roof')}
                />

                {/* South Wall */}
                <polygon
                  points="115,98 230,142 230,224 115,180"
                  fill={selectedSurfaceId === 'south_wall' ? '#D97706' : '#FCD34D'}
                  fillOpacity={selectedSurfaceId === 'south_wall' ? 0.9 : 0.72}
                  stroke="#0F172A"
                  strokeWidth={selectedSurfaceId === 'south_wall' ? 2.5 : 1.5}
                  className="cursor-pointer transition-opacity hover:opacity-95"
                  onClick={() => setSelectedSurfaceId('south_wall')}
                />

                {/* East Wall */}
                <polygon
                  points="230,142 365,92 365,174 230,224"
                  fill={selectedSurfaceId === 'east_wall' ? '#B45309' : '#F59E0B'}
                  fillOpacity={selectedSurfaceId === 'east_wall' ? 0.9 : 0.58}
                  stroke="#0F172A"
                  strokeWidth={selectedSurfaceId === 'east_wall' ? 2.5 : 1.5}
                  className="cursor-pointer transition-opacity hover:opacity-95"
                  onClick={() => setSelectedSurfaceId('east_wall')}
                />

                {/* South Window SubSurface */}
                <polygon
                  points="140,128 206,153 206,193 140,168"
                  fill={selectedSurfaceId === 'window' ? '#0284C7' : '#BAE6FD'}
                  fillOpacity={0.95}
                  stroke="#0F172A"
                  strokeWidth={selectedSurfaceId === 'window' ? 2.5 : 1.5}
                  className="cursor-pointer"
                  onClick={() => setSelectedSurfaceId('window')}
                />

                {/* Solar Overhang Shading */}
                <polygon
                  points="86,113 201,157 230,142 115,98"
                  fill={selectedSurfaceId === 'shading' ? '#4F46E5' : '#818CF8'}
                  fillOpacity={selectedSurfaceId === 'shading' ? 0.92 : 0.72}
                  stroke="#0F172A"
                  strokeWidth={selectedSurfaceId === 'shading' ? 2.5 : 1.5}
                  className="cursor-pointer"
                  onClick={() => setSelectedSurfaceId('shading')}
                />

                {/* Normal vector for active surface */}
                {selectedSurfaceId === 'roof' && (
                  <g>
                    <line x1="240" y1="95" x2="240" y2="32" stroke="#1D4ED8" strokeWidth="2.2" />
                    <polygon points="240,24 235,34 245,34" fill="#1D4ED8" />
                  </g>
                )}
                {(selectedSurfaceId === 'south_wall' || selectedSurfaceId === 'window') && (
                  <g>
                    <line x1="173" y1="160" x2="128" y2="188" stroke="#1D4ED8" strokeWidth="2.2" />
                    <polygon points="122,192 127,183 133,191" fill="#1D4ED8" />
                  </g>
                )}
                {selectedSurfaceId === 'east_wall' && (
                  <g>
                    <line x1="298" y1="158" x2="348" y2="178" stroke="#1D4ED8" strokeWidth="2.2" />
                    <polygon points="356,181 345,182 349,173" fill="#1D4ED8" />
                  </g>
                )}
                {selectedSurfaceId === 'shading' && (
                  <g>
                    <line x1="158" y1="128" x2="158" y2="74" stroke="#1D4ED8" strokeWidth="2.2" />
                    <polygon points="158,66 153,76 163,76" fill="#1D4ED8" />
                  </g>
                )}
              </svg>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {selectedSurface.surfaceType} · {selectedSurface.boundary}
                  </p>
                  <h3 className="mt-0.5 font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                    {selectedSurface.name}
                  </h3>
                </div>
                <span
                  aria-label="Coin3D shading swatch"
                  className="w-6 h-6 rounded border border-slate-300 dark:border-slate-600 shrink-0"
                  style={{backgroundColor: selectedSurface.coinColorHex}}
                />
              </div>

              <dl className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Area</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    {selectedSurface.areaM2.toFixed(2)} m²
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500 dark:text-slate-400">Tilt / Azimuth</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    {selectedSurface.tiltDeg}° / {selectedSurface.azimuthDeg}°
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-500 dark:text-slate-400">Outward Unit Normal</dt>
                  <dd className="mt-0.5 font-mono text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    ({selectedSurface.normal.join(', ')})
                  </dd>
                </div>
              </dl>

              <div className="space-y-3 pt-3 border-t border-slate-100 dark:border-slate-800 text-xs leading-relaxed">
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">SketchUp Plugin Behavior</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">{selectedSurface.sketchupBehavior}</p>
                </div>
                <div>
                  <p className="font-semibold text-slate-900 dark:text-slate-100">FreeCAD B-Rep Adaptation</p>
                  <p className="mt-0.5 text-slate-600 dark:text-slate-400">{selectedSurface.freecadBehavior}</p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onOpenFile('freecad_bridge/brep_mapper.py')}
              className="mt-5 inline-flex items-center justify-between w-full px-3.5 py-2 text-xs font-medium text-blue-700 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/50 rounded-md hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
            >
              <span>Inspect brep_mapper.py</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>

        {/* Architecture Layer Boundaries */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Strict Layer Separation
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {LAYER_BOXES.map((box) => (
              <button
                key={box.title}
                type="button"
                onClick={() => onOpenFile(box.target)}
                className="text-left p-4 bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg hover:border-blue-500 dark:hover:border-blue-500 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {box.title}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-blue-600 transition-colors" />
                </div>
                <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">{box.subtitle}</p>
                <p className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  {box.rule}
                </p>
              </button>
            ))}
          </div>
        </section>

        {/* Mapping Matrix Table */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Entity Translation Matrix
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                How every OpenStudio SketchUp entity maps into FreeCAD objects and isolated export adapters.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search concepts..."
                  className="h-8 pl-8 pr-3 text-xs bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div className="flex items-center gap-0.5 p-0.5 bg-slate-200/70 dark:bg-slate-800/80 rounded-md">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`px-2.5 py-1 text-[11.5px] font-medium rounded whitespace-nowrap transition-colors ${
                      category === cat
                        ? 'bg-white dark:bg-[#0F172A] text-slate-900 dark:text-slate-50 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-lg overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  <th className="py-3 px-4 whitespace-nowrap">SketchUp Concept</th>
                  <th className="py-3 px-4 whitespace-nowrap">FreeCAD Equivalent</th>
                  <th className="py-3 px-4 whitespace-nowrap">Adaptation Required</th>
                  <th className="py-3 px-4 whitespace-nowrap">Adapter Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMappings.map((item) => (
                  <tr
                    key={item.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {item.sketchupConcept}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{item.category}</div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-slate-700 dark:text-slate-300">
                      <div>{item.freecadEquivalent}</div>
                      <button
                        type="button"
                        onClick={() => onOpenFile(item.relatedFile)}
                        className="mt-1 font-mono text-[11px] text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        {item.relatedFile}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 align-top text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.adaptationRequired}
                    </td>
                    <td className="py-3.5 px-4 align-top text-slate-600 dark:text-slate-400 leading-relaxed">
                      {item.adapterResponsibility}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  );
}
