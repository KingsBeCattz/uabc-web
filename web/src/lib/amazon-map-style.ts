import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

export const AMAZON_MAP_COLORS = {
  cream: "#eee9dd",
  park: "#c5d4b2",
  wood: "#b7c8a3",
  water: "#d7dfe0",
  building: "#e7e1d5",
  buildingOutline: "#ddd6c8",
  road: "#f7f4ec",
  roadEdge: "#d6d1c5",
  rail: "#d4cfc3",
  boundary: "#cfc8bb",
  label: "#7d786f",
  labelHalo: "#eee9dd",
} as const;

const HIDDEN_LAYERS = new Set([
  "airport",
  "highway-shield-non-us",
  "highway-shield-us-interstate",
  "road_shield_us",
  "label_state",
  "label_country_1",
  "label_country_2",
  "label_country_3",
]);

const FILL_COLORS: Record<string, string> = {
  park: AMAZON_MAP_COLORS.park,
  water: AMAZON_MAP_COLORS.water,
  landcover_ice_shelf: AMAZON_MAP_COLORS.cream,
  landcover_glacier: AMAZON_MAP_COLORS.cream,
  landuse_residential: AMAZON_MAP_COLORS.cream,
  landcover_wood: AMAZON_MAP_COLORS.wood,
  building: AMAZON_MAP_COLORS.building,
  "aeroway-area": AMAZON_MAP_COLORS.road,
  road_area_pier: AMAZON_MAP_COLORS.cream,
};

const LINE_COLORS: Record<string, string> = {
  waterway: AMAZON_MAP_COLORS.water,
  tunnel_motorway_casing: AMAZON_MAP_COLORS.roadEdge,
  tunnel_motorway_inner: AMAZON_MAP_COLORS.road,
  "aeroway-taxiway": AMAZON_MAP_COLORS.road,
  "aeroway-runway-casing": AMAZON_MAP_COLORS.roadEdge,
  "aeroway-runway": AMAZON_MAP_COLORS.road,
  road_pier: AMAZON_MAP_COLORS.cream,
  highway_path: AMAZON_MAP_COLORS.road,
  highway_path_casing: AMAZON_MAP_COLORS.roadEdge,
  highway_minor: AMAZON_MAP_COLORS.road,
  highway_minor_casing: AMAZON_MAP_COLORS.roadEdge,
  highway_major_casing: AMAZON_MAP_COLORS.roadEdge,
  highway_major_inner: AMAZON_MAP_COLORS.road,
  highway_major_subtle: AMAZON_MAP_COLORS.road,
  highway_motorway_casing: AMAZON_MAP_COLORS.roadEdge,
  highway_motorway_inner: AMAZON_MAP_COLORS.road,
  highway_motorway_subtle: AMAZON_MAP_COLORS.road,
  railway_transit: AMAZON_MAP_COLORS.rail,
  railway_transit_dashline: AMAZON_MAP_COLORS.road,
  railway_service: AMAZON_MAP_COLORS.rail,
  railway_service_dashline: AMAZON_MAP_COLORS.road,
  railway: AMAZON_MAP_COLORS.rail,
  railway_dashline: AMAZON_MAP_COLORS.road,
  highway_motorway_bridge_casing: AMAZON_MAP_COLORS.roadEdge,
  highway_motorway_bridge_inner: AMAZON_MAP_COLORS.road,
  boundary_3: AMAZON_MAP_COLORS.boundary,
  boundary_2: AMAZON_MAP_COLORS.boundary,
  boundary_disputed: AMAZON_MAP_COLORS.boundary,
};

const CASING_BEFORE = new Set(["highway_path", "highway_minor"]);

function bumpLineWidth(value: unknown, extra: number): unknown {
  if (typeof value === "number") return value + extra;
  if (Array.isArray(value) && value[0] === "interpolate") {
    return value.map((part, index) => (
      index >= 4 && index % 2 === 0 && typeof part === "number" ? part + extra : part
    ));
  }
  return extra + 2;
}

function paintOf(layer: LayerSpecification): Record<string, unknown> {
  return { ...(layer.paint as Record<string, unknown> | undefined) };
}

function layoutOf(layer: LayerSpecification): Record<string, unknown> {
  return { ...(layer.layout as Record<string, unknown> | undefined) };
}

function casingLayer(layer: LayerSpecification): LayerSpecification {
  const paint = paintOf(layer);
  paint["line-color"] = AMAZON_MAP_COLORS.roadEdge;
  paint["line-opacity"] = 1;
  paint["line-width"] = bumpLineWidth(paint["line-width"], 1.4);
  delete paint["line-dasharray"];
  return {
    ...layer,
    id: `${layer.id}_casing`,
    paint,
  } as LayerSpecification;
}

function recolorLayer(layer: LayerSpecification): LayerSpecification {
  const paint = paintOf(layer);
  const layout = layoutOf(layer);

  if (layer.type === "background") paint["background-color"] = AMAZON_MAP_COLORS.cream;
  if (layer.type === "fill" && FILL_COLORS[layer.id]) {
    paint["fill-color"] = FILL_COLORS[layer.id];
    paint["fill-opacity"] = 1;
  }
  if (layer.id === "building") paint["fill-outline-color"] = AMAZON_MAP_COLORS.buildingOutline;
  if (layer.type === "line" && LINE_COLORS[layer.id]) {
    paint["line-color"] = LINE_COLORS[layer.id];
    if (layer.id.startsWith("highway_") && !layer.id.includes("casing")) paint["line-opacity"] = 1;
  }
  if (layer.type === "symbol") {
    if ("text-color" in paint) paint["text-color"] = AMAZON_MAP_COLORS.label;
    if ("text-halo-color" in paint) paint["text-halo-color"] = AMAZON_MAP_COLORS.labelHalo;
    if (HIDDEN_LAYERS.has(layer.id)) layout.visibility = "none";
  }

  return { ...layer, paint, layout } as LayerSpecification;
}

export function amazonizePositronStyle(style: StyleSpecification): StyleSpecification {
  const layers: LayerSpecification[] = [];
  for (const layer of style.layers ?? []) {
    if (layer.type === "line" && CASING_BEFORE.has(layer.id)) layers.push(casingLayer(layer));
    layers.push(recolorLayer(layer));
  }
  return { ...style, layers };
}

type AmazonMap = {
  getLayer: (id: string) => unknown;
  getStyle: () => StyleSpecification;
  setPaintProperty: (id: string, name: string, value: unknown) => unknown;
  setLayoutProperty: (id: string, name: string, value: unknown) => unknown;
  addLayer: (layer: LayerSpecification, before?: string) => unknown;
};

export function applyAmazonMapStyle(map: AmazonMap) {
  const styled = amazonizePositronStyle(map.getStyle());
  for (const layer of styled.layers) {
    if (!map.getLayer(layer.id)) {
      const innerId = layer.id.endsWith("_casing") ? layer.id.slice(0, -7) : undefined;
      map.addLayer(layer, innerId && map.getLayer(innerId) ? innerId : undefined);
      continue;
    }
    const paint = layer.paint as Record<string, unknown> | undefined;
    if (paint) {
      for (const [name, value] of Object.entries(paint)) map.setPaintProperty(layer.id, name, value);
    }
    const layout = layer.layout as Record<string, unknown> | undefined;
    if (layout) {
      for (const [name, value] of Object.entries(layout)) map.setLayoutProperty(layer.id, name, value);
    }
  }
}
