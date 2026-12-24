import { describe, expect, it } from "vitest";
import { academicOptions } from "@/lib/academic-offer";
import { bestRatedNearby, campusRestaurants, nearbyRestaurants, priceBand, priceBandFromSpends, restaurantMapSrc } from "@/data/campus-restaurants";
import { campusOutlineFeature, defaultFacultySite, facultiesByCity, facultySites, precinctForSite, resolveFacultySite } from "@/data/faculty-sites";

describe("campus restaurants", () => {
  it("covers every campus with a map pin", () => {
    expect(new Set(campusRestaurants.map((place) => place.campus))).toEqual(new Set(["Tijuana", "Mexicali", "Ensenada"]));
    expect(campusRestaurants.length).toBeGreaterThan(40);
    for (const place of campusRestaurants) {
      expect(place.lat).toBeGreaterThan(29);
      expect(place.lng).toBeLessThan(-114);
      expect(place.photo.length).toBeGreaterThan(8);
      expect(place.cuisine.length).toBeGreaterThan(2);
      expect(restaurantMapSrc(place)).toContain("openstreetmap.org");
      expect(restaurantMapSrc(place)).toContain(String(place.lat));
    }
  });

  it("defaults to the faculty pin and the best rated place nearby", () => {
    const nearby = nearbyRestaurants(defaultFacultySite);
    expect(nearby.length).toBeGreaterThan(0);
    const best = bestRatedNearby(defaultFacultySite);
    expect(best.rating).toBe(Math.max(...nearby.map((place) => place.rating)));
    expect(priceBand(best)).toMatch(/^\$+$/);
  });

  it("pins named places around UABC Mexicali central", () => {
    const site = resolveFacultySite("Mexicali", "Facultad de Ingeniería");
    const names = nearbyRestaurants(site).map((place) => place.name);
    for (const name of ["Restaurant Sara's", "El Burrito Cimarrón", "Little Caesars", "B19 Coffee Bar", "Sakura Restaurant Bar"]) {
      expect(names).toContain(name);
    }
    const saras = campusRestaurants.find((place) => place.id === "saras-mxl");
    expect(saras?.hours).toContain("8:00");
    expect(saras?.photo.startsWith("https://")).toBe(true);
    expect(saras?.rating).toBe(0);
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
      expect(nearbyRestaurants(site).length).toBeGreaterThan(0);
      const ring = campusOutlineFeature(precinctForSite(site)).geometry.coordinates[0];
      expect(ring.length).toBeGreaterThan(3);
      expect(ring[0]).toEqual(ring[ring.length - 1]);
    }
  });
});
