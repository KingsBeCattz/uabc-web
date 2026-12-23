import { describe, expect, it } from "vitest";
import { campusRestaurants, restaurantMapSrc } from "@/data/campus-restaurants";

describe("campus restaurants", () => {
  it("covers every campus with dishes and a map pin", () => {
    expect(new Set(campusRestaurants.map((place) => place.campus))).toEqual(new Set(["Tijuana", "Mexicali", "Ensenada"]));
    for (const place of campusRestaurants) {
      expect(place.dishes.length).toBeGreaterThan(0);
      expect(restaurantMapSrc(place)).toContain("openstreetmap.org");
      expect(restaurantMapSrc(place)).toContain(String(place.lat));
    }
  });
});
