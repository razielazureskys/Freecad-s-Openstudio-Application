import {WorkbenchFile} from '../types/workbench';

export const WORKBENCH_FILES_GUI_AND_TESTS: WorkbenchFile[] = [
  {
    path: 'gui/__init__.py',
    name: '__init__.py',
    layer: 'gui',
    language: 'python',
    runtime: 'FreeCAD GUI',
    summary: 'GUI package housing Qt compatibility helpers, GuiCommand definitions, and dialogs.',
    architectureNote:
      'Everything importing FreeCADGui or PySide lives exclusively inside gui/. Headless workflows never touch this package.',
    imports: ['gui/qt_compat.py', 'gui/commands.py', 'gui/dialogs.py'],
    content: `"""Graphical user interface package for the OpenStudioBEM workbench."""
`,
  },
  {
    path: 'gui/qt_compat.py',
    name: 'qt_compat.py',
    layer: 'gui',
    language: 'python',
    runtime: 'FreeCAD GUI',
    summary: 'Thin PySide6 / PySide2 compatibility shim supporting FreeCAD 0.21 through 1.0+.',
    architectureNote:
      'FreeCAD 1.0 transitioned toward PySide6/Qt6 while older LTS builds ship PySide2/Qt5. Isolating this import in one shim avoids version checks scattered across dialogs.',
    imports: [],
    content: `"""Compatibility shim unifying PySide6 (FreeCAD 1.0+) and PySide2 (0.21)."""

from __future__ import annotations

try:
    from PySide6 import QtCore, QtWidgets  # type: ignore[import-not-found]
    QT_BINDING = "PySide6"
except ImportError:
    from PySide2 import QtCore, QtWidgets  # type: ignore[import-not-found]
    QT_BINDING = "PySide2"

__all__ = ["QT_BINDING", "QtCore", "QtWidgets"]
`,
  },
  {
    path: 'gui/commands.py',
    name: 'commands.py',
    layer: 'gui',
    language: 'python',
    runtime: 'FreeCAD GUI',
    summary:
      'FreeCAD GuiCommand definitions for stories, spaces, thermal zones, shading, validation, and export.',
    architectureNote:
      'Each command class is focused on one user action, delegates domain extraction to freecad_bridge, and opens minimal PySide dialogs when user parameters are needed.',
    sketchupAdaptation:
      'Maps OpenStudio SketchUp toolbar commands (New Space, New Zone, Inspector, Export OSM) onto FreeCAD Gui.addCommand() entries with IsActive() selection guards.',
    imports: [
      'adapters/__init__.py',
      'core/validation.py',
      'freecad_bridge/brep_mapper.py',
      'freecad_bridge/feature_proxies.py',
      'gui/dialogs.py',
    ],
    content: `"""FreeCAD \`\`GuiCommand\`\` classes exposed on OpenStudioBEM toolbars and menus."""

from __future__ import annotations

import os
import uuid
from pathlib import Path

import FreeCAD
import FreeCADGui

from adapters import get_exporter
from core.validation import validate_building_model
from freecad_bridge.brep_mapper import extract_building_model
from freecad_bridge.feature_proxies import (
    BemViewProvider,
    BuildingStoryProxy,
    ShadingSurfaceProxy,
    SpaceProxy,
    ThermalZoneProxy,
)
from gui.dialogs import ExportModelDialog, ValidationReportDialog

_ICON_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    "resources",
    "icons",
)


def _new_uid(prefix: str) -> str:
    return f"{prefix}-{str(uuid.uuid4())[:6]}"


def _active_doc() -> FreeCAD.Document:
    return FreeCAD.ActiveDocument or FreeCAD.newDocument("BEM_Project")


class NewStoryCommand:
    """Create a parametric \`\`BuildingStory\`\` document object."""

    def GetResources(self) -> dict[str, str]:
        return {
            "Pixmap": os.path.join(_ICON_DIR, "story.svg"),
            "MenuText": "New Building Story",
            "ToolTip": "Create a BuildingStory level with base elevation and height.",
        }

    def IsActive(self) -> bool:
        return True

    def Activated(self) -> None:
        doc = _active_doc()
        obj = doc.addObject("App::FeaturePython", "BuildingStory")
        BuildingStoryProxy(obj)
        obj.BemUid = _new_uid("story")
        doc.recompute()


class CreateZoneCommand:
    """Create a parametric \`\`ThermalZone\`\` object."""

    def GetResources(self) -> dict[str, str]:
        return {
            "Pixmap": os.path.join(_ICON_DIR, "zone.svg"),
            "MenuText": "New Thermal Zone",
            "ToolTip": "Create an HVAC ThermalZone with heating and cooling setpoints.",
        }

    def IsActive(self) -> bool:
        return True

    def Activated(self) -> None:
        doc = _active_doc()
        obj = doc.addObject("App::FeaturePython", "ThermalZone")
        ThermalZoneProxy(obj)
        obj.BemUid = _new_uid("zone")
        doc.recompute()


class CreateSpaceCommand:
    """Wrap the selected FreeCAD B-Rep solid as a BEM \`\`Space\`\`."""

    def GetResources(self) -> dict[str, str]:
        return {
            "Pixmap": os.path.join(_ICON_DIR, "space.svg"),
            "MenuText": "Create Space from Solid",
            "ToolTip": "Convert selected Part solid into a thermal Space proxy.",
        }

    def IsActive(self) -> bool:
        return FreeCAD.ActiveDocument is not None and len(FreeCADGui.Selection.getSelection()) > 0

    def Activated(self) -> None:
        doc = _active_doc()
        for sel in FreeCADGui.Selection.getSelection():
            if not hasattr(sel, "Shape"):
                continue
            obj = doc.addObject("Part::FeaturePython", f"Space_{sel.Name}")
            SpaceProxy(obj)
            obj.BemUid = _new_uid("space")
            obj.SourceSolid = sel
            BemViewProvider(obj.ViewObject, color_rgb=(0.24, 0.56, 0.88), transparency=45)
        doc.recompute()


class MarkShadingCommand:
    """Tag selected planar face or object as a solar \`\`ShadingSurface\`\`."""

    def GetResources(self) -> dict[str, str]:
        return {
            "Pixmap": os.path.join(_ICON_DIR, "shading.svg"),
            "MenuText": "Mark Shading Surface",
            "ToolTip": "Designate selected geometry as external or site solar shading.",
        }

    def IsActive(self) -> bool:
        return FreeCAD.ActiveDocument is not None and len(FreeCADGui.Selection.getSelection()) > 0

    def Activated(self) -> None:
        doc = _active_doc()
        for sel in FreeCADGui.Selection.getSelection():
            obj = doc.addObject("Part::FeaturePython", f"Shading_{sel.Name}")
            ShadingSurfaceProxy(obj)
            obj.BemUid = _new_uid("shade")
            obj.SourceShape = sel
            BemViewProvider(obj.ViewObject, color_rgb=(0.45, 0.38, 0.65), transparency=20)
        doc.recompute()


class InspectSurfaceCommand:
    """Print extracted domain surface count and area for the active document."""

    def GetResources(self) -> dict[str, str]:
        return {
            "Pixmap": os.path.join(_ICON_DIR, "inspect.svg"),
            "MenuText": "Inspect Thermal Envelope",
            "ToolTip": "Inspect extracted SI-meter surfaces in the FreeCAD console.",
        }

    def IsActive(self) -> bool:
        return FreeCAD.ActiveDocument is not None

    def Activated(self) -> None:
        model = extract_building_model(FreeCAD.ActiveDocument)
        total_surfaces = sum(len(sp.surfaces) for sp in model.spaces)
        FreeCAD.Console.PrintMessage(
            f"[OpenStudioBEM] Spaces: {len(model.spaces)} | "
            f"Zones: {len(model.thermal_zones)} | "
            f"Surfaces: {total_surfaces}\\n"
        )


class ValidateModelCommand:
    """Run pure-Python validation checks and show diagnostics dialog."""

    def GetResources(self) -> dict[str, str]:
        return {
            "Pixmap": os.path.join(_ICON_DIR, "validate.svg"),
            "MenuText": "Validate BEM Model",
            "ToolTip": "Verify planarity, area thresholds, normals, and zone links.",
        }

    def IsActive(self) -> bool:
        return FreeCAD.ActiveDocument is not None

    def Activated(self) -> None:
        model = extract_building_model(FreeCAD.ActiveDocument)
        issues = validate_building_model(model)
        dialog = ValidationReportDialog(issues, parent=FreeCADGui.getMainWindow())
        dialog.exec()


class ExportModelCommand:
    """Open schema selector dialog and invoke the chosen export adapter."""

    def GetResources(self) -> dict[str, str]:
        return {
            "Pixmap": os.path.join(_ICON_DIR, "export.svg"),
            "MenuText": "Export BEM Model",
            "ToolTip": "Export active model to JSON, gbXML 7.03, or OpenStudio CLI bundle.",
        }

    def IsActive(self) -> bool:
        return FreeCAD.ActiveDocument is not None

    def Activated(self) -> None:
        dialog = ExportModelDialog(parent=FreeCADGui.getMainWindow())
        if not dialog.exec():
            return
        schema_id, output_path = dialog.selected_options()
        model = extract_building_model(FreeCAD.ActiveDocument)
        exporter = get_exporter(schema_id)
        result = exporter.export(model, Path(output_path))
        FreeCAD.Console.PrintMessage(
            f"[OpenStudioBEM] Exported {result.schema_id} -> "
            f"{result.output_path} ({result.bytes_written} bytes).\\n"
        )


def register_commands() -> None:
    """Register all workbench commands with \`\`FreeCADGui\`\`."""
    FreeCADGui.addCommand("OpenStudioBEM_NewStory", NewStoryCommand())
    FreeCADGui.addCommand("OpenStudioBEM_CreateZone", CreateZoneCommand())
    FreeCADGui.addCommand("OpenStudioBEM_CreateSpace", CreateSpaceCommand())
    FreeCADGui.addCommand("OpenStudioBEM_MarkShading", MarkShadingCommand())
    FreeCADGui.addCommand("OpenStudioBEM_InspectSurface", InspectSurfaceCommand())
    FreeCADGui.addCommand("OpenStudioBEM_ValidateModel", ValidateModelCommand())
    FreeCADGui.addCommand("OpenStudioBEM_ExportModel", ExportModelCommand())
`,
  },
  {
    path: 'gui/dialogs.py',
    name: 'dialogs.py',
    layer: 'gui',
    language: 'python',
    runtime: 'FreeCAD GUI',
    summary:
      'Focused PySide dialogs for selecting export schemas/destinations and reviewing model validation diagnostics.',
    architectureNote:
      'Thin UI layer containing zero domain geometry or serialization logic; reads plain ValidationIssue records and returns user selections as tuples.',
    imports: ['core/validation.py', 'gui/qt_compat.py'],
    content: `"""Minimal PySide dialogs for OpenStudioBEM validation and export."""

from __future__ import annotations

from typing import List, Tuple

from core.validation import ValidationIssue
from gui.qt_compat import QtWidgets


class ValidationReportDialog(QtWidgets.QDialog):
    """Tabular report presenting pre-export \`\`ValidationIssue\`\` items."""

    def __init__(self, issues: List[ValidationIssue], parent=None) -> None:
        super().__init__(parent)
        self.setWindowTitle("OpenStudioBEM — Validation Report")
        self.resize(620, 360)

        layout = QtWidgets.QVBoxLayout(self)
        table = QtWidgets.QTableWidget(len(issues), 4, self)
        table.setHorizontalHeaderLabels(["Severity", "Code", "Entity", "Message"])
        table.horizontalHeader().setStretchLastSection(True)
        for row, issue in enumerate(issues):
            table.setItem(row, 0, QtWidgets.QTableWidgetItem(issue.severity.value.upper()))
            table.setItem(row, 1, QtWidgets.QTableWidgetItem(issue.code))
            table.setItem(row, 2, QtWidgets.QTableWidgetItem(issue.entity_uid))
            table.setItem(row, 3, QtWidgets.QTableWidgetItem(issue.message))
        layout.addWidget(table)

        close_btn = QtWidgets.QPushButton("Close", self)
        close_btn.clicked.connect(self.accept)
        layout.addWidget(close_btn)


class ExportModelDialog(QtWidgets.QDialog):
    """Dialog allowing the user to pick an export schema and output path."""

    _SCHEMAS = [
        ("Intermediate JSON (.bem.json)", "json"),
        ("gbXML 7.03 Exchange (.xml)", "gbxml"),
        ("OpenStudio CLI Script (.rb)", "openstudio_cli"),
    ]

    def __init__(self, parent=None) -> None:
        super().__init__(parent)
        self.setWindowTitle("OpenStudioBEM — Export Model")
        self.resize(460, 180)

        layout = QtWidgets.QFormLayout(self)
        self._schema_combo = QtWidgets.QComboBox(self)
        for label, key in self._SCHEMAS:
            self._schema_combo.addItem(label, key)
        layout.addRow("Export Schema:", self._schema_combo)

        path_row = QtWidgets.QHBoxLayout()
        self._path_edit = QtWidgets.QLineEdit(self)
        browse_btn = QtWidgets.QPushButton("Browse...", self)
        browse_btn.clicked.connect(self._choose_destination)
        path_row.addWidget(self._path_edit)
        path_row.addWidget(browse_btn)
        layout.addRow("Output File:", path_row)

        buttons = QtWidgets.QDialogButtonBox(
            QtWidgets.QDialogButtonBox.Ok | QtWidgets.QDialogButtonBox.Cancel, self
        )
        buttons.accepted.connect(self.accept)
        buttons.rejected.connect(self.reject)
        layout.addRow(buttons)

    def _choose_destination(self) -> None:
        target, _ = QtWidgets.QFileDialog.getSaveFileName(self, "Select Export Destination")
        if target:
            self._path_edit.setText(target)

    def selected_options(self) -> Tuple[str, str]:
        """Return \`\`(schema_id, output_path)\`\` chosen by the user."""
        return (str(self._schema_combo.currentData()), self._path_edit.text().strip())
`,
  },
  {
    path: 'resources/icons/workbench_logo.svg',
    name: 'workbench_logo.svg',
    layer: 'resources',
    language: 'svg',
    runtime: 'Asset',
    summary: 'Primary isometric cube SVG icon displayed in FreeCAD workbench selector.',
    architectureNote: 'Vector SVG ensures crisp DPI scaling across Linux, macOS, and Windows toolbars.',
    imports: [],
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <polygon points="32,6 56,20 32,34 8,20" fill="#2563EB" stroke="#0F172A" stroke-width="2" />
  <polygon points="8,20 32,34 32,58 8,44" fill="#1D4ED8" stroke="#0F172A" stroke-width="2" />
  <polygon points="32,34 56,20 56,44 32,58" fill="#60A5FA" stroke="#0F172A" stroke-width="2" />
  <polygon points="38,37 50,30 50,40 38,47" fill="#E0F2FE" stroke="#0F172A" stroke-width="1.5" />
</svg>
`,
  },
  {
    path: 'resources/icons/story.svg',
    name: 'story.svg',
    layer: 'resources',
    language: 'svg',
    runtime: 'Asset',
    summary: 'Toolbar icon for New Building Story command.',
    architectureNote: 'Minimal geometric SVG matching FreeCAD toolbar icon sizing conventions (64x64 viewBox).',
    imports: [],
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <polygon points="32,12 56,24 32,36 8,24" fill="#93C5FD" stroke="#0F172A" stroke-width="2"/>
  <polygon points="32,26 56,38 32,50 8,38" fill="#3B82F6" stroke="#0F172A" stroke-width="2"/>
</svg>
`,
  },
  {
    path: 'resources/icons/space.svg',
    name: 'space.svg',
    layer: 'resources',
    language: 'svg',
    runtime: 'Asset',
    summary: 'Toolbar icon for Create Space from Solid command.',
    architectureNote: 'Uses blue envelope accent to stay visually consistent with Coin3D space transparency.',
    imports: [],
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <polygon points="32,8 54,21 32,34 10,21" fill="#BFDBFE" stroke="#0F172A" stroke-width="2"/>
  <polygon points="10,21 32,34 32,56 10,43" fill="#2563EB" stroke="#0F172A" stroke-width="2"/>
  <polygon points="32,34 54,21 54,43 32,56" fill="#60A5FA" stroke="#0F172A" stroke-width="2"/>
</svg>
`,
  },
  {
    path: 'resources/icons/zone.svg',
    name: 'zone.svg',
    layer: 'resources',
    language: 'svg',
    runtime: 'Asset',
    summary: 'Toolbar icon for New Thermal Zone command.',
    architectureNote: 'Represents conditioned thermal zoning with balanced warm/cool indicators.',
    imports: [],
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="10" y="12" width="44" height="40" rx="4" fill="#F1F5F9" stroke="#0F172A" stroke-width="2.5"/>
  <rect x="18" y="20" width="12" height="24" rx="2" fill="#EF4444"/>
  <rect x="34" y="20" width="12" height="24" rx="2" fill="#2563EB"/>
</svg>
`,
  },
  {
    path: 'resources/icons/shading.svg',
    name: 'shading.svg',
    layer: 'resources',
    language: 'svg',
    runtime: 'Asset',
    summary: 'Toolbar icon for Mark Shading Surface command.',
    architectureNote: 'Distinct slate-violet palette differentiates shading surfaces from conditioned spaces.',
    imports: [],
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <polygon points="10,26 54,14 54,28 10,40" fill="#6366F1" stroke="#0F172A" stroke-width="2"/>
  <polygon points="10,40 54,28 54,48 10,54" fill="#CBD5E1" stroke="#0F172A" stroke-width="1.5" stroke-dasharray="4 3"/>
</svg>
`,
  },
  {
    path: 'resources/icons/export.svg',
    name: 'export.svg',
    layer: 'resources',
    language: 'svg',
    runtime: 'Asset',
    summary: 'Toolbar icon for Export BEM Model command.',
    architectureNote: 'Clean directional export arrow inside a neutral document frame.',
    imports: [],
    content: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect x="12" y="10" width="28" height="44" rx="3" fill="#E2E8F0" stroke="#0F172A" stroke-width="2"/>
  <path d="M30 32h22m0 0-8-8m8 8-8 8" fill="none" stroke="#1D4ED8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
</svg>
`,
  },
  {
    path: 'tests/__init__.py',
    name: '__init__.py',
    layer: 'tests',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary: 'Standard-library unittest suite decoupled from FreeCAD GUI.',
    architectureNote: 'Runs in milliseconds inside any CPython 3.10+ environment or GitHub Actions CI job.',
    imports: [],
    content: `"""Decoupled unit test suite for OpenStudioBEM core and export adapters."""
`,
  },
  {
    path: 'tests/test_geometry_utils.py',
    name: 'test_geometry_utils.py',
    layer: 'tests',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary: 'Unit tests verifying Newell normals, polygon area, tilt, azimuth, planarity, and colinear pruning.',
    architectureNote: 'Exercises pure mathematical invariants completely independent of FreeCAD/OpenCASCADE.',
    imports: ['core/geometry_utils.py', 'core/models.py'],
    content: `"""Unit tests for \`\`core.geometry_utils\`\` without FreeCAD dependencies."""

from __future__ import annotations

import unittest

from core.geometry_utils import (
    classify_surface_type,
    is_planar,
    newell_normal,
    polygon_area,
    remove_colinear_vertices,
    surface_azimuth_deg,
    surface_tilt_deg,
)
from core.models import SurfaceType


class TestGeometryUtils(unittest.TestCase):
    """Validate 3D planar geometry math under right-handed Z-up conventions."""

    def test_horizontal_roof_area_and_normal(self) -> None:
        roof = [(0.0, 0.0, 3.0), (10.0, 0.0, 3.0), (10.0, 6.0, 3.0), (0.0, 6.0, 3.0)]
        self.assertAlmostEqual(polygon_area(roof), 60.0, places=6)
        normal = newell_normal(roof)
        self.assertAlmostEqual(normal[2], 1.0, places=6)
        self.assertAlmostEqual(surface_tilt_deg(normal), 0.0, places=5)
        self.assertEqual(classify_surface_type(normal), SurfaceType.ROOF_CEILING)

    def test_south_facing_wall_azimuth(self) -> None:
        south_wall = [(0.0, 0.0, 0.0), (5.0, 0.0, 0.0), (5.0, 0.0, 3.0), (0.0, 0.0, 3.0)]
        normal = newell_normal(south_wall)
        self.assertAlmostEqual(surface_tilt_deg(normal), 90.0, places=5)
        self.assertAlmostEqual(surface_azimuth_deg(normal), 180.0, places=5)
        self.assertEqual(classify_surface_type(normal), SurfaceType.WALL)

    def test_non_planar_detection(self) -> None:
        warped = [(0.0, 0.0, 0.0), (4.0, 0.0, 0.0), (4.0, 4.0, 0.05), (0.0, 4.0, 0.0)]
        self.assertFalse(is_planar(warped, tol_m=0.005))

    def test_colinear_seam_vertex_removal(self) -> None:
        pts = [
            (0.0, 0.0, 0.0),
            (2.5, 0.0, 0.0),
            (5.0, 0.0, 0.0),
            (5.0, 3.0, 0.0),
            (0.0, 3.0, 0.0),
        ]
        cleaned = remove_colinear_vertices(pts)
        self.assertEqual(len(cleaned), 4)


if __name__ == "__main__":
    unittest.main()
`,
  },
  {
    path: 'tests/test_validation.py',
    name: 'test_validation.py',
    layer: 'tests',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary: 'Unit tests verifying error and warning diagnostics on malformed BuildingModel fixtures.',
    architectureNote: 'Confirms pre-export rules catch degenerate surfaces, unzoned spaces, and oversized openings before emitting files.',
    imports: ['core/models.py', 'core/validation.py'],
    content: `"""Unit tests for pre-export validation rules in \`\`core.validation\`\`."""

from __future__ import annotations

import unittest

from core.models import (
    BoundaryCondition,
    BuildingModel,
    Space,
    SubSurface,
    SubSurfaceType,
    Surface,
    SurfaceType,
)
from core.validation import IssueSeverity, has_blocking_errors, validate_building_model


class TestValidation(unittest.TestCase):
    """Ensure model integrity checks report expected severities."""

    def test_unzoned_space_emits_warning(self) -> None:
        model = BuildingModel(
            uid="m1",
            name="Test Building",
            spaces=[
                Space(
                    uid="sp1",
                    name="Room 1",
                    surfaces=[
                        Surface(
                            uid="s1",
                            name="Floor 1",
                            surface_type=SurfaceType.FLOOR,
                            boundary_condition=BoundaryCondition.GROUND,
                            vertices=[(0.0, 0.0, 0.0), (0.0, 4.0, 0.0), (4.0, 4.0, 0.0), (4.0, 0.0, 0.0)],
                        )
                    ],
                )
            ],
        )
        issues = validate_building_model(model)
        codes = {i.code for i in issues}
        self.assertIn("UNZONED_SPACE", codes)
        self.assertFalse(has_blocking_errors(issues))

    def test_subsurface_overflow_blocks_export(self) -> None:
        wall = Surface(
            uid="w1",
            name="Wall 1",
            surface_type=SurfaceType.WALL,
            boundary_condition=BoundaryCondition.OUTDOORS,
            vertices=[(0.0, 0.0, 0.0), (4.0, 0.0, 0.0), (4.0, 0.0, 3.0), (0.0, 0.0, 3.0)],
            sub_surfaces=[
                SubSurface(
                    uid="win1",
                    name="Oversized Window",
                    sub_surface_type=SubSurfaceType.FIXED_WINDOW,
                    vertices=[(0.0, 0.0, 0.0), (5.0, 0.0, 0.0), (5.0, 0.0, 3.0), (0.0, 0.0, 3.0)],
                )
            ],
        )
        model = BuildingModel(uid="m2", name="Bad Opening", spaces=[Space(uid="sp1", name="R1", thermal_zone_uid="z1", surfaces=[wall])])
        issues = validate_building_model(model)
        self.assertTrue(any(i.severity == IssueSeverity.ERROR and i.code == "SUBSURFACE_OVERFLOW" for i in issues))


if __name__ == "__main__":
    unittest.main()
`,
  },
  {
    path: 'tests/test_adapters.py',
    name: 'test_adapters.py',
    layer: 'tests',
    language: 'python',
    runtime: 'Pure Python 3.10+',
    summary: 'Unit tests exercising JSON, gbXML 7.03, and OpenStudio CLI adapters using temporary directories.',
    architectureNote: 'Verifies dependency inversion via ModelExporter protocol and injects a fake runner for OpenStudio CLI invocation.',
    imports: [
      'adapters/__init__.py',
      'adapters/json_adapter.py',
      'adapters/gbxml_adapter.py',
      'adapters/openstudio_cli_adapter.py',
      'core/models.py',
    ],
    content: `"""Unit tests for JSON, gbXML, and OpenStudio CLI export adapters."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from xml.etree import ElementTree as ET

from adapters.gbxml_adapter import GbXmlExporter
from adapters.json_adapter import JsonModelExporter
from adapters.openstudio_cli_adapter import OpenStudioCliExporter
from core.models import (
    BoundaryCondition,
    BuildingModel,
    BuildingStory,
    Space,
    Surface,
    SurfaceType,
    ThermalZone,
)


def _sample_model() -> BuildingModel:
    return BuildingModel(
        uid="bldg01",
        name="Lab Annex",
        stories=[BuildingStory(uid="st1", name="Level 1", elevation_m=0.0, floor_to_floor_height_m=3.2)],
        thermal_zones=[ThermalZone(uid="z1", name="Core Zone")],
        spaces=[
            Space(
                uid="sp1",
                name="Open Office",
                story_uid="st1",
                thermal_zone_uid="z1",
                floor_area_m2=40.0,
                volume_m3=128.0,
                surfaces=[
                    Surface(
                        uid="s1",
                        name="South Wall",
                        surface_type=SurfaceType.WALL,
                        boundary_condition=BoundaryCondition.OUTDOORS,
                        vertices=[(0.0, 0.0, 0.0), (8.0, 0.0, 0.0), (8.0, 0.0, 3.2), (0.0, 0.0, 3.2)],
                    )
                ],
            )
        ],
    )


class TestAdapters(unittest.TestCase):
    """Verify serialization fidelity across all three export adapters."""

    def test_json_roundtrip_structure(self) -> None:
        exporter = JsonModelExporter()
        parsed = json.loads(exporter.serialize(_sample_model()))
        self.assertEqual(parsed["format"], "OpenStudioBEM-Intermediate")
        self.assertEqual(parsed["model"]["name"], "Lab Annex")
        self.assertEqual(parsed["model"]["spaces"][0]["surfaces"][0]["surface_type"], "Wall")

    def test_gbxml_emits_valid_xml(self) -> None:
        exporter = GbXmlExporter()
        xml_text = exporter.serialize(_sample_model())
        root = ET.fromstring(xml_text)
        self.assertTrue(root.tag.endswith("gbXML"))
        self.assertEqual(root.attrib["version"], "7.03")

    def test_openstudio_cli_writes_sidecar_bundle(self) -> None:
        exporter = OpenStudioCliExporter(invoke_cli=False)
        with tempfile.TemporaryDirectory() as tmp:
            target = Path(tmp) / "build_model.rb"
            result = exporter.export(_sample_model(), target)
            self.assertTrue(target.exists())
            self.assertTrue(target.with_suffix(".bem.json").exists())
            self.assertGreater(result.bytes_written, 100)


if __name__ == "__main__":
    unittest.main()
`,
  },
];
