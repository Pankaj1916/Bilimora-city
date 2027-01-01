import { useCallback, useEffect, useState } from "react";
import { useMemo } from "react";
import type { GameCoordinate, MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import { PhysicsWorld } from "./PhysicsWorld";
import { PlayerSystem } from "./PlayerSystem";
import { useGameStore } from "@/store/game-store";
import { countMapFeatures, findInitialSpawnPoint, loadBilimoraMap } from "./world/map/MapLoader";
import { BilimoraWorld } from "./world/map/BilimoraWorld";
import { InteractionSystem } from "./interaction/systems/InteractionSystem";
import { createInteractionTargets } from "./interaction/core/create-interaction-targets";
import { InteractionProps, SampleInterior } from "./interaction/components/InteractionProps";
import { useInteractionStore } from "./interaction/stores/interaction-store";
import type { InteractionTarget } from "./interaction/core/InteractionTypes";
import { VehicleSystem } from "./vehicles/systems/VehicleSystem";
import { MissionMarker } from "./missions/components/MissionMarker";

export function PlayableWorld() {
  const status = useGameStore((state) => state.status);
  const retryVersion = useGameStore((state) => state.mapRetryVersion);
  const debug = useGameStore((state) => state.mapDebug);
  const spawnPosition = useGameStore((state) => state.player.spawnPosition);
  const inSampleInterior = useGameStore((state) => state.inSampleInterior);
  const doorStates = useInteractionStore((state) => state.doorStates);
  const [features, setFeatures] = useState<MapFeatureCollection | null>(null);
  const [vehicleSpawnAnchor, setVehicleSpawnAnchor] = useState<GameCoordinate | null>(null);
  const [vehicleTargets, setVehicleTargets] = useState<InteractionTarget[]>([]);
  const updateVehicleTargets = useCallback((targets: InteractionTarget[]) => {
    setVehicleTargets(targets);
  }, []);
  const interactionTargets = useMemo(
    () =>
      features
        ? createInteractionTargets(
            features,
            defaultBilimoraMapConfig.origin,
            spawnPosition,
            inSampleInterior,
            doorStates,
          )
        : [],
    [doorStates, features, inSampleInterior, spawnPosition],
  );
  const allInteractionTargets = useMemo(
    () => (inSampleInterior ? interactionTargets : [...interactionTargets, ...vehicleTargets]),
    [inSampleInterior, interactionTargets, vehicleTargets],
  );

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const store = useGameStore.getState();
    if (store.mapLoadStatus !== "ready") store.setMapLoadProgress(0);

    void loadBilimoraMap({
      signal: controller.signal,
      onProgress: (progress) => {
        if (active) useGameStore.getState().setMapLoadProgress(progress);
      },
    })
      .then((collection) => {
        if (!active) return;
        const spawn = findInitialSpawnPoint(
          collection,
          defaultBilimoraMapConfig.spawnAnchor,
          defaultBilimoraMapConfig.origin,
        );
        const currentStore = useGameStore.getState();
        currentStore.initializeWorldSpawn(spawn);
        setVehicleSpawnAnchor(useGameStore.getState().player.spawnPosition);
        currentStore.setMapLoadReady(countMapFeatures(collection));
        setFeatures(collection);
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;
        const message =
          error instanceof Error ? error.message : "The Bilimora map could not be loaded.";
        useGameStore.getState().setMapLoadError(message);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [retryVersion]);

  if (!features || useGameStore.getState().mapLoadStatus !== "ready") return null;

  return (
    <PhysicsWorld paused={status === "paused"} bounds={defaultBilimoraMapConfig.worldBounds}>
      {inSampleInterior ? (
        <SampleInterior />
      ) : (
        <>
          <BilimoraWorld
            features={features}
            origin={defaultBilimoraMapConfig.origin}
            debug={debug}
          />
          <InteractionProps spawn={spawnPosition} />
        </>
      )}
      <InteractionSystem targets={allInteractionTargets} />
      <PlayerSystem />
      {!inSampleInterior && vehicleSpawnAnchor ? (
        <VehicleSystem
          features={features}
          spawnAnchor={vehicleSpawnAnchor}
          onTargetsChange={updateVehicleTargets}
        />
      ) : null}
      <MissionMarker />
    </PhysicsWorld>
  );
}
