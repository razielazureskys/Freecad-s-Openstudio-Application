import {
  ConceptMapping,
  ExportSchemaId,
  ExportSchemaMeta,
  TreeNode,
  WorkbenchFile,
} from '../types/workbench';
import {WORKBENCH_FILES_ADAPTERS_AND_BRIDGE} from './workbenchFilesAdaptersAndBridge';
import {WORKBENCH_FILES_CORE} from './workbenchFilesCore';
import {WORKBENCH_FILES_GUI_AND_TESTS} from './workbenchFilesGuiAndTests';

export const WORKBENCH_ROOT_NAME = 'OpenStudioBEM';

export const ALL_WORKBENCH_FILES: WorkbenchFile[] = [
  ...WORKBENCH_FILES_CORE,
  ...WORKBENCH_FILES_ADAPTERS_AND_BRIDGE,
  ...WORKBENCH_FILES_GUI_AND_TESTS,
];

export const FILE_BY_PATH: Record<string, WorkbenchFile> = Object.fromEntries(
  ALL_WORKBENCH_FILES.map((file) => [file.path, file]),
);

export function getDependents(targetPath: string): WorkbenchFile[] {
  return ALL_WORKBENCH_FILES.filter((file) => file.imports.includes(targetPath));
}

export function buildDirectoryTree(files: WorkbenchFile[]): TreeNode {
  const root: TreeNode = {
    name: WORKBENCH_ROOT_NAME,
    path: '',
    isDirectory: true,
    children: [],
  };

  for (const file of files) {
    const segments = file.path.split('/');
    let current = root;

    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const isLast = i === segments.length - 1;
      const partialPath = segments.slice(0, i + 1).join('/');

      if (isLast) {
        current.children.push({
          name: seg,
          path: file.path,
          isDirectory: false,
          layer: file.layer,
          file,
          children: [],
        });
      } else {
        let dir = current.children.find((c) => c.isDirectory && c.name === seg);
        if (!dir) {
          dir = {
            name: seg,
            path: partialPath,
            isDirectory: true,
            layer: file.layer,
            children: [],
          };
          current.children.push(dir);
        }
        current = dir;
      }
    }
  }

  const sortNodes = (node: TreeNode) => {
    node.children.sort((a, b) => {
      if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
    node.children.forEach(sortNodes);
  };

  sortNodes(root);
  return root;
}

export const EXPORT_SCHEMAS: ExportSchemaMeta[] = [
  {
    id: 'json',
    label: 'Intermediate JSON',
    shortLabel: 'JSON',
    version: '1.0.0',
    adapterPath: 'adapters/json_adapter.py',
    outputExtension: '.bem.json',
    mimeType: 'application/json',
    summary:
      'Neutral, versioned SI-meter JSON representation serialized strictly with Python stdlib.',
    externalDependency: 'None (Python stdlib)',
    geometryFidelity: 'Exact outer loops + inner holes + UIDs',
    roundTrip: 'Full fidelity for custom importers',
    ciTestability: 'Instant unit tests & readable Git diffs',
    bestFor: 'Baseline storage, CI pipelines, and decoupled downstream translators',
    tradeoffs: 'Requires a translator step before launching EnergyPlus directly.',
  },
  {
    id: 'gbxml',
    label: 'gbXML 7.03 Exchange',
    shortLabel: 'gbXML',
    version: '7.03',
    adapterPath: 'adapters/gbxml_adapter.py',
    outputExtension: '.xml',
    mimeType: 'application/xml',
    summary:
      'Industry-standard BIM/BEM XML interchange emitted with xml.etree.ElementTree.',
    externalDependency: 'None (Python stdlib)',
    geometryFidelity: 'Planar PolyLoops + Opening refs',
    roundTrip: 'Wide tool import; partial round-trip',
    ciTestability: 'Standard XML schema validation',
    bestFor: 'Interoperating with IESVE, TRACE, EnergyPlus tools, and OpenStudio import',
    tradeoffs: 'Inner holes require explicit opening decomposition; verbose XML payloads.',
  },
  {
    id: 'openstudio_cli',
    label: 'OpenStudio CLI Bridge',
    shortLabel: 'OS CLI',
    version: 'Ruby SDK',
    adapterPath: 'adapters/openstudio_cli_adapter.py',
    outputExtension: '.rb',
    mimeType: 'text/plain',
    summary:
      'Generates a clean Ruby builder script + JSON sidecar and optionally invokes openstudio CLI.',
    externalDependency: 'openstudio binary on PATH (optional)',
    geometryFidelity: 'Direct OpenStudio Model objects',
    roundTrip: 'Native .osm output ready for EnergyPlus',
    ciTestability: 'Injected subprocess runner stub',
    bestFor: 'Teams running official OpenStudio Measures and EnergyPlus simulations',
    tradeoffs: 'Requires local OpenStudio CLI installation when compiling .osm directly.',
  },
];

export const EXPORT_SCHEMA_MAP: Record<ExportSchemaId, ExportSchemaMeta> = Object.fromEntries(
  EXPORT_SCHEMAS.map((s) => [s.id, s]),
) as Record<ExportSchemaId, ExportSchemaMeta>;

export const CONCEPT_MAPPINGS: ConceptMapping[] = [
  {
    id: 'building-story',
    category: 'Hierarchy',
    sketchupConcept: 'BuildingStory (OS:BuildingStory)',
    freecadEquivalent: 'App::FeaturePython (BuildingStoryProxy)',
    adaptationRequired: 'Convert nominal elevation and floor-to-floor height from FreeCAD mm to SI meters.',
    adapterResponsibility: 'Emit story UID links referenced by Space records.',
    relatedFile: 'freecad_bridge/feature_proxies.py',
  },
  {
    id: 'space',
    category: 'Hierarchy',
    sketchupConcept: 'Space Group (Sketchup::Group)',
    freecadEquivalent: 'Part::FeaturePython (SpaceProxy) linking a B-Rep solid',
    adaptationRequired: 'Extract closed solid faces via TopoShape.Faces; replace SketchUp group local transforms.',
    adapterResponsibility: 'Serialize floor area, volume, story_uid, and owned surfaces.',
    relatedFile: 'freecad_bridge/brep_mapper.py',
  },
  {
    id: 'thermal-zone',
    category: 'Thermal Model',
    sketchupConcept: 'ThermalZone (OS:ThermalZone)',
    freecadEquivalent: 'App::FeaturePython (ThermalZoneProxy)',
    adaptationRequired: 'Store setpoints, conditioning flag, and multiplier as native App::Property fields.',
    adapterResponsibility: 'Bind zone UIDs to Spaces and HVAC setpoint metadata.',
    relatedFile: 'core/models.py',
  },
  {
    id: 'surface',
    category: 'Geometry',
    sketchupConcept: 'Face Loop (Sketchup::Face, loose mesh)',
    freecadEquivalent: 'B-Rep Face.OuterWire / Face.Wires',
    adaptationRequired: 'Discretize seam edges, strip colinear points, verify planarity, enforce CCW outward normal.',
    adapterResponsibility: 'Map surface type, boundary condition, and Cartesian vertex loop.',
    relatedFile: 'core/geometry_utils.py',
  },
  {
    id: 'subsurface',
    category: 'Geometry',
    sketchupConcept: 'Nested Opening Face on host wall',
    freecadEquivalent: 'Inner wire hole or coplanar child face link',
    adaptationRequired: 'Verify opening area < host surface area and coplanarity within tolerance.',
    adapterResponsibility: 'Nest SubSurface / Opening polygons under parent Surface.',
    relatedFile: 'core/validation.py',
  },
  {
    id: 'shading',
    category: 'Geometry',
    sketchupConcept: 'ShadingSurfaceGroup',
    freecadEquivalent: 'Part::FeaturePython (ShadingSurfaceProxy)',
    adaptationRequired: 'Apply distinct Coin3D shading material and preserve site vs. building scope.',
    adapterResponsibility: 'Emit shading polygons with solar transmittance value.',
    relatedFile: 'freecad_bridge/feature_proxies.py',
  },
  {
    id: 'appearance',
    category: 'Metadata',
    sketchupConcept: 'Render-by-SurfaceType / Boundary material',
    freecadEquivalent: 'Coin3D ViewProvider (ShapeColor, Transparency)',
    adaptationRequired: 'Isolate Coin3D/PySide attributes inside ViewProvider so headless mode stays safe.',
    adapterResponsibility: 'Not serialized into thermal physics exports.',
    relatedFile: 'freecad_bridge/feature_proxies.py',
  },
  {
    id: 'construction',
    category: 'Metadata',
    sketchupConcept: 'Construction / Material library reference',
    freecadEquivalent: 'ConstructionRef frozen dataclass (UID / U-value)',
    adaptationRequired: 'Keep layered material authoring decoupled from CAD geometry kernels.',
    adapterResponsibility: 'Preserve assembly reference name, U-value, and SHGC.',
    relatedFile: 'core/models.py',
  },
];

export const INSTALL_CHECKLIST_ITEMS = [
  {
    id: 'locate-mod',
    title: 'Locate your FreeCAD Mod/ directory',
    detail: 'Confirm the user-scoped Mod/ folder exists (create it if starting from a fresh install).',
  },
  {
    id: 'copy-package',
    title: 'Place OpenStudioBEM/ inside Mod/',
    detail: 'Unzip the downloaded bundle so Init.py and InitGui.py sit directly at Mod/OpenStudioBEM/.',
  },
  {
    id: 'run-tests',
    title: 'Run decoupled core unit tests',
    detail: 'Verify pure-Python geometry, validation, and adapter tests pass before launching FreeCAD.',
  },
  {
    id: 'restart-freecad',
    title: 'Restart FreeCAD and switch workbench',
    detail: 'Select "OpenStudio BEM" from the workbench drop-down and confirm toolbar icons load cleanly.',
  },
  {
    id: 'headless-smoke',
    title: 'Verify headless Init.py import (optional)',
    detail: 'Check that freecadcmd can import OpenStudioBEM without triggering PySide or FreeCADGui errors.',
  },
  {
    id: 'cli-path',
    title: 'Verify openstudio CLI on PATH (optional)',
    detail: 'Only required if running the OpenStudio CLI adapter with invoke_cli=True to compile .osm files.',
  },
];

export const ASSUMPTIONS_AND_LIMITATIONS = [
  {
    title: 'External repository & wiki conventions inferred',
    detail:
      'OpenStudio SketchUp Plugin concepts and FreeCAD Workbench creation rules were implemented from established engineering conventions without live runtime access to GitHub or the FreeCAD wiki.',
  },
  {
    title: 'Single-zone surface matching boundary',
    detail:
      'Adjacent interior surface matching between adjacent B-Rep solids is flagged as an UNMATCHED_BOUNDARY warning in core/validation.py; automated Boolean face intersection is deferred to a future matching pass.',
  },
  {
    title: 'Planar B-Rep faces assumed',
    detail:
      'EnergyPlus and gbXML require planar polygons. Curved NURBS faces (e.g., cylindrical roofs) must be tessellated into planar strips prior to extraction in freecad_bridge/brep_mapper.py.',
  },
  {
    title: 'PySide2 / PySide6 runtime variation',
    detail:
      'FreeCAD 0.21 ships PySide2 while FreeCAD 1.0+ ships PySide6. gui/qt_compat.py bridges both bindings, though complex QDialog flags should be smoke-tested on your target FreeCAD build.',
  },
  {
    title: 'OpenStudio CLI ABI decoupling',
    detail:
      'FreeCAD embedded Python does not bundle OpenStudio SWIG wheels. The OpenStudio CLI adapter isolates .osm creation behind a subprocess call to avoid C++ ABI conflicts.',
  },
];
