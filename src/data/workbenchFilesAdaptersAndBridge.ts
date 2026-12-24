import {WorkbenchFile} from '../types/workbench';

export const WORKBENCH_FILES_ADAPTERS_AND_BRIDGE: WorkbenchFile[] = [
  {
    path: 'adapters/__init__.py',
    name: '__init__.py',
    layer: 'adapters',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary: 'Factory registry returning concrete export adapters by schema identifier.',
    architectureNote:
      'Centralizes adapter selection so GUI dialogs and CLI scripts resolve exporters purely through schema IDs ("json", "gbxml", "openstudio_cli") without importing concrete implementations everywhere.',
    imports: [
      'core/ports.py',
      'adapters/json_adapter.py',
      'adapters/gbxml_adapter.py',
      'adapters/openstudio_cli_adapter.py',
    ],
    content: `"""Export adapter registry for OpenStudioBEM."""

from __future__ import annotations

from typing import Dict, List

from adapters.gbxml_adapter import GbXmlExporter
from adapters.json_adapter import JsonModelExporter
from adapters.openstudio_cli_adapter import OpenStudioCliExporter
from core.ports import ModelExporter


def create_exporter_registry() -> Dict[str, ModelExporter]:
    """Instantiate all built-in export adapters keyed by schema ID.

    Returns:
        Mapping of schema identifiers to \`\`ModelExporter\`\` implementations.
    """
    exporters: List[ModelExporter] = [
        JsonModelExporter(),
        GbXmlExporter(),
        OpenStudioCliExporter(),
    ]
    return {exporter.schema_id: exporter for exporter in exporters}


def get_exporter(schema_id: str) -> ModelExporter:
    """Resolve an export adapter by identifier.

    Args:
        schema_id: One of \`\`"json"\`\`, \`\`"gbxml"\`\`, or \`\`"openstudio_cli"\`\`.

    Raises:
        KeyError: If \`\`schema_id\`\` is not registered.
    """
    registry = create_exporter_registry()
    if schema_id not in registry:
        available = ", ".join(sorted(registry.keys()))
        raise KeyError(f"Unknown schema '{schema_id}'. Available: {available}.")
    return registry[schema_id]
`,
  },
  {
    path: 'adapters/json_adapter.py',
    name: 'json_adapter.py',
    layer: 'adapters',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    adapterSchema: 'json',
    summary:
      'Neutral, versioned Intermediate JSON exporter preserving full BuildingModel semantics with zero external dependencies.',
    architectureNote:
      'Recommended baseline interchange format for CI pipelines, version control diffs, and custom EnergyPlus/OpenStudio post-processors. Uses dataclasses.asdict with explicit enum serialization.',
    imports: ['core/models.py', 'core/ports.py'],
    content: `"""Intermediate JSON export adapter for OpenStudioBEM."""

from __future__ import annotations

import json
from dataclasses import asdict
from enum import Enum
from pathlib import Path
from typing import Any

from core.models import BuildingModel
from core.ports import ExportError, ExportResult


def _json_default(value: Any) -> Any:
    if isinstance(value, Enum):
        return value.value
    raise TypeError(f"Object of type {type(value).__name__} is not JSON serializable.")


class JsonModelExporter:
    """Serialize \`\`BuildingModel\`\` aggregates into a neutral JSON schema."""

    schema_id = "json"
    file_extension = ".bem.json"

    def __init__(self, indent: int = 2) -> None:
        """Initialize the JSON exporter.

        Args:
            indent: Number of spaces used for pretty-printed JSON output.
        """
        self._indent = indent

    def serialize(self, model: BuildingModel) -> str:
        """Serialize a \`\`BuildingModel\`\` into formatted UTF-8 JSON text.

        Args:
            model: Canonical building domain model.

        Returns:
            Indented JSON representation including schema metadata.
        """
        payload = {
            "format": "OpenStudioBEM-Intermediate",
            "schema_version": model.schema_version,
            "units": "SI_meters",
            "model": asdict(model),
        }
        return json.dumps(payload, indent=self._indent, default=_json_default)

    def export(self, model: BuildingModel, destination: Path) -> ExportResult:
        """Write JSON payload to disk.

        Args:
            model: Canonical building domain model.
            destination: Target \`\`.bem.json\`\` output path.

        Returns:
            \`\`ExportResult\`\` summarizing written byte count.
        """
        try:
            content = self.serialize(model)
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(content, encoding="utf-8")
        except OSError as exc:
            raise ExportError(f"Failed to write JSON export: {exc}") from exc

        return ExportResult(
            schema_id=self.schema_id,
            output_path=destination,
            bytes_written=len(content.encode("utf-8")),
            notes="Neutral intermediate JSON generated with stdlib only.",
        )
`,
  },
  {
    path: 'adapters/gbxml_adapter.py',
    name: 'gbxml_adapter.py',
    layer: 'adapters',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    adapterSchema: 'gbxml',
    summary:
      'Pure-stdlib gbXML 7.03 XML exporter emitting Campus, Building, Storeys, ThermalZones, Spaces, Surfaces, and Openings.',
    architectureNote:
      'Targets broad BIM/BEM interoperability (OpenStudio gbXML translator, EnergyPlus workflows, IESVE, TRACE) without relying on lxml or external SDK bindings.',
    sketchupAdaptation:
      'Unlike SketchUp OpenStudio OSM native writing, gbXML flattens hierarchical constructions into referenced XML elements with CartesianPoint loops in meters.',
    imports: ['core/models.py', 'core/ports.py'],
    content: `"""Pure-stdlib gbXML 7.03 export adapter for OpenStudioBEM."""

from __future__ import annotations

from pathlib import Path
from typing import Iterable
from xml.dom import minidom
from xml.etree import ElementTree as ET

from core.models import BoundaryCondition, BuildingModel, Point3D, Surface
from core.ports import ExportError, ExportResult

GBXML_NAMESPACE = "http://www.gbxml.org/schema"
GBXML_VERSION = "7.03"


def _append_polyloop(parent: ET.Element, vertices: Iterable[Point3D]) -> None:
    polyloop = ET.SubElement(parent, "PolyLoop")
    for x, y, z in vertices:
        point = ET.SubElement(polyloop, "CartesianPoint")
        for coord in (x, y, z):
            coord_el = ET.SubElement(point, "Coordinate")
            coord_el.text = f"{coord:.4f}"


def _map_surface_type(surface: Surface) -> str:
    base = surface.surface_type.value
    if base == "Wall":
        return "ExteriorWall" if surface.boundary_condition == BoundaryCondition.OUTDOORS else "InteriorWall"
    if base == "Floor":
        return "SlabOnGrade" if surface.boundary_condition == BoundaryCondition.GROUND else "InteriorFloor"
    return "Roof" if surface.boundary_condition == BoundaryCondition.OUTDOORS else "Ceiling"


class GbXmlExporter:
    """Serialize \`\`BuildingModel\`\` instances into valid gbXML 7.03 documents."""

    schema_id = "gbxml"
    file_extension = ".xml"

    def serialize(self, model: BuildingModel) -> str:
        """Convert a \`\`BuildingModel\`\` into pretty-printed gbXML text.

        Args:
            model: Canonical building domain model.

        Returns:
            UTF-8 XML string conforming to the gbXML 7.03 element structure.
        """
        root = ET.Element(
            "gbXML",
            {
                "xmlns": GBXML_NAMESPACE,
                "version": GBXML_VERSION,
                "temperatureUnit": "C",
                "lengthUnit": "Meters",
                "areaUnit": "SquareMeters",
                "volumeUnit": "CubicMeters",
            },
        )
        campus = ET.SubElement(root, "Campus", {"id": f"campus-{model.uid}"})
        location = ET.SubElement(campus, "Location")
        ET.SubElement(location, "Latitude").text = f"{model.latitude_deg:.6f}"
        ET.SubElement(location, "Longitude").text = f"{model.longitude_deg:.6f}"
        ET.SubElement(location, "Elevation").text = f"{model.elevation_m:.2f}"

        building = ET.SubElement(
            campus,
            "Building",
            {"id": f"bldg-{model.uid}", "buildingType": "Office"},
        )
        ET.SubElement(building, "Name").text = model.name

        for story in model.stories:
            story_el = ET.SubElement(building, "BuildingStorey", {"id": story.uid})
            ET.SubElement(story_el, "Name").text = story.name
            ET.SubElement(story_el, "Level").text = f"{story.elevation_m:.3f}"

        for space in model.spaces:
            attrs = {"id": space.uid}
            if space.story_uid:
                attrs["buildingStoreyIdRef"] = space.story_uid
            if space.thermal_zone_uid:
                attrs["zoneIdRef"] = space.thermal_zone_uid
            space_el = ET.SubElement(building, "Space", attrs)
            ET.SubElement(space_el, "Name").text = space.name
            ET.SubElement(space_el, "Area").text = f"{space.floor_area_m2:.3f}"
            ET.SubElement(space_el, "Volume").text = f"{space.volume_m3:.3f}"

            for surface in space.surfaces:
                surf_el = ET.SubElement(
                    campus,
                    "Surface",
                    {
                        "id": surface.uid,
                        "surfaceType": _map_surface_type(surface),
                    },
                )
                ET.SubElement(surf_el, "Name").text = surface.name
                ET.SubElement(surf_el, "AdjacentSpaceId", {"spaceIdRef": space.uid})
                planar = ET.SubElement(surf_el, "PlanarGeometry")
                _append_polyloop(planar, surface.vertices)

                for sub in surface.sub_surfaces:
                    open_el = ET.SubElement(
                        surf_el,
                        "Opening",
                        {
                            "id": sub.uid,
                            "openingType": sub.sub_surface_type.value,
                        },
                    )
                    ET.SubElement(open_el, "Name").text = sub.name
                    sub_geom = ET.SubElement(open_el, "PlanarGeometry")
                    _append_polyloop(sub_geom, sub.vertices)

        for shade in model.shading_surfaces:
            shade_el = ET.SubElement(campus, "Surface", {"id": shade.uid, "surfaceType": "Shade"})
            ET.SubElement(shade_el, "Name").text = shade.name
            planar = ET.SubElement(shade_el, "PlanarGeometry")
            _append_polyloop(planar, shade.vertices)

        for zone in model.thermal_zones:
            zone_el = ET.SubElement(root, "Zone", {"id": zone.uid})
            ET.SubElement(zone_el, "Name").text = zone.name
            ET.SubElement(zone_el, "DesignHeatT").text = f"{zone.heating_setpoint_c:.1f}"
            ET.SubElement(zone_el, "DesignCoolT").text = f"{zone.cooling_setpoint_c:.1f}"

        raw_xml = ET.tostring(root, encoding="utf-8")
        return minidom.parseString(raw_xml).toprettyxml(indent="  ", encoding="utf-8").decode("utf-8")

    def export(self, model: BuildingModel, destination: Path) -> ExportResult:
        """Write gbXML 7.03 document to disk."""
        try:
            content = self.serialize(model)
            destination.parent.mkdir(parents=True, exist_ok=True)
            destination.write_text(content, encoding="utf-8")
        except OSError as exc:
            raise ExportError(f"Failed to write gbXML export: {exc}") from exc

        return ExportResult(
            schema_id=self.schema_id,
            output_path=destination,
            bytes_written=len(content.encode("utf-8")),
            notes=f"gbXML {GBXML_VERSION} document emitted using xml.etree.ElementTree.",
        )
`,
  },
  {
    path: 'adapters/openstudio_cli_adapter.py',
    name: 'openstudio_cli_adapter.py',
    layer: 'adapters',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    adapterSchema: 'openstudio_cli',
    summary:
      'Generates an OpenStudio Ruby translation script from the intermediate JSON payload and optionally invokes the OpenStudio CLI.',
    architectureNote:
      'Keeps FreeCAD embedded Python completely free of OpenStudio C++/SWIG binary wheels. Subprocess execution is injected via a runner callable so unit tests never require OpenStudio installed locally.',
    sketchupAdaptation:
      'OpenStudio SketchUp Plugin runs in-process with the bundled OpenStudio Ruby SDK. FreeCAD uses a different C++ ABI/Python runtime, making CLI subprocess isolation far safer and easier to maintain.',
    imports: ['core/models.py', 'core/ports.py', 'adapters/json_adapter.py'],
    content: `"""OpenStudio CLI bridge adapter generating an OSM translation Ruby script."""

from __future__ import annotations

import shutil
import subprocess
from pathlib import Path
from typing import Callable, Optional, Sequence

from adapters.json_adapter import JsonModelExporter
from core.models import BuildingModel
from core.ports import ExportError, ExportResult

CommandRunner = Callable[[Sequence[str]], subprocess.CompletedProcess[str]]

_RUBY_BUILDER_TEMPLATE = """# Auto-generated OpenStudio translation script from FreeCAD OpenStudioBEM
require 'json'
require 'openstudio'

payload_path = ARGV.fetch(0)
osm_output_path = ARGV.fetch(1)

data = JSON.parse(File.read(payload_path))
model_data = data.fetch('model')

model = OpenStudio::Model::Model.new
building = model.getBuilding
building.setName(model_data.fetch('name'))
building.setNorthAxis(model_data.fetch('north_axis_deg', 0.0))

zones = {}
model_data.fetch('thermal_zones', []).each do |z|
  zone = OpenStudio::Model::ThermalZone.new(model)
  zone.setName(z.fetch('name'))
  zones[z.fetch('uid')] = zone
end

stories = {}
model_data.fetch('stories', []).each do |st|
  story = OpenStudio::Model::BuildingStory.new(model)
  story.setName(st.fetch('name'))
  story.setNominalZCoordinate(st.fetch('elevation_m', 0.0))
  story.setNominalFloortoFloorHeight(st.fetch('floor_to_floor_height_m', 3.2))
  stories[st.fetch('uid')] = story
end

model_data.fetch('spaces', []).each do |sp|
  space = OpenStudio::Model::Space.new(model)
  space.setName(sp.fetch('name'))
  space.setBuildingStory(stories[sp['story_uid']]) if stories.key?(sp['story_uid'])
  space.setThermalZone(zones[sp['thermal_zone_uid']]) if zones.key?(sp['thermal_zone_uid'])

  sp.fetch('surfaces', []).each do |sf|
    pts = sf.fetch('vertices').map { |v| OpenStudio::Point3d.new(v[0], v[1], v[2]) }
    surface = OpenStudio::Model::Surface.new(pts, model)
    surface.setName(sf.fetch('name'))
    surface.setSurfaceType(sf.fetch('surface_type'))
    surface.setOutsideBoundaryCondition(sf.fetch('boundary_condition'))
    surface.setSpace(space)

    sf.fetch('sub_surfaces', []).each do |sub|
      sub_pts = sub.fetch('vertices').map { |v| OpenStudio::Point3d.new(v[0], v[1], v[2]) }
      opening = OpenStudio::Model::SubSurface.new(sub_pts, model)
      opening.setName(sub.fetch('name'))
      opening.setSubSurfaceType(sub.fetch('sub_surface_type'))
      opening.setSurface(surface)
    end
  end
end

model.save(OpenStudio::Path.new(osm_output_path), true)
puts "Saved OSM model to #{osm_output_path}"
"""


def _default_runner(command: Sequence[str]) -> subprocess.CompletedProcess[str]:
    return subprocess.run(command, capture_output=True, text=True, check=False)


class OpenStudioCliExporter:
    """Export an OpenStudio translation script and optionally invoke \`\`openstudio\`\`."""

    schema_id = "openstudio_cli"
    file_extension = ".rb"

    def __init__(
        self,
        cli_binary: str = "openstudio",
        invoke_cli: bool = False,
        runner: Optional[CommandRunner] = None,
    ) -> None:
        """Configure the OpenStudio CLI adapter.

        Args:
            cli_binary: Executable name or absolute path to \`\`openstudio\`\`.
            invoke_cli: When \`\`True\`\`, execute CLI after writing sidecar files.
            runner: Optional injected subprocess runner for unit testing.
        """
        self._cli_binary = cli_binary
        self._invoke_cli = invoke_cli
        self._runner = runner or _default_runner
        self._json_exporter = JsonModelExporter(indent=2)

    def serialize(self, model: BuildingModel) -> str:
        """Return the Ruby builder script paired with an invocation hint comment."""
        header = (
            f"# Model: {model.name} (schema v{model.schema_version})\\n"
            f"# Invoke: {self._cli_binary} execute_ruby_script build_model.rb "
            f"model.bem.json model.osm\\n"
        )
        return header + _RUBY_BUILDER_TEMPLATE

    def export(self, model: BuildingModel, destination: Path) -> ExportResult:
        """Write JSON sidecar, Ruby script, and optionally compile \`\`.osm\`\` via CLI."""
        try:
            destination.parent.mkdir(parents=True, exist_ok=True)
            json_path = destination.with_suffix(".bem.json")
            self._json_exporter.export(model, json_path)
            script = self.serialize(model)
            destination.write_text(script, encoding="utf-8")
        except OSError as exc:
            raise ExportError(f"Failed to write OpenStudio CLI bundle: {exc}") from exc

        notes = f"Wrote Ruby builder and JSON sidecar ({json_path.name})."
        if self._invoke_cli:
            resolved = shutil.which(self._cli_binary)
            if resolved is None:
                raise ExportError(
                    f"OpenStudio CLI '{self._cli_binary}' not found on PATH."
                )
            osm_path = destination.with_suffix(".osm")
            proc = self._runner(
                [resolved, "execute_ruby_script", str(destination), str(json_path), str(osm_path)]
            )
            if proc.returncode != 0:
                raise ExportError(f"OpenStudio CLI failed: {proc.stderr.strip()}")
            notes = f"Compiled OpenStudio model at {osm_path.name}."

        return ExportResult(
            schema_id=self.schema_id,
            output_path=destination,
            bytes_written=len(script.encode("utf-8")),
            notes=notes,
        )
`,
  },
  {
    path: 'freecad_bridge/__init__.py',
    name: '__init__.py',
    layer: 'freecad_bridge',
    language: 'python',
    runtime: 'FreeCAD Console',
    summary: 'Bridge package translating FreeCAD document objects and B-Rep shapes to core BEM models.',
    architectureNote:
      'Isolates every import of FreeCAD, Part, and Coin3D/pivy in one dedicated layer so core/ and adapters/ remain fully portable.',
    imports: ['freecad_bridge/feature_proxies.py', 'freecad_bridge/brep_mapper.py'],
    content: `"""Bridge translating FreeCAD B-Rep document objects into pure BEM domain models."""

from freecad_bridge.brep_mapper import extract_building_model, shape_to_surfaces
from freecad_bridge.feature_proxies import (
    BuildingStoryProxy,
    ShadingSurfaceProxy,
    SpaceProxy,
    ThermalZoneProxy,
)

__all__ = [
    "BuildingStoryProxy",
    "ShadingSurfaceProxy",
    "SpaceProxy",
    "ThermalZoneProxy",
    "extract_building_model",
    "shape_to_surfaces",
]
`,
  },
  {
    path: 'freecad_bridge/feature_proxies.py',
    name: 'feature_proxies.py',
    layer: 'freecad_bridge',
    language: 'python',
    runtime: 'FreeCAD Console',
    summary:
      'App::FeaturePython proxies and Coin3D ViewProviders for BuildingStory, Space, ThermalZone, and ShadingSurface.',
    architectureNote:
      'Separates FreeCAD document persistence (Data properties) from optional GUI styling (ViewProviderCoin3D). Serializes cleanly in .FCStd files using standard __getstate__ / __setstate__ hooks.',
    sketchupAdaptation:
      'Replaces SketchUp AttributeDictionaries and Layer visibility toggles with native FreeCAD App::Property fields and Coin3D ShapeColor / Transparency view providers.',
    imports: [],
    content: `"""FreeCAD \`\`App::FeaturePython\`\` proxies and ViewProviders for BEM entities."""

from __future__ import annotations

from typing import Any, Tuple


class _SerializableProxy:
    """Base mixin guaranteeing clean \`\`.FCStd\`\` save/restore."""

    def __getstate__(self) -> None:
        return None

    def __setstate__(self, state: Any) -> None:
        return None


class BuildingStoryProxy(_SerializableProxy):
    """Document proxy representing a building floor level."""

    def __init__(self, obj: Any) -> None:
        obj.Proxy = self
        obj.addProperty("App::PropertyString", "BemUid", "BEM", "Stable thermal UID")
        obj.addProperty("App::PropertyLength", "Elevation", "Story", "Base Z elevation")
        obj.addProperty(
            "App::PropertyLength",
            "FloorToFloorHeight",
            "Story",
            "Nominal height to next storey",
        )
        obj.FloorToFloorHeight = 3200.0

    def execute(self, obj: Any) -> None:
        """Recompute hook invoked by FreeCAD document solver."""
        return None


class ThermalZoneProxy(_SerializableProxy):
    """Document proxy representing an HVAC-conditioned thermal zone."""

    def __init__(self, obj: Any) -> None:
        obj.Proxy = self
        obj.addProperty("App::PropertyString", "BemUid", "BEM", "Stable thermal UID")
        obj.addProperty("App::PropertyBool", "Conditioned", "Zone", "HVAC conditioning flag")
        obj.addProperty("App::PropertyFloat", "HeatingSetpointC", "Zone", "Heating setpoint (°C)")
        obj.addProperty("App::PropertyFloat", "CoolingSetpointC", "Zone", "Cooling setpoint (°C)")
        obj.addProperty("App::PropertyInteger", "Multiplier", "Zone", "Thermal zone multiplier")
        obj.Conditioned = True
        obj.HeatingSetpointC = 20.0
        obj.CoolingSetpointC = 24.0
        obj.Multiplier = 1

    def execute(self, obj: Any) -> None:
        return None


class SpaceProxy(_SerializableProxy):
    """Document proxy linking a FreeCAD B-Rep solid to a thermal space."""

    def __init__(self, obj: Any) -> None:
        obj.Proxy = self
        obj.addProperty("App::PropertyString", "BemUid", "BEM", "Stable thermal UID")
        obj.addProperty("App::PropertyLink", "SourceSolid", "Geometry", "Host B-Rep solid object")
        obj.addProperty("App::PropertyLink", "Story", "BEM", "Parent BuildingStory object")
        obj.addProperty("App::PropertyLink", "ThermalZone", "BEM", "Assigned ThermalZone object")
        obj.addProperty("App::PropertyString", "SpaceType", "BEM", "Activity/space type label")
        obj.SpaceType = "Office"

    def execute(self, obj: Any) -> None:
        """Synchronize derived B-Rep shape reference when source solid updates."""
        if getattr(obj, "SourceSolid", None) and hasattr(obj.SourceSolid, "Shape"):
            obj.Shape = obj.SourceSolid.Shape


class ShadingSurfaceProxy(_SerializableProxy):
    """Document proxy tagging a planar B-Rep face/shell as solar shading."""

    def __init__(self, obj: Any) -> None:
        obj.Proxy = self
        obj.addProperty("App::PropertyString", "BemUid", "BEM", "Stable thermal UID")
        obj.addProperty("App::PropertyLink", "SourceShape", "Geometry", "Shading face or shell")
        obj.addProperty("App::PropertyFloat", "Transmittance", "Shading", "Solar transmittance [0-1]")
        obj.addProperty("App::PropertyBool", "IsSiteShading", "Shading", "Site vs building shade")
        obj.Transmittance = 0.0

    def execute(self, obj: Any) -> None:
        if getattr(obj, "SourceShape", None) and hasattr(obj.SourceShape, "Shape"):
            obj.Shape = obj.SourceShape.Shape


class BemViewProvider:
    """Generic Coin3D ViewProvider applying thermal category colors."""

    def __init__(
        self,
        vobj: Any,
        color_rgb: Tuple[float, float, float] = (0.28, 0.52, 0.85),
        transparency: int = 35,
    ) -> None:
        vobj.Proxy = self
        self._color = color_rgb
        self._transparency = transparency

    def attach(self, vobj: Any) -> None:
        """Apply default Coin3D shading parameters once attached to the scenegraph."""
        if hasattr(vobj, "ShapeColor"):
            vobj.ShapeColor = self._color
        if hasattr(vobj, "Transparency"):
            vobj.Transparency = self._transparency

    def getDisplayModes(self, vobj: Any) -> list[str]:
        return ["Shaded", "Wireframe", "Flat Lines"]

    def getDefaultDisplayMode(self) -> str:
        return "Flat Lines"

    def __getstate__(self) -> dict[str, Any]:
        return {"color": self._color, "transparency": self._transparency}

    def __setstate__(self, state: dict[str, Any]) -> None:
        self._color = state.get("color", (0.28, 0.52, 0.85))
        self._transparency = state.get("transparency", 35)
`,
  },
  {
    path: 'freecad_bridge/brep_mapper.py',
    name: 'brep_mapper.py',
    layer: 'freecad_bridge',
    language: 'python',
    runtime: 'FreeCAD Console',
    summary:
      'Converts FreeCAD B-Rep TopoShape faces (millimeters, inner wires, seam edges) into pure SI-meter core Surface objects.',
    architectureNote:
      'Key topological bridge in the architecture: handles FreeCAD mm→m scaling, Face.OuterWire / InnerWires decomposition, seam-edge colinear vertex removal, and outward normal alignment.',
    sketchupAdaptation:
      'SketchUp operates directly on loose face loops in inches with manual push/pull sub-surfaces. FreeCAD B-Rep solids contain NURBS surfaces, orientation flags (Reversed/Forward), and mm coordinates—this mapper enforces planar discretization and consistent CCW outward winding.',
    imports: ['core/models.py', 'core/geometry_utils.py'],
    content: `"""Topological adapter translating FreeCAD B-Rep shapes to BEM domain objects."""

from __future__ import annotations

import uuid
from typing import Any, List, Sequence, Tuple

from core.geometry_utils import (
    classify_surface_type,
    dot,
    newell_normal,
    polygon_area,
    remove_colinear_vertices,
)
from core.models import (
    BoundaryCondition,
    BuildingModel,
    BuildingStory,
    Point3D,
    ShadingSurface,
    Space,
    Surface,
    SurfaceType,
    ThermalZone,
)

MM_TO_METERS = 0.001


def _vector_to_meters(vec: Any) -> Point3D:
    return (float(vec.x) * MM_TO_METERS, float(vec.y) * MM_TO_METERS, float(vec.z) * MM_TO_METERS)


def _wire_to_points(wire: Any) -> List[Point3D]:
    points: List[Point3D] = []
    vertices = getattr(wire, "OrderedVertexes", None) or getattr(wire, "Vertexes", [])
    for vtx in vertices:
        points.append(_vector_to_meters(vtx.Point))
    return remove_colinear_vertices(points)


def _align_winding(vertices: List[Point3D], target_normal: Tuple[float, float, float]) -> List[Point3D]:
    """Flip loop vertex order when Newell normal opposes the B-Rep face normal."""
    try:
        computed = newell_normal(vertices)
    except ValueError:
        return vertices
    if dot(computed, target_normal) < 0.0:
        return list(reversed(vertices))
    return vertices


def shape_to_surfaces(shape: Any, space_prefix: str) -> List[Surface]:
    """Extract planar thermal \`\`Surface\`\` instances from a FreeCAD \`\`TopoShape\`\`.

    Args:
        shape: FreeCAD \`\`Part.TopoShape\`\` (or duck-typed stub in tests).
        space_prefix: Human-readable prefix for deterministic surface names.

    Returns:
        List of domain \`\`Surface\`\` objects in SI meters with outward CCW winding.
    """
    surfaces: List[Surface] = []
    for idx, face in enumerate(getattr(shape, "Faces", []), start=1):
        outer_wire = getattr(face, "OuterWire", None)
        if outer_wire is None:
            continue
        outer_pts = _wire_to_points(outer_wire)
        if len(outer_pts) < 3:
            continue

        u_mid = 0.5
        v_mid = 0.5
        raw_normal = face.normalAt(u_mid, v_mid) if hasattr(face, "normalAt") else None
        if raw_normal is not None:
            target = (float(raw_normal.x), float(raw_normal.y), float(raw_normal.z))
            outer_pts = _align_winding(outer_pts, target)
            normal_vec = target
        else:
            normal_vec = newell_normal(outer_pts)

        inner_holes: List[List[Point3D]] = []
        for wire in getattr(face, "Wires", []):
            if wire is outer_wire:
                continue
            hole_pts = _wire_to_points(wire)
            if len(hole_pts) >= 3:
                inner_holes.append(hole_pts)

        surf_type = classify_surface_type(normal_vec)
        boundary = (
            BoundaryCondition.GROUND
            if surf_type == SurfaceType.FLOOR
            else BoundaryCondition.OUTDOORS
        )
        surfaces.append(
            Surface(
                uid=f"{space_prefix}-s{idx}",
                name=f"{space_prefix} {surf_type.value} {idx}",
                surface_type=surf_type,
                boundary_condition=boundary,
                vertices=outer_pts,
                inner_holes=inner_holes,
            )
        )
    return surfaces


def _proxy_kind(obj: Any) -> str:
    proxy = getattr(obj, "Proxy", None)
    return type(proxy).__name__ if proxy is not None else ""


def extract_building_model(doc: Any, building_name: str | None = None) -> BuildingModel:
    """Build a pure-Python \`\`BuildingModel\`\` from a FreeCAD document.

    Args:
        doc: Active \`\`FreeCAD.Document\`\` containing BEM FeaturePython objects.
        building_name: Optional override for the root building name.

    Returns:
        Validated-ready \`\`BuildingModel\`\` decoupled from FreeCAD APIs.
    """
    model = BuildingModel(
        uid=str(uuid.uuid4())[:8],
        name=building_name or getattr(doc, "Label", "Untitled Building"),
        metadata={"source": "FreeCAD OpenStudioBEM"},
    )
    objects: Sequence[Any] = getattr(doc, "Objects", [])

    for obj in objects:
        kind = _proxy_kind(obj)
        uid = getattr(obj, "BemUid", None) or getattr(obj, "Name", str(uuid.uuid4())[:8])
        label = getattr(obj, "Label", uid)

        if kind == "BuildingStoryProxy":
            elev_mm = float(getattr(obj, "Elevation", 0.0))
            height_mm = float(getattr(obj, "FloorToFloorHeight", 3200.0))
            model.stories.append(
                BuildingStory(
                    uid=uid,
                    name=label,
                    elevation_m=elev_mm * MM_TO_METERS,
                    floor_to_floor_height_m=height_mm * MM_TO_METERS,
                )
            )
        elif kind == "ThermalZoneProxy":
            model.thermal_zones.append(
                ThermalZone(
                    uid=uid,
                    name=label,
                    is_conditioned=bool(getattr(obj, "Conditioned", True)),
                    heating_setpoint_c=float(getattr(obj, "HeatingSetpointC", 20.0)),
                    cooling_setpoint_c=float(getattr(obj, "CoolingSetpointC", 24.0)),
                    multiplier=int(getattr(obj, "Multiplier", 1)),
                )
            )
        elif kind == "SpaceProxy":
            shape = getattr(obj, "Shape", None)
            surfaces = shape_to_surfaces(shape, uid) if shape is not None else []
            floor_area = sum(
                polygon_area(s.vertices) for s in surfaces if s.surface_type == SurfaceType.FLOOR
            )
            volume_m3 = float(getattr(shape, "Volume", 0.0)) * (MM_TO_METERS ** 3)
            story_ref = getattr(obj, "Story", None)
            zone_ref = getattr(obj, "ThermalZone", None)
            model.spaces.append(
                Space(
                    uid=uid,
                    name=label,
                    story_uid=getattr(story_ref, "BemUid", None) if story_ref else None,
                    thermal_zone_uid=getattr(zone_ref, "BemUid", None) if zone_ref else None,
                    space_type=str(getattr(obj, "SpaceType", "Office")),
                    floor_area_m2=floor_area,
                    volume_m3=volume_m3,
                    surfaces=surfaces,
                )
            )
        elif kind == "ShadingSurfaceProxy":
            shape = getattr(obj, "Shape", None)
            if shape is None:
                continue
            for idx, face in enumerate(getattr(shape, "Faces", []), start=1):
                pts = _wire_to_points(face.OuterWire)
                if len(pts) >= 3:
                    model.shading_surfaces.append(
                        ShadingSurface(
                            uid=f"{uid}-sh{idx}",
                            name=f"{label} {idx}",
                            vertices=pts,
                            transmittance=float(getattr(obj, "Transmittance", 0.0)),
                            is_site_shading=bool(getattr(obj, "IsSiteShading", False)),
                        )
                    )

    return model
`,
  },
];
