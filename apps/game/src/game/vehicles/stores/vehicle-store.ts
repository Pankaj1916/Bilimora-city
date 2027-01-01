import { create } from "zustand";
import { apiRequest } from "@/services/api-client";
import { useGameStore } from "@/store/game-store";
import { clearVehicleControls } from "../core/vehicle-controls";
import type {
  GameCoordinate,
  PlayerVehicleState,
  VehicleCategory,
} from "@virtual-bilimora/shared-types";
import type { VehicleRuntimePose } from "../core/VehicleTypes";

export interface VehicleRuntimeHandle {
  category: VehicleCategory;
  displayName: string;
  getPose: () => VehicleRuntimePose;
  getSeatPosition: () => GameCoordinate;
  findSafeExit: () => GameCoordinate | null;
  saveState: (pose: VehicleRuntimePose) => Promise<void>;
}

export type VehicleMode = "onFoot" | "enteringVehicle" | "driving" | "exitingVehicle";

interface PendingVehicleExit {
  position: GameCoordinate;
  rotationY: number;
  pose: VehicleRuntimePose;
}

interface VehicleState {
  vehicleMode: VehicleMode;
  activeVehicleId: string | null;
  activeVehicleName: string | null;
  activeCategory: VehicleCategory | null;
  speedKph: number;
  health: number;
  gear: "P" | "D" | "R";
  cameraMode: "follow" | "driver";
  handbrake: boolean;
  headlights: boolean;
  audioEnabled: boolean;
  message: string | null;
  pendingExit: PendingVehicleExit | null;
  healthById: Record<string, number>;
  headlightsById: Record<string, boolean>;
  runtimes: Record<string, VehicleRuntimeHandle>;
  register: (id: string, handle: VehicleRuntimeHandle, health: number) => void;
  unregister: (id: string) => void;
  enter: (id: string) => boolean;
  completeEnter: (id: string) => void;
  exit: () => void;
  completeExit: () => void;
  updateTelemetry: (id: string, pose: VehicleRuntimePose, gear: "P" | "D" | "R") => void;
  damage: (id: string, amount: number) => void;
  toggleCamera: () => void;
  toggleHeadlights: () => void;
  setHandbrake: (enabled: boolean) => void;
  toggleAudio: () => void;
  clearMessage: () => void;
  setMessage: (message: string) => void;
  reset: () => void;
}

const initialState = {
  vehicleMode: "onFoot" as const,
  activeVehicleId: null,
  activeVehicleName: null,
  activeCategory: null,
  speedKph: 0,
  health: 100,
  gear: "P" as const,
  cameraMode: "follow" as const,
  handbrake: false,
  headlights: false,
  audioEnabled: true,
  message: null,
  pendingExit: null,
};

export const useVehicleStore = create<VehicleState>((set, get) => ({
  ...initialState,
  healthById: {},
  headlightsById: {},
  runtimes: {},
  register: (id, handle, health) =>
    set((state) => ({
      runtimes: { ...state.runtimes, [id]: handle },
      healthById: { ...state.healthById, [id]: state.healthById[id] ?? health },
      headlightsById: { ...state.headlightsById, [id]: state.headlightsById[id] ?? false },
    })),
  unregister: (id) =>
    set((state) => {
      const runtimes = { ...state.runtimes };
      delete runtimes[id];
      return {
        runtimes,
        ...(state.activeVehicleId === id
          ? {
              vehicleMode: "onFoot" as const,
              activeVehicleId: null,
              activeVehicleName: null,
              activeCategory: null,
              pendingExit: null,
              message: "Vehicle is no longer available.",
            }
          : {}),
      };
    }),
  enter: (id) => {
    const runtime = get().runtimes[id];
    if (!runtime) {
      set({ message: "That vehicle is not available." });
      return false;
    }
    const health = get().healthById[id] ?? 100;
    if (get().vehicleMode !== "onFoot" || get().activeVehicleId || health <= 0) {
      set({ message: health <= 0 ? "This vehicle cannot be driven." : "You are already driving." });
      return false;
    }
    set({
      vehicleMode: "enteringVehicle",
      activeVehicleId: id,
      activeVehicleName: runtime.displayName,
      activeCategory: runtime.category,
      speedKph: 0,
      health,
      gear: "P",
      cameraMode: "follow",
      headlights: get().headlightsById[id] ?? false,
      message: null,
    });
    return true;
  },
  completeEnter: (id) => {
    if (get().vehicleMode !== "enteringVehicle" || get().activeVehicleId !== id) return;
    set({ vehicleMode: "driving" });
  },
  exit: () => {
    const { activeVehicleId, runtimes, vehicleMode } = get();
    if (!activeVehicleId || vehicleMode !== "driving") return;
    const runtime = runtimes[activeVehicleId];
    if (!runtime) {
      set({
        vehicleMode: "onFoot",
        activeVehicleId: null,
        activeVehicleName: null,
        activeCategory: null,
        message: "Vehicle is no longer available.",
      });
      return;
    }
    if (runtime.getPose().speedKph > 5) {
      set({ message: "Slow down and stop before exiting." });
      return;
    }
    const exitPosition = runtime.findSafeExit();
    if (!exitPosition) {
      set({ message: "Stop and find a clear, safe place before exiting." });
      return;
    }
    const pose = runtime.getPose();
    set({
      vehicleMode: "exitingVehicle",
      pendingExit: { position: exitPosition, rotationY: pose.rotationY, pose },
      message: "Exiting safely…",
    });
    clearVehicleControls();
  },
  completeExit: () => {
    const { activeVehicleId, pendingExit, runtimes, vehicleMode } = get();
    if (!activeVehicleId || !pendingExit || vehicleMode !== "exitingVehicle") return;
    const runtime = runtimes[activeVehicleId];
    useGameStore
      .getState()
      .setPlayerSpawnPosition(pendingExit.position, pendingExit.rotationY);
    set({
      vehicleMode: "onFoot",
      activeVehicleId: null,
      activeVehicleName: null,
      activeCategory: null,
      speedKph: 0,
      gear: "P",
      handbrake: false,
      pendingExit: null,
      message: runtime ? "Exited safely. Saving vehicle state…" : "Exited safely.",
    });
    if (!runtime) return;
    void runtime
      .saveState(pendingExit.pose)
      .then(() => set({ message: "Vehicle state saved." }))
      .catch(() => set({ message: "Exited safely, but vehicle state could not be saved." }));
  },
  updateTelemetry: (id, pose, gear) => {
    if (get().activeVehicleId !== id) return;
    set((state) => {
      if (state.speedKph === pose.speedKph && state.health === pose.health && state.gear === gear) {
        return state;
      }
      return {
        speedKph: pose.speedKph,
        health: pose.health,
        gear,
        healthById: { ...state.healthById, [id]: pose.health },
      };
    });
  },
  damage: (id, amount) =>
    set((state) => {
      if (!Number.isFinite(amount) || amount <= 0) return state;
      const health = Math.max(0, (state.healthById[id] ?? 100) - Math.floor(amount));
      const isActive = state.activeVehicleId === id;
      return {
        healthById: { ...state.healthById, [id]: health },
        ...(isActive
          ? {
              health,
              message: health === 0 ? "Vehicle disabled by impact." : "Vehicle impact detected.",
            }
          : {}),
      };
    }),
  toggleCamera: () =>
    set((state) => ({ cameraMode: state.cameraMode === "follow" ? "driver" : "follow" })),
  toggleHeadlights: () => {
    const id = get().activeVehicleId;
    if (!id) return;
    const headlights = !get().headlightsById[id];
    set((state) => ({
      headlightsById: { ...state.headlightsById, [id]: headlights },
      headlights,
    }));
  },
  setHandbrake: (handbrake) => set({ handbrake }),
  toggleAudio: () => set((state) => ({ audioEnabled: !state.audioEnabled })),
  clearMessage: () => set({ message: null }),
  setMessage: (message) => set({ message }),
  reset: () => set({ ...initialState, healthById: {}, headlightsById: {}, runtimes: {} }),
}));

export async function savePlayerVehicleState(
  vehicleId: string,
  pose: VehicleRuntimePose,
): Promise<void> {
  await apiRequest<PlayerVehicleState>(`/player/vehicles/${encodeURIComponent(vehicleId)}/state`, {
    method: "PUT",
    body: JSON.stringify({
      worldId: "bilimora",
      x: pose.position.x,
      y: pose.position.y,
      z: pose.position.z,
      rotationY: pose.rotationY,
      health: pose.health,
    }),
  });
}
