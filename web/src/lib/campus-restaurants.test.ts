import { describe, expect, it } from "vitest";
import { academicOptions } from "@/lib/academic-offer";
import { bestRatedNearby, campusRestaurants, nearbyRestaurants, restaurantMapSrc } from "@/data/campus-restaurants";
import { defaultFacultySite, facultiesByCity, facultySites, resolveFacultySite } from "@/data/faculty-sites";

describe("campus restaurants", () => {
  it("covers every campus with a map pin", () => {
    expect(new Set(campusRestaurants.map((place) => place.campus))).toEqual(new Set(["Tijuana", "Mexicali", "Ensenada"]));
    expect(campusRestaurants.length).toBeGreaterThan(40);
    for (const place of campusRestaurants) {
      expect(place.lat).toBeGreaterThan(29);
      expect(place.lng).toBeLessThan(-114);
      expect(restaurantMapSrc(place)).toContain("openstreetmap.org");
      expect(restaurantMapSrc(place)).toContain(String(place.lat));
    }
  });

  it("defaults to the faculty pin and the best rated place nearby", () => {
    const nearby = nearbyRestaurants(defaultFacultySite);
    expect(nearby.length).toBeGreaterThan(0);
    const best = bestRatedNearby(defaultFacultySite);
    expect(best.rating).toBe(Math.max(...nearby.map((place) => place.rating)));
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
    for (const site of facultySites) {
      expect(nearbyRestaurants(site).length).toBeGreaterThan(0);
    }
  });
});
