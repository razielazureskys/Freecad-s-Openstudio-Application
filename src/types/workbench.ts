export type WorkbenchLayer =
  | 'bootstrap'
  | 'core'
  | 'adapters'
  | 'freecad_bridge'
  | 'gui'
  | 'resources'
  | 'tests'
  | 'docs';

export type FileLanguage = 'python' | 'json' | 'xml' | 'svg' | 'markdown';

export type ExportSchemaId = 'json' | 'gbxml' | 'openstudio_cli';

export type AppView = 'explorer' | 'concepts' | 'export' | 'validation';

export type RuntimeEnvironment =
  | 'Pure Python 3.10+'
  | 'FreeCAD Console'
  | 'FreeCAD GUI'
  | 'Asset'
  | 'Documentation';

export interface WorkbenchFile {
  /** Path relative to workbench root, e.g. "core/models.py" */
  path: string;
  name: string;
  layer: WorkbenchLayer;
  language: FileLanguage;
  runtime: RuntimeEnvironment;
  summary: string;
  architectureNote: string;
  sketchupAdaptation?: string;
  imports: string[];
  adapterSchema?: ExportSchemaId;
  content: string;
}

export interface TreeNode {
  name: string;
  path: string;
  isDirectory: boolean;
  layer?: WorkbenchLayer;
  file?: WorkbenchFile;
  children: TreeNode[];
}

export interface ParsedSymbol {
  name: string;
  kind: 'class' | 'dataclass' | 'protocol' | 'enum' | 'function' | 'method';
  line: number;
  signature: string;
  docstring: string;
  parent?: string;
}

export interface ExportSchemaMeta {
  id: ExportSchemaId;
  label: string;
  shortLabel: string;
  version: string;
  adapterPath: string;
  outputExtension: string;
  mimeType: string;
  summary: string;
  externalDependency: string;
  geometryFidelity: string;
  roundTrip: string;
  ciTestability: string;
  bestFor: string;
  tradeoffs: string;
}

export interface ConceptMapping {
  id: string;
  category: 'Geometry' | 'Thermal Model' | 'Hierarchy' | 'Metadata';
  sketchupConcept: string;
  freecadEquivalent: string;
  adaptationRequired: string;
  adapterResponsibility: string;
  relatedFile: string;
}

export interface SampleBuildingParams {
  buildingName: string;
  storyName: string;
  spaceName: string;
  thermalZoneName: string;
  lengthM: number;
  widthM: number;
  heightM: number;
  wwrPercent: number;
  northAxisDeg: number;
  constructionPreset: 'ashrae_90_1' | 'passive_envelope' | 'light_commercial';
  includeOverhang: boolean;
  overhangDepthM: number;
}

export interface SurfacePreviewData {
  id: string;
  name: string;
  surfaceType: 'Wall' | 'RoofCeiling' | 'Floor' | 'Window' | 'Shading';
  boundary: 'Outdoors' | 'Ground' | 'Adiabatic' | 'Space';
  azimuthDeg: number;
  tiltDeg: number;
  areaM2: number;
  normal: [number, number, number];
  coinColorHex: string;
  sketchupBehavior: string;
  freecadBehavior: string;
}
