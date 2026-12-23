import { describe, expect, it } from "vitest";
import type { StyleSpecification } from "maplibre-gl";
import { AMAZON_MAP_COLORS, amazonizePositronStyle } from "@/lib/amazon-map-style";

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
    expect(byId.highway_minor.paint).toMatchObject({ "line-color": AMAZON_MAP_COLORS.road });
    expect(byId.highway_minor_casing.paint).toMatchObject({ "line-color": AMAZON_MAP_COLORS.roadEdge });
    expect(byId["highway-name-minor"].paint).toMatchObject({
      "text-color": AMAZON_MAP_COLORS.label,
      "text-halo-color": AMAZON_MAP_COLORS.labelHalo,
    });
    expect(byId.airport.layout).toMatchObject({ visibility: "none" });
  });
});
