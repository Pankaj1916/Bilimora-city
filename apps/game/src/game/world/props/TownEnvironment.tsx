import { useMemo } from "react";
import type { GeographicCoordinate, MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { createUrbanEnvironmentPlacements } from "./UrbanPlacements";
import { StreetFurniture } from "./StreetFurniture";
import { VegetationSystem } from "../vegetation/VegetationSystem";
import { useGameStore } from "@/store/game-store";

export function TownEnvironment({
  features,
  origin,
}: {
  features: MapFeatureCollection;
  origin: GeographicCoordinate;
}) {
  const spawnPosition = useGameStore((state) => state.player.spawnPosition);
  const placements = useMemo(
    () =>
      createUrbanEnvironmentPlacements(features, origin, {
        x: spawnPosition.x,
        z: spawnPosition.z,
      }),
    [features, origin, spawnPosition],
  );

  return (
    <group name="bilimora-town-environment">
      <StreetFurniture
        streetLights={placements.streetLights}
        utilityPoles={placements.utilityPoles}
      />
      <VegetationSystem placements={placements.trees} />
    </group>
  );
}
