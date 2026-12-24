import {WorkbenchFile} from '../types/workbench';

export const WORKBENCH_FILES_CORE: WorkbenchFile[] = [
  {
    path: 'Init.py',
    name: 'Init.py',
    layer: 'bootstrap',
    language: 'python',
    runtime: 'FreeCAD Console',
    summary:
      'Headless FreeCAD module bootstrap executed in both console and GUI modes without importing FreeCADGui.',
    architectureNote:
      'Per FreeCAD workbench creation guidelines, Init.py must never import FreeCADGui or PySide. Keeping it headless lets CI scripts and freecadcmd macros import OpenStudioBEM cleanly on servers without a display.',
    sketchupAdaptation:
      'SketchUp extensions boot everything inside a single Ruby loader tied to the Sketchup UI namespace. FreeCAD strictly splits headless initialization (Init.py) from graphical registration (InitGui.py).',
    imports: [],
    content: `"""Headless initialization module for the OpenStudioBEM FreeCAD workbench.

FreeCAD executes this file during startup in both GUI and console
(\`\`freecadcmd\`\`) modes. Do not import \`\`FreeCADGui\`\` or Qt modules here.
"""

from __future__ import annotations

import logging
import os

WORKBENCH_NAME = "OpenStudioBEM"
WORKBENCH_VERSION = "0.1.0"
WORKBENCH_ROOT = os.path.dirname(os.path.abspath(__file__))

_logger = logging.getLogger(WORKBENCH_NAME)


def get_workbench_root() -> str:
    """Return the absolute filesystem path to the workbench package root.

    Returns:
        Absolute directory path containing \`\`Init.py\`\` and \`\`InitGui.py\`\`.
    """
    return WORKBENCH_ROOT


def register_headless_services() -> None:
    """Configure baseline logging for headless document automation."""
    if not _logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter("[%(name)s] %(levelname)s: %(message)s")
        handler.setFormatter(formatter)
        _logger.addHandler(handler)
        _logger.setLevel(logging.INFO)


register_headless_services()
`,
  },
  {
    path: 'InitGui.py',
    name: 'InitGui.py',
    layer: 'bootstrap',
    language: 'python',
    runtime: 'FreeCAD GUI',
    summary:
      'Registers the OpenStudioBEM Workbench class, SVG icon, toolbars, menu bar, and GuiCommand entries.',
    architectureNote:
      'Follows the official FreeCAD Gui.Workbench lifecycle (Initialize, Activated, Deactivated, GetClassName). All domain operations are delegated to gui.commands rather than embedded inside InitGui.py.',
    sketchupAdaptation:
      'Replaces the SketchUp UI::Toolbar and extensions menu registration block in OpenStudio SketchUp Plugin with FreeCAD native appendToolbar / appendMenu hooks.',
    imports: ['Init.py', 'gui/commands.py'],
    content: `"""GUI initialization and workbench registration for OpenStudioBEM.

FreeCAD invokes this script only when running with the graphical interface.
All domain logic remains isolated under \`\`core/\`\` and \`\`adapters/\`\`.
"""

from __future__ import annotations

import os

import FreeCAD
import FreeCADGui


class OpenStudioBEMWorkbench(FreeCADGui.Workbench):
    """FreeCAD Workbench for building energy modeling (BEM) authoring."""

    MenuText = "OpenStudio BEM"
    ToolTip = "Create thermal zones, B-Rep envelopes, shading, and BEM exports."
    Icon = os.path.join(
        os.path.dirname(os.path.abspath(__file__)),
        "resources",
        "icons",
        "workbench_logo.svg",
    )

    _MODEL_COMMANDS = [
        "OpenStudioBEM_NewStory",
        "OpenStudioBEM_CreateSpace",
        "OpenStudioBEM_CreateZone",
        "OpenStudioBEM_MarkShading",
    ]
    _ANALYSIS_COMMANDS = [
        "OpenStudioBEM_InspectSurface",
        "OpenStudioBEM_ValidateModel",
        "OpenStudioBEM_ExportModel",
    ]

    def Initialize(self) -> None:
        """Register commands, toolbars, and menus when first activated."""
        from gui.commands import register_commands

        register_commands()
        self.appendToolbar("BEM Modeling", self._MODEL_COMMANDS)
        self.appendToolbar("BEM Validation & Export", self._ANALYSIS_COMMANDS)
        self.appendMenu(["&OpenStudio BEM", "Model"], self._MODEL_COMMANDS)
        self.appendMenu(["&OpenStudio BEM", "Analysis"], self._ANALYSIS_COMMANDS)
        FreeCAD.Console.PrintMessage("OpenStudioBEM workbench initialized.\\n")

    def Activated(self) -> None:
        """Handle workbench activation events."""
        FreeCAD.Console.PrintLog("OpenStudioBEM workbench activated.\\n")

    def Deactivated(self) -> None:
        """Handle workbench deactivation events."""
        FreeCAD.Console.PrintLog("OpenStudioBEM workbench deactivated.\\n")

    def ContextMenu(self, recipient: str) -> None:
        """Populate context menu items relevant to the selected object.

        Args:
            recipient: Identifier provided by FreeCAD for the active view.
        """
        if recipient == "Tree":
            self.appendContextMenu("OpenStudio BEM", self._ANALYSIS_COMMANDS)

    def GetClassName(self) -> str:
        """Return the C++ workbench base class name required by FreeCAD.

        Returns:
            Standard Python workbench base identifier.
        """
        return "Gui::PythonWorkbench"


FreeCADGui.addWorkbench(OpenStudioBEMWorkbench())
`,
  },
  {
    path: 'README.md',
    name: 'README.md',
    layer: 'docs',
    language: 'markdown',
    runtime: 'Documentation',
    summary:
      'Overview of package architecture, local unit test execution, and manual Mod/ installation steps.',
    architectureNote:
      'Serves as the single entry reference for contributors extending thermal properties or adding new export adapters without breaking core domain isolation.',
    imports: [],
    content: `# OpenStudioBEM FreeCAD Workbench

A 100% Python FreeCAD workbench for building energy modeling (BEM), inspired by the workflow of the OpenStudio SketchUp Plugin and structured according to FreeCAD's official workbench creation guidelines.

## Architectural Layers

- **\`Init.py\` / \`InitGui.py\`**: Headless vs. GUI startup entry points.
- **\`core/\`**: Pure Python domain model, 3D geometry math, validation rules, and exporter protocols. Zero FreeCAD or Qt imports.
- **\`freecad_bridge/\`**: \`App::FeaturePython\` document proxies, Coin3D \`ViewProvider\` styling, and B-Rep \`TopoShape\` extraction.
- **\`adapters/\`**: Pluggable export backends for Intermediate JSON, gbXML 7.03, and OpenStudio CLI execution.
- **\`gui/\`**: \`GuiCommand\` classes and lightweight PySide dialogs (with PySide2/PySide6 shim).
- **\`tests/\`**: Standard-library \`unittest\` suite executable outside FreeCAD.

## Manual Installation

Copy or symlink the \`OpenStudioBEM/\` folder into your FreeCAD \`Mod/\` directory:

- **Linux:** \`~/.local/share/FreeCAD/Mod/OpenStudioBEM\`
- **macOS:** \`~/Library/Application Support/FreeCAD/Mod/OpenStudioBEM\`
- **Windows:** \`%APPDATA%\\FreeCAD\\Mod\\OpenStudioBEM\`

Restart FreeCAD and switch to **OpenStudio BEM** from the workbench selector.

## Running Unit Tests

\`\`\`bash
python3 -m unittest discover -s tests -v
\`\`\`
`,
  },
  {
    path: 'core/__init__.py',
    name: 'core/__init__.py',
    layer: 'core',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary:
      'Public barrel exports for the pure-Python BEM domain package.',
    architectureNote:
      'Establishes the clean import contract for downstream layers (freecad_bridge, adapters, tests). Nothing inside core/ may depend on FreeCAD or PySide.',
    imports: [
      'core/models.py',
      'core/geometry_utils.py',
      'core/validation.py',
      'core/ports.py',
    ],
    content: `"""Pure-Python building energy modeling (BEM) domain package.

This package intentionally avoids importing \`\`FreeCAD\`\`, \`\`FreeCADGui\`\`,
\`\`Part\`\`, or \`\`PySide\`\` so all geometry math, domain validation, and schema
serialization can be tested directly with standard CPython.
"""

from core.models import (
    BoundaryCondition,
    BuildingModel,
    BuildingStory,
    ConstructionRef,
    Point3D,
    ShadingSurface,
    Space,
    SubSurface,
    SubSurfaceType,
    Surface,
    SurfaceType,
    ThermalZone,
)
from core.ports import ExportResult, ModelExporter
from core.validation import IssueSeverity, ValidationIssue, validate_building_model

__all__ = [
    "BoundaryCondition",
    "BuildingModel",
    "BuildingStory",
    "ConstructionRef",
    "ExportResult",
    "IssueSeverity",
    "ModelExporter",
    "Point3D",
    "ShadingSurface",
    "Space",
    "SubSurface",
    "SubSurfaceType",
    "Surface",
    "SurfaceType",
    "ThermalZone",
    "ValidationIssue",
    "validate_building_model",
]
`,
  },
  {
    path: 'core/models.py',
    name: 'core/models.py',
    layer: 'core',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary:
      'Typed immutable/structured dataclasses and enums modeling OpenStudio-equivalent building hierarchy.',
    architectureNote:
      'Acts as the canonical internal schema. FreeCAD B-Rep objects are converted into BuildingModel instances once before validation or export, preventing CAD-specific topology types from leaking into adapters.',
    sketchupAdaptation:
      'OpenStudio SketchUp Plugin embeds OpenStudio SDK Ruby wrapper attributes directly on Sketchup::Group entities. Here, pure Python dataclasses decouple persistence from any single CAD kernel.',
    imports: [],
    content: `"""Canonical domain models for building energy modeling (BEM).

All coordinates and dimensions are expressed in SI units (meters, square
meters, cubic meters, degrees) using a right-handed Z-up coordinate frame.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum
from typing import Dict, List, Optional, Tuple

Point3D = Tuple[float, float, float]


class SurfaceType(str, Enum):
    """Primary thermal envelope surface classification."""

    WALL = "Wall"
    FLOOR = "Floor"
    ROOF_CEILING = "RoofCeiling"


class SubSurfaceType(str, Enum):
    """Fenestration or opening classification hosted on a parent surface."""

    FIXED_WINDOW = "FixedWindow"
    OPERABLE_WINDOW = "OperableWindow"
    DOOR = "Door"
    SKYLIGHT = "Skylight"


class BoundaryCondition(str, Enum):
    """Thermal boundary condition applied to the exterior face of a surface."""

    OUTDOORS = "Outdoors"
    GROUND = "Ground"
    ADIABATIC = "Adiabatic"
    SURFACE = "Surface"


@dataclass(frozen=True)
class ConstructionRef:
    """Reference to a layered assembly construction stored in a library."""

    name: str
    u_value_w_m2k: float
    solar_heat_gain_coeff: Optional[float] = None
    notes: str = ""


@dataclass
class SubSurface:
    """Opening polygon lying on the plane of its host envelope surface."""

    uid: str
    name: str
    sub_surface_type: SubSurfaceType
    vertices: List[Point3D]
    construction: Optional[ConstructionRef] = None
    multiplier: int = 1


@dataclass
class Surface:
    """Planar thermal surface belonging to a single architectural space."""

    uid: str
    name: str
    surface_type: SurfaceType
    boundary_condition: BoundaryCondition
    vertices: List[Point3D]
    inner_holes: List[List[Point3D]] = field(default_factory=list)
    sub_surfaces: List[SubSurface] = field(default_factory=list)
    adjacent_surface_uid: Optional[str] = None
    construction: Optional[ConstructionRef] = None
    sun_exposure: bool = True
    wind_exposure: bool = True


@dataclass
class ShadingSurface:
    """External or building-attached solar shading polygon."""

    uid: str
    name: str
    vertices: List[Point3D]
    transmittance: float = 0.0
    is_site_shading: bool = False


@dataclass
class ThermalZone:
    """HVAC-conditioned thermal zone grouping one or more spaces."""

    uid: str
    name: str
    is_conditioned: bool = True
    heating_setpoint_c: float = 20.0
    cooling_setpoint_c: float = 24.0
    multiplier: int = 1


@dataclass
class BuildingStory:
    """Horizontal building level sharing a base elevation and floor height."""

    uid: str
    name: str
    elevation_m: float = 0.0
    floor_to_floor_height_m: float = 3.2


@dataclass
class Space:
    """Enclosed 3D room volume owning boundary surfaces and zone assignment."""

    uid: str
    name: str
    story_uid: Optional[str] = None
    thermal_zone_uid: Optional[str] = None
    space_type: str = "Office"
    floor_area_m2: float = 0.0
    volume_m3: float = 0.0
    surfaces: List[Surface] = field(default_factory=list)


@dataclass
class BuildingModel:
    """Root aggregate passed to validation routines and export adapters."""

    uid: str
    name: str
    north_axis_deg: float = 0.0
    latitude_deg: float = 0.0
    longitude_deg: float = 0.0
    elevation_m: float = 0.0
    schema_version: str = "1.0.0"
    stories: List[BuildingStory] = field(default_factory=list)
    thermal_zones: List[ThermalZone] = field(default_factory=list)
    spaces: List[Space] = field(default_factory=list)
    shading_surfaces: List[ShadingSurface] = field(default_factory=list)
    metadata: Dict[str, str] = field(default_factory=dict)

    def find_zone(self, zone_uid: Optional[str]) -> Optional[ThermalZone]:
        """Look up a thermal zone by unique identifier.

        Args:
            zone_uid: Target thermal zone identifier, or \`\`None\`\`.

        Returns:
            Matching \`\`ThermalZone\`\` instance or \`\`None\`\` if absent.
        """
        if not zone_uid:
            return None
        for zone in self.thermal_zones:
            if zone.uid == zone_uid:
                return zone
        return None
`,
  },
  {
    path: 'core/geometry_utils.py',
    name: 'core/geometry_utils.py',
    layer: 'core',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary:
      'Pure-Python 3D polygon geometry math: normals, area, centroid, tilt, azimuth, planarity, and colinear pruning.',
    architectureNote:
      'Uses only Python math so unit tests verify outward normal orientation, tilt classification, and planarity tolerances without starting FreeCAD Part/OpenCASCADE.',
    sketchupAdaptation:
      'SketchUp faces expose built-in Geom::Vector3d helpers tied to inches internally. FreeCAD uses millimeters in B-Rep; this module operates strictly in SI meters after unit conversion at the bridge boundary.',
    imports: ['core/models.py'],
    content: `"""Pure-Python 3D planar geometry utilities for thermal surface analysis.

All functions assume right-handed Z-up coordinates in meters and follow
the counter-clockwise (CCW) outward vertex winding convention expected by
EnergyPlus and OpenStudio.
"""

from __future__ import annotations

import math
from typing import List, Sequence, Tuple

from core.models import Point3D, SurfaceType

Vector3D = Tuple[float, float, float]


def subtract(a: Point3D, b: Point3D) -> Vector3D:
    """Return vector \`\`a - b\`\`."""
    return (a[0] - b[0], a[1] - b[1], a[2] - b[2])


def cross(u: Vector3D, v: Vector3D) -> Vector3D:
    """Return the 3D cross product \`\`u x v\`\`."""
    return (
        u[1] * v[2] - u[2] * v[1],
        u[2] * v[0] - u[0] * v[2],
        u[0] * v[1] - u[1] * v[0],
    )


def dot(u: Vector3D, v: Vector3D) -> float:
    """Return the scalar dot product \`\`u . v\`\`."""
    return u[0] * v[0] + u[1] * v[1] + u[2] * v[2]


def magnitude(v: Vector3D) -> float:
    """Return the Euclidean length of vector \`\`v\`\`."""
    return math.sqrt(dot(v, v))


def normalize(v: Vector3D, tol: float = 1e-9) -> Vector3D:
    """Return a unit vector parallel to \`\`v\`\`.

    Raises:
        ValueError: If vector magnitude is below \`\`tol\`\`.
    """
    length = magnitude(v)
    if length < tol:
        raise ValueError("Cannot normalize a zero-length vector.")
    return (v[0] / length, v[1] / length, v[2] / length)


def newell_normal(vertices: Sequence[Point3D]) -> Vector3D:
    """Compute a robust unit normal for a 3D polygon using Newell's method.

    Args:
        vertices: Ordered polygon vertices (minimum three points).

    Returns:
        Normalized outward normal vector assuming CCW winding.

    Raises:
        ValueError: If fewer than three vertices or degenerate polygon.
    """
    if len(vertices) < 3:
        raise ValueError("Polygon must contain at least 3 vertices.")

    nx = ny = nz = 0.0
    count = len(vertices)
    for idx in range(count):
        curr = vertices[idx]
        nxt = vertices[(idx + 1) % count]
        nx += (curr[1] - nxt[1]) * (curr[2] + nxt[2])
        ny += (curr[2] - nxt[2]) * (curr[0] + nxt[0])
        nz += (curr[0] - nxt[0]) * (curr[1] + nxt[1])
    return normalize((nx, ny, nz))


def polygon_area(vertices: Sequence[Point3D]) -> float:
    """Compute unsigned area of a planar 3D polygon in square meters.

    Args:
        vertices: Ordered polygon vertices.

    Returns:
        Surface area in square meters. Returns \`\`0.0\`\` for fewer than 3 points.
    """
    if len(vertices) < 3:
        return 0.0

    total = [0.0, 0.0, 0.0]
    origin = vertices[0]
    for idx in range(1, len(vertices) - 1):
        edge1 = subtract(vertices[idx], origin)
        edge2 = subtract(vertices[idx + 1], origin)
        c = cross(edge1, edge2)
        total[0] += c[0]
        total[1] += c[1]
        total[2] += c[2]
    return 0.5 * magnitude((total[0], total[1], total[2]))


def polygon_centroid(vertices: Sequence[Point3D]) -> Point3D:
    """Compute the arithmetic vertex centroid of a polygon.

    Raises:
        ValueError: If \`\`vertices\`\` is empty.
    """
    if not vertices:
        raise ValueError("Cannot compute centroid of an empty vertex sequence.")
    n = float(len(vertices))
    return (
        sum(p[0] for p in vertices) / n,
        sum(p[1] for p in vertices) / n,
        sum(p[2] for p in vertices) / n,
    )


def surface_tilt_deg(normal: Vector3D) -> float:
    """Compute surface tilt angle from the positive Z axis in degrees.

    Returns \`\`0.0\`\` for upward horizontal roofs, \`\`90.0\`\` for vertical walls,
    and \`\`180.0\`\` for downward horizontal floors.
    """
    unit = normalize(normal)
    clamped_z = max(-1.0, min(1.0, unit[2]))
    return math.degrees(math.acos(clamped_z))


def surface_azimuth_deg(normal: Vector3D, north_axis_deg: float = 0.0) -> float:
    """Compute clockwise azimuth from true north in degrees \`\`[0, 360)\`\`."""
    unit = normalize(normal)
    if math.hypot(unit[0], unit[1]) < 1e-6:
        return 0.0
    raw = math.degrees(math.atan2(unit[0], unit[1]))
    return (raw - north_axis_deg) % 360.0


def classify_surface_type(normal: Vector3D) -> SurfaceType:
    """Infer BEM surface type from outward normal tilt angle."""
    tilt = surface_tilt_deg(normal)
    if tilt <= 45.0:
        return SurfaceType.ROOF_CEILING
    if tilt >= 135.0:
        return SurfaceType.FLOOR
    return SurfaceType.WALL


def is_planar(vertices: Sequence[Point3D], tol_m: float = 1e-3) -> bool:
    """Verify whether all vertices lie within \`\`tol_m\`\` of the Newell plane."""
    if len(vertices) <= 3:
        return True
    try:
        normal = newell_normal(vertices)
    except ValueError:
        return False
    origin = vertices[0]
    return all(abs(dot(subtract(p, origin), normal)) <= tol_m for p in vertices[1:])


def remove_colinear_vertices(
    vertices: Sequence[Point3D], angle_tol_deg: float = 0.5
) -> List[Point3D]:
    """Strip redundant colinear points produced by B-Rep seam edges."""
    if len(vertices) <= 3:
        return list(vertices)

    cos_limit = math.cos(math.radians(angle_tol_deg))
    cleaned: List[Point3D] = []
    count = len(vertices)
    for idx in range(count):
        prev_pt = vertices[(idx - 1) % count]
        curr_pt = vertices[idx]
        next_pt = vertices[(idx + 1) % count]
        v1 = subtract(curr_pt, prev_pt)
        v2 = subtract(next_pt, curr_pt)
        if magnitude(v1) < 1e-6 or magnitude(v2) < 1e-6:
            continue
        if dot(normalize(v1), normalize(v2)) > cos_limit:
            continue
        cleaned.append(curr_pt)
    return cleaned if len(cleaned) >= 3 else list(vertices)
`,
  },
  {
    path: 'core/validation.py',
    name: 'core/validation.py',
    layer: 'core',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary:
      'Pure-Python thermal model validator catching degenerate faces, non-planar loops, missing zones, and orientation defects.',
    architectureNote:
      'Decouples quality checks from both GUI dialogs and exporters. Exporters can run validate_building_model() pre-flight or accept user-approved warnings.',
    imports: ['core/models.py', 'core/geometry_utils.py'],
    content: `"""Pre-export validation rules for OpenStudioBEM domain models."""

from __future__ import annotations

from dataclasses import dataclass
from enum import Enum
from typing import List, Set

from core.geometry_utils import is_planar, newell_normal, polygon_area
from core.models import BoundaryCondition, BuildingModel, Surface


class IssueSeverity(str, Enum):
    """Severity level reported by model validation rules."""

    ERROR = "error"
    WARNING = "warning"
    INFO = "info"


@dataclass(frozen=True)
class ValidationIssue:
    """Single actionable diagnostic referencing a domain entity."""

    code: str
    severity: IssueSeverity
    entity_uid: str
    message: str


MIN_SURFACE_AREA_M2 = 0.01
PLANARITY_TOLERANCE_M = 0.005


def _validate_surface(surface: Surface, seen_uids: Set[str]) -> List[ValidationIssue]:
    issues: List[ValidationIssue] = []

    if surface.uid in seen_uids:
        issues.append(
            ValidationIssue(
                code="DUP_UID",
                severity=IssueSeverity.ERROR,
                entity_uid=surface.uid,
                message=f"Duplicate surface UID detected for '{surface.name}'.",
            )
        )
    seen_uids.add(surface.uid)

    area = polygon_area(surface.vertices)
    if area < MIN_SURFACE_AREA_M2:
        issues.append(
            ValidationIssue(
                code="DEGENERATE_AREA",
                severity=IssueSeverity.ERROR,
                entity_uid=surface.uid,
                message=(
                    f"Surface '{surface.name}' area ({area:.4f} m^2) is below "
                    f"minimum threshold ({MIN_SURFACE_AREA_M2} m^2)."
                ),
            )
        )

    if not is_planar(surface.vertices, tol_m=PLANARITY_TOLERANCE_M):
        issues.append(
            ValidationIssue(
                code="NON_PLANAR",
                severity=IssueSeverity.ERROR,
                entity_uid=surface.uid,
                message=f"Surface '{surface.name}' exceeds {PLANARITY_TOLERANCE_M * 1000:.1f} mm planarity tolerance.",
            )
        )
    else:
        try:
            newell_normal(surface.vertices)
        except ValueError:
            issues.append(
                ValidationIssue(
                    code="INVALID_NORMAL",
                    severity=IssueSeverity.ERROR,
                    entity_uid=surface.uid,
                    message=f"Surface '{surface.name}' has an undefined normal vector.",
                )
            )

    if (
        surface.boundary_condition == BoundaryCondition.SURFACE
        and not surface.adjacent_surface_uid
    ):
        issues.append(
            ValidationIssue(
                code="UNMATCHED_BOUNDARY",
                severity=IssueSeverity.WARNING,
                entity_uid=surface.uid,
                message=f"Interior surface '{surface.name}' lacks an adjacent surface match.",
            )
        )

    for sub in surface.sub_surfaces:
        sub_area = polygon_area(sub.vertices)
        if sub_area >= area and area > 0:
            issues.append(
                ValidationIssue(
                    code="SUBSURFACE_OVERFLOW",
                    severity=IssueSeverity.ERROR,
                    entity_uid=sub.uid,
                    message=(
                        f"Opening '{sub.name}' area ({sub_area:.2f} m^2) is not "
                        f"smaller than host surface '{surface.name}' ({area:.2f} m^2)."
                    ),
                )
            )

    return issues


def validate_building_model(model: BuildingModel) -> List[ValidationIssue]:
    """Validate structural and geometric integrity before exporting.

    Args:
        model: Root \`\`BuildingModel\`\` aggregate to inspect.

    Returns:
        Ordered list of \`\`ValidationIssue\`\` diagnostics.
    """
    issues: List[ValidationIssue] = []
    seen_uids: Set[str] = set()
    assigned_zones: Set[str] = set()

    if not model.spaces:
        issues.append(
            ValidationIssue(
                code="EMPTY_MODEL",
                severity=IssueSeverity.WARNING,
                entity_uid=model.uid,
                message="Building model contains no thermal spaces.",
            )
        )

    for space in model.spaces:
        if not space.thermal_zone_uid:
            issues.append(
                ValidationIssue(
                    code="UNZONED_SPACE",
                    severity=IssueSeverity.WARNING,
                    entity_uid=space.uid,
                    message=f"Space '{space.name}' is not assigned to any thermal zone.",
                )
            )
        else:
            assigned_zones.add(space.thermal_zone_uid)

        if not space.surfaces:
            issues.append(
                ValidationIssue(
                    code="SPACE_NO_SURFACES",
                    severity=IssueSeverity.ERROR,
                    entity_uid=space.uid,
                    message=f"Space '{space.name}' has no boundary surfaces.",
                )
            )

        for surface in space.surfaces:
            issues.extend(_validate_surface(surface, seen_uids))

    for zone in model.thermal_zones:
        if zone.uid not in assigned_zones:
            issues.append(
                ValidationIssue(
                    code="EMPTY_ZONE",
                    severity=IssueSeverity.INFO,
                    entity_uid=zone.uid,
                    message=f"Thermal zone '{zone.name}' has no assigned spaces.",
                )
            )

    return issues


def has_blocking_errors(issues: List[ValidationIssue]) -> bool:
    """Return \`\`True\`\` if any diagnostic carries \`\`ERROR\`\` severity."""
    return any(issue.severity == IssueSeverity.ERROR for issue in issues)
`,
  },
  {
    path: 'core/ports.py',
    name: 'core/ports.py',
    layer: 'core',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary:
      'Protocol interface defining dependency-inverted export adapter contracts.',
    architectureNote:
      'Applying Ports & Adapters allows the GUI export dialog and tests to swap JSON, gbXML, or OpenStudio CLI exporters uniformly without conditional branching across the codebase.',
    imports: ['core/models.py'],
    content: `"""Abstract port definitions for pluggable BEM export adapters."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Protocol, runtime_checkable

from core.models import BuildingModel


class ExportError(RuntimeError):
    """Raised when an export adapter fails to serialize or invoke a backend."""


@dataclass(frozen=True)
class ExportResult:
    """Outcome returned after exporting a \`\`BuildingModel\`\`."""

    schema_id: str
    output_path: Path
    bytes_written: int
    notes: str = ""


@runtime_checkable
class ModelExporter(Protocol):
    """Contract implemented by all schema/format export adapters."""

    schema_id: str
    file_extension: str

    def serialize(self, model: BuildingModel) -> str:
        """Convert a validated \`\`BuildingModel\`\` into target text content.

        Args:
            model: Canonical building domain model.

        Returns:
            Serialized payload encoded as UTF-8 text.
        """

    def export(self, model: BuildingModel, destination: Path) -> ExportResult:
        """Write serialized output to \`\`destination\`\` and report metadata.

        Args:
            model: Canonical building domain model.
            destination: Target file path on disk.

        Returns:
            \`\`ExportResult\`\` describing the written artifact.

        Raises:
            ExportError: If file I/O or external CLI conversion fails.
        """
`,
  },
];
