import {ExportSchemaId, SampleBuildingParams} from '../types/workbench';

export interface ComputedEnvelopeMetrics {
  floorAreaM2: number;
  volumeM3: number;
  grossWallAreaM2: number;
  glazingAreaM2: number;
  opaqueWallAreaM2: number;
  windowCount: number;
  envelopeSurfaceCount: number;
  uValueWall: number;
  uValueWindow: number;
  shgcWindow: number;
}

const CONSTRUCTION_PRESETS = {
  ashrae_90_1: {
    label: 'ASHRAE 90.1 Baseline',
    wallU: 0.48,
    roofU: 0.27,
    windowU: 2.1,
    windowShgc: 0.38,
  },
  passive_envelope: {
    label: 'High-Performance Passive',
    wallU: 0.15,
    roofU: 0.12,
    windowU: 0.85,
    windowShgc: 0.46,
  },
  light_commercial: {
    label: 'Light Commercial Steel Frame',
    wallU: 0.65,
    roofU: 0.35,
    windowU: 2.8,
    windowShgc: 0.42,
  },
};

const round = (n: number, places = 3): number => {
  const f = 10 ** places;
  return Math.round(n * f) / f;
};

export function computeEnvelopeMetrics(params: SampleBuildingParams): ComputedEnvelopeMetrics {
  const {lengthM, widthM, heightM, wwrPercent, includeOverhang, constructionPreset} = params;
  const preset = CONSTRUCTION_PRESETS[constructionPreset];
  const floorAreaM2 = lengthM * widthM;
  const volumeM3 = floorAreaM2 * heightM;
  const grossWallAreaM2 = 2 * (lengthM + widthM) * heightM;
  const glazingAreaM2 = grossWallAreaM2 * (wwrPercent / 100);
  const opaqueWallAreaM2 = grossWallAreaM2 - glazingAreaM2;
  const windowCount = wwrPercent > 0 ? 4 : 0;
  const envelopeSurfaceCount = 6 + (includeOverhang ? 1 : 0);

  return {
    floorAreaM2: round(floorAreaM2, 2),
    volumeM3: round(volumeM3, 2),
    grossWallAreaM2: round(grossWallAreaM2, 2),
    glazingAreaM2: round(glazingAreaM2, 2),
    opaqueWallAreaM2: round(opaqueWallAreaM2, 2),
    windowCount,
    envelopeSurfaceCount,
    uValueWall: preset.wallU,
    uValueWindow: preset.windowU,
    shgcWindow: preset.windowShgc,
  };
}

function buildSampleGeometry(params: SampleBuildingParams) {
  const L = round(params.lengthM);
  const W = round(params.widthM);
  const H = round(params.heightM);
  const wwr = Math.max(0, Math.min(80, params.wwrPercent)) / 100;
  const preset = CONSTRUCTION_PRESETS[params.constructionPreset];

  const makeWindow = (
    axis: 'south' | 'north' | 'east' | 'west',
  ): [number, number, number][] => {
    const scale = Math.sqrt(wwr);
    if (axis === 'south' || axis === 'north') {
      const span = L * scale;
      const winH = H * scale;
      const x0 = round((L - span) / 2);
      const x1 = round(x0 + span);
      const z0 = round((H - winH) / 2);
      const z1 = round(z0 + winH);
      if (axis === 'south') return [[x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]];
      return [[x1, W, z0], [x0, W, z0], [x0, W, z1], [x1, W, z1]];
    }
    const span = W * scale;
    const winH = H * scale;
    const y0 = round((W - span) / 2);
    const y1 = round(y0 + span);
    const z0 = round((H - winH) / 2);
    const z1 = round(z0 + winH);
    if (axis === 'east') return [[L, y0, z0], [L, y1, z0], [L, y1, z1], [L, y0, z1]];
    return [[0, y1, z0], [0, y0, z0], [0, y0, z1], [0, y1, z1]];
  };

  const surfaces = [
    {
      uid: 'sf-floor',
      name: `${params.spaceName} Floor`,
      surface_type: 'Floor',
      boundary_condition: 'Ground',
      vertices: [[0, 0, 0], [0, W, 0], [L, W, 0], [L, 0, 0]] as [number, number, number][],
      sub_surfaces: [] as {uid: string; name: string; sub_surface_type: string; vertices: [number, number, number][]}[],
    },
    {
      uid: 'sf-roof',
      name: `${params.spaceName} Roof`,
      surface_type: 'RoofCeiling',
      boundary_condition: 'Outdoors',
      vertices: [[0, 0, H], [L, 0, H], [L, W, H], [0, W, H]] as [number, number, number][],
      sub_surfaces: [],
    },
    {
      uid: 'sf-south',
      name: `${params.spaceName} South Wall`,
      surface_type: 'Wall',
      boundary_condition: 'Outdoors',
      vertices: [[0, 0, 0], [L, 0, 0], [L, 0, H], [0, 0, H]] as [number, number, number][],
      sub_surfaces: wwr > 0 ? [{uid: 'win-s', name: 'South Glazing', sub_surface_type: 'FixedWindow', vertices: makeWindow('south')}] : [],
    },
    {
      uid: 'sf-east',
      name: `${params.spaceName} East Wall`,
      surface_type: 'Wall',
      boundary_condition: 'Outdoors',
      vertices: [[L, 0, 0], [L, W, 0], [L, W, H], [L, 0, H]] as [number, number, number][],
      sub_surfaces: wwr > 0 ? [{uid: 'win-e', name: 'East Glazing', sub_surface_type: 'FixedWindow', vertices: makeWindow('east')}] : [],
    },
    {
      uid: 'sf-north',
      name: `${params.spaceName} North Wall`,
      surface_type: 'Wall',
      boundary_condition: 'Outdoors',
      vertices: [[L, W, 0], [0, W, 0], [0, W, H], [L, W, H]] as [number, number, number][],
      sub_surfaces: wwr > 0 ? [{uid: 'win-n', name: 'North Glazing', sub_surface_type: 'FixedWindow', vertices: makeWindow('north')}] : [],
    },
    {
      uid: 'sf-west',
      name: `${params.spaceName} West Wall`,
      surface_type: 'Wall',
      boundary_condition: 'Outdoors',
      vertices: [[0, W, 0], [0, 0, 0], [0, 0, H], [0, W, H]] as [number, number, number][],
      sub_surfaces: wwr > 0 ? [{uid: 'win-w', name: 'West Glazing', sub_surface_type: 'FixedWindow', vertices: makeWindow('west')}] : [],
    },
  ];

  const D = round(params.overhangDepthM);
  const shading = params.includeOverhang
    ? [
        {
          uid: 'sh-overhang-s',
          name: 'South Solar Overhang',
          transmittance: 0.0,
          is_site_shading: false,
          vertices: [[0, -D, H], [L, -D, H], [L, 0, H], [0, 0, H]] as [number, number, number][],
        },
      ]
    : [];

  return {surfaces, shading, preset, floorAreaM2: round(L * W, 2), volumeM3: round(L * W * H, 2)};
}

export function generateExportPayload(
  schema: ExportSchemaId,
  params: SampleBuildingParams,
): string {
  const geom = buildSampleGeometry(params);

  if (schema === 'json') {
    const payload = {
      format: 'OpenStudioBEM-Intermediate',
      schema_version: '1.0.0',
      units: 'SI_meters',
      model: {
        uid: 'bldg-01',
        name: params.buildingName,
        north_axis_deg: params.northAxisDeg,
        metadata: {
          source: 'FreeCAD OpenStudioBEM',
          construction_preset: geom.preset.label,
        },
        stories: [
          {
            uid: 'story-01',
            name: params.storyName,
            elevation_m: 0.0,
            floor_to_floor_height_m: params.heightM,
          },
        ],
        thermal_zones: [
          {
            uid: 'zone-01',
            name: params.thermalZoneName,
            is_conditioned: true,
            heating_setpoint_c: 20.0,
            cooling_setpoint_c: 24.0,
            multiplier: 1,
          },
        ],
        spaces: [
          {
            uid: 'space-01',
            name: params.spaceName,
            story_uid: 'story-01',
            thermal_zone_uid: 'zone-01',
            space_type: 'Office',
            floor_area_m2: geom.floorAreaM2,
            volume_m3: geom.volumeM3,
            construction_ref: {
              name: geom.preset.label,
              wall_u_w_m2k: geom.preset.wallU,
              roof_u_w_m2k: geom.preset.roofU,
              window_u_w_m2k: geom.preset.windowU,
              shgc: geom.preset.windowShgc,
            },
            surfaces: geom.surfaces,
          },
        ],
        shading_surfaces: geom.shading,
      },
    };
    return JSON.stringify(payload, null, 2);
  }

  if (schema === 'gbxml') {
    const formatLoop = (pts: [number, number, number][], indent: string) =>
      pts
        .map(
          ([x, y, z]) =>
            `${indent}<CartesianPoint>\n${indent}  <Coordinate>${x.toFixed(3)}</Coordinate>\n${indent}  <Coordinate>${y.toFixed(3)}</Coordinate>\n${indent}  <Coordinate>${z.toFixed(3)}</Coordinate>\n${indent}</CartesianPoint>`,
        )
        .join('\n');

    const surfacesXml = geom.surfaces
      .map((s) => {
        const type =
          s.surface_type === 'Wall'
            ? 'ExteriorWall'
            : s.surface_type === 'Floor'
              ? 'SlabOnGrade'
              : 'Roof';
        const openingsXml = s.sub_surfaces
          .map(
            (sub) => `
      <Opening id="${sub.uid}" openingType="${sub.sub_surface_type}">
        <Name>${sub.name}</Name>
        <PlanarGeometry>
          <PolyLoop>
${formatLoop(sub.vertices, '            ')}
          </PolyLoop>
        </PlanarGeometry>
      </Opening>`,
          )
          .join('');
        return `    <Surface id="${s.uid}" surfaceType="${type}">
      <Name>${s.name}</Name>
      <AdjacentSpaceId spaceIdRef="space-01"/>
      <PlanarGeometry>
        <PolyLoop>
${formatLoop(s.vertices, '          ')}
        </PolyLoop>
      </PlanarGeometry>${openingsXml}
    </Surface>`;
      })
      .join('\n');

    const shadeXml = geom.shading
      .map(
        (sh) => `    <Surface id="${sh.uid}" surfaceType="Shade">
      <Name>${sh.name}</Name>
      <PlanarGeometry>
        <PolyLoop>
${formatLoop(sh.vertices, '          ')}
        </PolyLoop>
      </PlanarGeometry>
    </Surface>`,
      )
      .join('\n');

    return `<?xml version="1.0" encoding="utf-8"?>
<gbXML xmlns="http://www.gbxml.org/schema" version="7.03" temperatureUnit="C" lengthUnit="Meters" areaUnit="SquareMeters" volumeUnit="CubicMeters">
  <Campus id="campus-bldg-01">
    <Building id="bldg-01" buildingType="Office">
      <Name>${params.buildingName}</Name>
      <BuildingStorey id="story-01">
        <Name>${params.storyName}</Name>
        <Level>0.000</Level>
      </BuildingStorey>
      <Space id="space-01" buildingStoreyIdRef="story-01" zoneIdRef="zone-01">
        <Name>${params.spaceName}</Name>
        <Area>${geom.floorAreaM2.toFixed(2)}</Area>
        <Volume>${geom.volumeM3.toFixed(2)}</Volume>
      </Space>
    </Building>
${surfacesXml}${shadeXml ? '\n' + shadeXml : ''}
  </Campus>
  <Zone id="zone-01">
    <Name>${params.thermalZoneName}</Name>
    <DesignHeatT>20.0</DesignHeatT>
    <DesignCoolT>24.0</DesignCoolT>
  </Zone>
</gbXML>`;
  }

  return `# Model: ${params.buildingName} (Preset: ${geom.preset.label})
# Invoke: openstudio execute_ruby_script build_model.rb model.bem.json model.osm
require 'json'
require 'openstudio'

payload = JSON.parse(File.read(ARGV.fetch(0)))
model_data = payload.fetch('model')

model = OpenStudio::Model::Model.new
building = model.getBuilding
building.setName("${params.buildingName}")
building.setNorthAxis(${params.northAxisDeg.toFixed(1)})

story = OpenStudio::Model::BuildingStory.new(model)
story.setName("${params.storyName}")
story.setNominalFloortoFloorHeight(${params.heightM.toFixed(2)})

zone = OpenStudio::Model::ThermalZone.new(model)
zone.setName("${params.thermalZoneName}")

space = OpenStudio::Model::Space.new(model)
space.setName("${params.spaceName}")
space.setBuildingStory(story)
space.setThermalZone(zone)

# Space dimensions: ${params.lengthM.toFixed(2)}m x ${params.widthM.toFixed(2)}m x ${params.heightM.toFixed(2)}m
# WWR: ${params.wwrPercent}% | Shading Overhang: ${params.includeOverhang ? `${params.overhangDepthM.toFixed(2)}m` : 'Disabled'}
model_data['spaces'][0]['surfaces'].each do |sf|
  pts = sf['vertices'].map { |v| OpenStudio::Point3d.new(v[0], v[1], v[2]) }
  surface = OpenStudio::Model::Surface.new(pts, model)
  surface.setName(sf['name'])
  surface.setSurfaceType(sf['surface_type'])
  surface.setOutsideBoundaryCondition(sf['boundary_condition'])
  surface.setSpace(space)

  sf['sub_surfaces'].each do |sub|
    spts = sub['vertices'].map { |v| OpenStudio::Point3d.new(v[0], v[1], v[2]) }
    opening = OpenStudio::Model::SubSurface.new(spts, model)
    opening.setName(sub['name'])
    opening.setSubSurfaceType(sub['sub_surface_type'])
    opening.setSurface(surface)
  end
end

${
    params.includeOverhang
      ? `shade_group = OpenStudio::Model::ShadingSurfaceGroup.new(model)
shade_group.setName("Building Overhangs")
shade_group.setSpace(space)
model_data.fetch('shading_surfaces', []).each do |sh|
  pts = sh['vertices'].map { |v| OpenStudio::Point3d.new(v[0], v[1], v[2]) }
  shade = OpenStudio::Model::ShadingSurface.new(pts, model)
  shade.setName(sh['name'])
  shade.setShadingSurfaceGroup(shade_group)
end
`
      : '# No shading overhang surfaces included.\n'
  }
model.save(OpenStudio::Path.new(ARGV.fetch(1)), true)
puts "Saved OSM model (${geom.floorAreaM2} m^2) -> #{ARGV.fetch(1)}"
`;
}
