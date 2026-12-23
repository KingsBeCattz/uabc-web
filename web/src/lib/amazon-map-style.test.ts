import { describe, expect, it } from "vitest";
import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import { AMAZON_MAP_COLORS, amazonizePositronStyle, applyAmazonMapStyle } from "@/lib/amazon-map-style";

const positronStub = {
  version: 8,
  sources: {},
  layers: [
    { id: "background", type: "background", paint: { "background-color": "rgb(242,243,240)" } },
    { id: "park", type: "fill", source: "openmaptiles", paint: { "fill-color": "rgb(230,233,229)" } },
    { id: "highway_minor", type: "line", source: "openmaptiles", paint: { "line-color": "hsl(0,0%,88%)", "line-width": 2 } },
    { id: "highway-name-minor", type: "symbol", source: "openmaptiles", paint: { "text-color": "#666", "text-halo-color": "#fff" } },
    { id: "airport", type: "symbol", source: "openmaptiles", paint: { "text-color": "#666" }, layout: { visibility: "visible" } },
  ],
} as StyleSpecification;

describe("amazonizePositronStyle", () => {
  it("paints cream land, green parks, outlined gray streets", () => {
    const styled = amazonizePositronStyle(positronStub);
    const byId = Object.fromEntries(styled.layers.map((layer) => [layer.id, layer]));
    expect(byId.background.paint).toMatchObject({ "background-color": AMAZON_MAP_COLORS.cream });
    expect(byId.park.paint).toMatchObject({ "fill-color": AMAZON_MAP_COLORS.park });
    expect(byId.highway_minor.paint).toMatchObject({ "line-color": AMAZON_MAP_COLORS.roadMinor });
    expect(byId.highway_minor_casing.paint).toMatchObject({ "line-color": AMAZON_MAP_COLORS.roadMinorEdge });
    expect(byId["highway-name-minor"].paint).toMatchObject({
      "text-color": AMAZON_MAP_COLORS.label,
      "text-halo-color": AMAZON_MAP_COLORS.labelHalo,
    });
    expect(byId.airport.layout).toMatchObject({ visibility: "none" });
  });

  it("paints a live map and inserts missing street casings", () => {
    const layers = structuredClone(positronStub.layers);
    const map = {
      getStyle: () => ({ version: 8, sources: {}, layers }),
      getLayer: (id: string) => layers.find((layer) => layer.id === id),
      setPaintProperty: (id: string, name: string, value: unknown) => {
        const layer = layers.find((entry) => entry.id === id);
        if (layer) layer.paint = { ...layer.paint, [name]: value };
      },
      setLayoutProperty: (id: string, name: string, value: unknown) => {
        const layer = layers.find((entry) => entry.id === id);
        if (layer) layer.layout = { ...layer.layout, [name]: value };
      },
      addLayer: (layer: (typeof layers)[number], before?: string) => {
        const index = before ? layers.findIndex((entry) => entry.id === before) : layers.length;
        layers.splice(index < 0 ? layers.length : index, 0, layer);
      },
    };
    applyAmazonMapStyle(map as unknown as MapLibreMap);
    expect(layers.find((layer) => layer.id === "background")?.paint).toMatchObject({ "background-color": AMAZON_MAP_COLORS.cream });
    expect(layers.find((layer) => layer.id === "highway_minor_casing")?.paint).toMatchObject({ "line-color": AMAZON_MAP_COLORS.roadMinorEdge });
  });
});
