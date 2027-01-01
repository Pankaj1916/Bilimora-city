import type { GeographicCoordinate, MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import { BuildingSystem } from "../buildings/BuildingSystem";
import { LandmarkSystem } from "../landmarks/LandmarkSystem";
import { RoadNetwork } from "../roads/RoadNetwork";
import { RailwayNetwork } from "../roads/RailwayNetwork";
import { GreenAreas } from "../terrain/GreenAreas";
import { WaterBodies } from "../terrain/WaterBodies";
import { TownEnvironment } from "../props/TownEnvironment";

interface BilimoraWorldProps {
  features: MapFeatureCollection;
  origin?: GeographicCoordinate;
  debug?: boolean;
}

export function BilimoraWorld({
  features,
  origin = defaultBilimoraMapConfig.origin,
  debug = false,
}: BilimoraWorldProps) {
  return (
    <group name="bilimora-map-world">
      <GreenAreas features={features} origin={origin} debug={debug} />
      <WaterBodies features={features} origin={origin} debug={debug} />
      <RoadNetwork features={features} origin={origin} debug={debug} />
      <RailwayNetwork features={features} origin={origin} debug={debug} />
      <BuildingSystem features={features} origin={origin} debug={debug} />
      <LandmarkSystem features={features} origin={origin} debug={debug} />
      <TownEnvironment features={features} origin={origin} />
    </group>
  );
}
