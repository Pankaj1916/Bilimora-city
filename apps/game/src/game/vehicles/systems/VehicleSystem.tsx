import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { defaultBilimoraMapConfig, defaultVehicleCatalog } from "@virtual-bilimora/game-config";
import type {
  GameCoordinate,
  MapFeatureCollection,
  PlayerVehicleState,
  VehicleConfig,
  WorldInteractionMetadata,
} from "@virtual-bilimora/shared-types";
import { apiRequest } from "@/services/api-client";
import { useVehicleStore } from "../stores/vehicle-store";
import { findVehicleSpawnPoints } from "../core/vehicle-spawn-positions";
import { restoreVehicleState } from "../core/vehicle-saved-state";
import type { VehicleSpawnPoint } from "../core/VehicleTypes";
import { Vehicle } from "../components/Vehicle";
import type { InteractionTarget } from "../../interaction/core/InteractionTypes";

interface VehicleSystemProps {
  features: MapFeatureCollection;
  spawnAnchor: GameCoordinate;
  onTargetsChange: (targets: InteractionTarget[]) => void;
}

interface ReadyVehicle {
  vehicle: VehicleConfig;
  spawn: VehicleSpawnPoint;
  health: number;
}

export function VehicleSystem({ features, spawnAnchor, onTargetsChange }: VehicleSystemProps) {
  const savedVehicles = useQuery({
    queryKey: ["player", "vehicles"],
    queryFn: () => apiRequest<PlayerVehicleState[]>("/player/vehicles"),
    retry: false,
    staleTime: 60_000,
  });
  const initialSpawns = useMemo(
    () =>
      findVehicleSpawnPoints(
        features,
        defaultBilimoraMapConfig.origin,
        spawnAnchor,
        defaultVehicleCatalog,
        defaultBilimoraMapConfig.worldBounds,
      ),
    [features, spawnAnchor],
  );
  const vehicles = useMemo<ReadyVehicle[]>(() => {
    const spawns = new Map(initialSpawns.map((spawn) => [spawn.vehicleId, spawn]));
    return defaultVehicleCatalog.flatMap((vehicle) => {
      const fallback = spawns.get(vehicle.id);
      if (!fallback) return [];
      const saved = savedVehicles.data?.find(({ vehicleId }) => vehicleId === vehicle.id);
      return [
        {
          vehicle,
          ...restoreVehicleState(saved, vehicle, fallback, defaultBilimoraMapConfig.worldBounds),
        },
      ];
    });
  }, [initialSpawns, savedVehicles.data]);
  const targets = useMemo(
    () =>
      vehicles.map(({ vehicle, spawn }): InteractionTarget => {
        const metadata: WorldInteractionMetadata = {
          id: `vehicle-target-${vehicle.id}`,
          worldId: vehicle.worldId,
          kind: "vehicle",
          vehicleId: vehicle.id,
          displayName: vehicle.displayName,
          prompt: "Enter vehicle",
          category: vehicle.category === "auto-rickshaw" ? "Auto-rickshaw" : vehicle.category,
          description: `Drive the ${vehicle.displayName}. Press E to enter.`,
          source: "gameplay-demo",
          range: 3.2,
        };
        return {
          metadata,
          position: spawn.position,
          getPosition: () =>
            useVehicleStore.getState().runtimes[vehicle.id]?.getPose().position ?? spawn.position,
          enabled: true,
        };
      }),
    [vehicles],
  );

  useEffect(() => {
    onTargetsChange(targets);
    return () => onTargetsChange([]);
  }, [onTargetsChange, targets]);

  return (
    <>
      {vehicles.map(({ vehicle, spawn, health }) => (
        <Vehicle
          key={vehicle.id}
          vehicle={vehicle}
          spawn={spawn}
          health={health}
          bounds={defaultBilimoraMapConfig.worldBounds}
        />
      ))}
    </>
  );
}
