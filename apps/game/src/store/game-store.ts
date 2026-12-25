import { create } from "zustand";
import type { GameCoordinate } from "@virtual-bilimora/shared-types";

export type GameStatus = "loading" | "mainMenu" | "playing" | "paused" | "settings" | "error";
export type RenderQuality = "low" | "medium" | "high";

interface PlayerState {
  spawnPosition: GameCoordinate;
}

interface GameState {
  status: GameStatus;
  quality: RenderQuality;
  showControls: boolean;
  player: PlayerState;
  setStatus: (status: GameStatus) => void;
  setQuality: (quality: RenderQuality) => void;
  toggleControls: () => void;
}

export const useGameStore = create<GameState>((set) => ({
  status: "loading",
  quality: "high",
  showControls: false,
  player: { spawnPosition: { x: 0, y: 0, z: 0 } },
  setStatus: (status) => set({ status }),
  setQuality: (quality) => set({ quality }),
  toggleControls: () => set((state) => ({ showControls: !state.showControls })),
}));
