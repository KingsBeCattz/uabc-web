import { describe, expect, it } from "vitest";
import { academicOptions } from "@/lib/academic-offer";
import { bestRatedNearby, campusRestaurants, nearbyRestaurants, priceBand, priceBandFromSpends, restaurantMapSrc } from "@/data/campus-restaurants";
import { campusOutlineFeature, defaultFacultySite, facultiesByCity, facultySites, precinctForSite, resolveFacultySite } from "@/data/faculty-sites";

describe("campus restaurants", () => {
  it("starts without bundled restaurant information", () => {
    expect(campusRestaurants).toEqual([]);
    expect(nearbyRestaurants(defaultFacultySite)).toEqual([]);
    expect(bestRatedNearby(defaultFacultySite)).toBeUndefined();
    expect(priceBandFromSpends([])).toBe("");
    expect(priceBandFromSpends(["$32", "$40"])).toBe("$");
    expect(priceBandFromSpends(["$80", "$95"])).toBe("$$");
  });

  it("merges hand-pinned places into the nearby list", () => {
    const site = resolveFacultySite("Mexicali", "Facultad de Ingeniería");
    const extra = [{
      id: "admin-test-pin",
      name: "Pin de prueba",
      campus: "Mexicali" as const,
      area: "FIM",
      hours: "8:00 – 16:00",
      rating: 0,
      reviews: 0,
      lat: site.lat + 0.001,
      lng: site.lng + 0.001,
      photo: "https://example.com/photo.jpg",
      logo: "",
      cuisine: "Tacos",
      dishes: [],
    }];
    expect(nearbyRestaurants(site, extra).some((place) => place.id === "admin-test-pin")).toBe(true);
    expect(nearbyRestaurants(site, extra, ["admin-test-pin"]).some((place) => place.id === "admin-test-pin")).toBe(false);
    expect(bestRatedNearby(site)).toBeUndefined();
    expect(priceBand(extra[0])).toBe("$$");
    expect(restaurantMapSrc(extra[0])).toContain("openstreetmap.org");
  });
});

describe("faculty sites", () => {
  it("lists every academic faculty grouped by city", () => {
    const keys = new Set(facultySites.map((site) => `${site.campus}::${site.faculty}`));
    for (const option of academicOptions) {
      expect(keys.has(`${option.campus}::${option.faculty}`)).toBe(true);
    }
    expect(facultiesByCity.map((group) => group.campus)).toEqual(["Tijuana", "Mexicali", "Ensenada"]);
    expect(resolveFacultySite("Tijuana", "Facultad de Ciencias Químicas e Ingeniería").id).toBe("tij-fcqi");
    expect(precinctForSite(resolveFacultySite("Tijuana", "Facultad de Ciencias Químicas e Ingeniería")).label).toBe("UABC Otay");
    expect(precinctForSite(resolveFacultySite("Mexicali", "Facultad de Ingeniería")).label).toBe("UABC Mexicali");
    const mexicali = campusOutlineFeature(precinctForSite(resolveFacultySite("Mexicali", "Facultad de Ingeniería")));
    expect(mexicali.geometry.coordinates[0].length).toBeGreaterThan(10);
    expect(mexicali.geometry.coordinates[0].length).toBeLessThan(60);
    for (const site of facultySites) {
      const ring = campusOutlineFeature(precinctForSite(site)).geometry.coordinates[0];
      expect(ring.length).toBeGreaterThan(3);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
    }
  });
});
