import { describe, expect, it } from "vitest";
import { academicOptions } from "@/lib/academic-offer";
import { bestRatedNearby, campusRestaurants, nearbyRestaurants, priceBand, restaurantMapSrc, sampleReviewsFor } from "@/data/campus-restaurants";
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

  it("builds student reviews with stars, text and spend", () => {
    const place = campusRestaurants.find((item) => item.id === "cenaduria-mxl") ?? campusRestaurants[0];
    const reviews = sampleReviewsFor(place);
    expect(reviews.length).toBe(6);
    expect(new Set(reviews.map((review) => review.author)).size).toBeGreaterThan(3);
    for (const review of reviews) {
      expect(review.restaurantId).toBe(place.id);
      expect(review.rating).toBeGreaterThanOrEqual(3);
      expect(review.rating).toBeLessThanOrEqual(5);
      expect(review.text.length).toBeGreaterThan(20);
      expect(review.spent).toMatch(/^\$\d+$/);
    }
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
