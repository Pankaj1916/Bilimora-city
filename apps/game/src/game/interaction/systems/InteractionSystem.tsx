import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useGameStore } from "@/store/game-store";
import { InteractionRegistry } from "../core/InteractionRegistry";
import type { InteractionTarget } from "../core/InteractionTypes";
import { useInteractionStore } from "../stores/interaction-store";
import { useVehicleStore } from "../../vehicles/stores/vehicle-store";

export function InteractionSystem({ targets }: { targets: InteractionTarget[] }) {
  const registry = useMemo(() => new InteractionRegistry(), []);
  const elapsed = useRef(0);

  useEffect(() => {
    const cleanups = targets.map((target) => registry.register(target));
    return () => {
      cleanups.forEach((cleanup) => cleanup());
      useInteractionStore.getState().setNearby(null);
    };
  }, [registry, targets]);

  useFrame((_, delta) => {
    elapsed.current += delta;
    if (elapsed.current < 0.12) return;
    elapsed.current = 0;
    const game = useGameStore.getState();
    if (
      game.status !== "playing" ||
      useInteractionStore.getState().active ||
      useVehicleStore.getState().vehicleMode !== "onFoot"
    ) {
      useInteractionStore.getState().setNearby(null);
      return;
    }
    const nearest = registry.findNearest(game.player.position);
    useInteractionStore.getState().setNearby(nearest?.target ?? null);
  });

  return null;
}
