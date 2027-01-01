import { afterEach, describe, expect, it } from "vitest";
import { useGameStore } from "./game-store";

describe("game store world spawn initialization", () => {
  afterEach(() => {
    useGameStore.setState({
      savedSpawnPendingMapLoad: false,
      player: {
        ...useGameStore.getState().player,
        spawnPosition: { x: 0, y: 1, z: 0 },
        position: { x: 0, y: 1, z: 0 },
        rotationY: 0,
      },
    });
  });

  it("uses the world spawn for a new game", () => {
    useGameStore.getState().initializeWorldSpawn({ x: 4, y: 1, z: -3 });

    expect(useGameStore.getState().player.spawnPosition).toEqual({ x: 4, y: 1, z: -3 });
  });

  it("preserves a saved spawn while the map initializes", () => {
    const savedPosition = { x: 12, y: 1.1, z: -7 };
    useGameStore.getState().setSavedGamePosition(savedPosition, 0.75);

    useGameStore.getState().initializeWorldSpawn({ x: 4, y: 1, z: -3 });

    expect(useGameStore.getState().player.spawnPosition).toEqual(savedPosition);
    expect(useGameStore.getState().player.rotationY).toBe(0.75);
    expect(useGameStore.getState().savedSpawnPendingMapLoad).toBe(false);
  });
});
