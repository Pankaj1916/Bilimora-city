import { describe, expect, it } from "vitest";
import { landmarkPresentation } from "./LandmarkRegistry";

describe("OSM landmark presentation", () => {
  it("labels mapped stations and public services without inventing names", () => {
    expect(landmarkPresentation({ railway: "station", name: "Bilimora Junction" })).toEqual({
      category: "railway",
      label: "Railway station",
    });
    expect(landmarkPresentation({ amenity: "school", name: "Mapped School" })).toEqual({
      category: "public-service",
      label: "School",
    });
    expect(landmarkPresentation({ highway: "residential", name: "Unnamed road" })).toBeNull();
  });
});
