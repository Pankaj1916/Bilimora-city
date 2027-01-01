import { create } from "zustand";
import type { GameCoordinate, WorldMapFeatureCounts } from "@virtual-bilimora/shared-types";
import { defaultCameraConfig } from "@virtual-bilimora/game-config";
import { defaultTownEnvironmentConfig } from "@virtual-bilimora/game-config";

export type GameStatus =
  "loading" | "mainMenu" | "playing" | "paused" | "settings" | "profile" | "error";
export type RenderQuality = "low" | "medium" | "high";
export type PlayerMotion = "idle" | "walking" | "running" | "jumping" | "falling" | "landing";
export type MapLoadStatus = "idle" | "loading" | "ready" | "error";

interface PlayerState {
  spawnPosition: GameCoordinate;
  position: GameCoordinate;
  motion: PlayerMotion;
  grounded: boolean;
  rotationY: number;
}

interface CameraSettings {
  distance: number;
  height: number;
  sensitivity: number;
  invertY: boolean;
}

interface InteriorReturn {
  position: GameCoordinate;
  rotationY: number;
}

interface GameState {
  status: GameStatus;
  sceneError: string | null;
  quality: RenderQuality;
  showControls: boolean;
  player: PlayerState;
  camera: CameraSettings;
  playerResetVersion: number;
  mapLoadStatus: MapLoadStatus;
  mapLoadProgress: number;
  mapLoadError: string | null;
  mapRetryVersion: number;
  mapDebug: boolean;
  mapFeatureCounts: WorldMapFeatureCounts | null;
  ambientAudioEnabled: boolean;
  ambientAudioVolume: number;
  ambientAudioError: string | null;
  inSampleInterior: boolean;
  interiorReturn: InteriorReturn | null;
  savedSpawnPendingMapLoad: boolean;
  setStatus: (status: GameStatus) => void;
  setSceneError: (message: string | null) => void;
  setQuality: (quality: RenderQuality) => void;
  toggleControls: () => void;
  setCameraDistance: (distance: number) => void;
  setCameraHeight: (height: number) => void;
  setCameraSensitivity: (sensitivity: number) => void;
  setInvertY: (invertY: boolean) => void;
  setPlayerMotion: (motion: PlayerMotion, grounded: boolean) => void;
  setPlayerPosition: (position: GameCoordinate, rotationY?: number) => void;
  setPlayerSpawnPosition: (position: GameCoordinate, rotationY?: number) => void;
  initializeWorldSpawn: (position: GameCoordinate) => void;
  setSavedGamePosition: (position: GameCoordinate, rotationY: number) => void;
  setMapLoadProgress: (progress: number) => void;
  setMapLoadReady: (featureCounts: WorldMapFeatureCounts) => void;
  setMapLoadError: (message: string) => void;
  retryMapLoad: () => void;
  toggleMapDebug: () => void;
  setAmbientAudioEnabled: (enabled: boolean) => void;
  setAmbientAudioVolume: (volume: number) => void;
  setAmbientAudioError: (message: string | null) => void;
  enterSampleInterior: () => void;
  leaveSampleInterior: () => void;
  resetPlayer: () => void;
}

export const useGameStore = create<GameState>((set, get) => ({
  status: "loading",
  sceneError: null,
  quality: "high",
  showControls: false,
  player: {
    spawnPosition: { x: 0, y: 1, z: 0 },
    position: { x: 0, y: 1, z: 0 },
    motion: "idle",
    grounded: true,
    rotationY: 0,
  },
  camera: {
    distance: defaultCameraConfig.distance,
    height: defaultCameraConfig.height,
    sensitivity: defaultCameraConfig.sensitivity,
    invertY: false,
  },
  playerResetVersion: 0,
  mapLoadStatus: "idle",
  mapLoadProgress: 0,
  mapLoadError: null,
  mapRetryVersion: 0,
  mapDebug: false,
  mapFeatureCounts: null,
  ambientAudioEnabled: false,
  ambientAudioVolume: defaultTownEnvironmentConfig.audio.defaultVolume,
  ambientAudioError: null,
  inSampleInterior: false,
  interiorReturn: null,
  savedSpawnPendingMapLoad: false,
  setStatus: (status) => set({ status }),
  setSceneError: (sceneError) => set({ sceneError }),
  setQuality: (quality) => set({ quality }),
  toggleControls: () => set((state) => ({ showControls: !state.showControls })),
  setCameraDistance: (distance) => set((state) => ({ camera: { ...state.camera, distance } })),
  setCameraHeight: (height) => set((state) => ({ camera: { ...state.camera, height } })),
  setCameraSensitivity: (sensitivity) =>
    set((state) => ({ camera: { ...state.camera, sensitivity } })),
  setInvertY: (invertY) => set((state) => ({ camera: { ...state.camera, invertY } })),
  setPlayerMotion: (motion, grounded) =>
    set((state) => {
      if (state.player.motion === motion && state.player.grounded === grounded) return state;
      return { player: { ...state.player, motion, grounded } };
    }),
  setPlayerPosition: (position, rotationY) =>
    set((state) => {
      const roundToDecimeter = (value: number) => Math.round(value * 10) / 10;
      const nextRotation = rotationY === undefined ? state.player.rotationY : rotationY;
      if (
        roundToDecimeter(state.player.position.x) === roundToDecimeter(position.x) &&
        roundToDecimeter(state.player.position.y) === roundToDecimeter(position.y) &&
        roundToDecimeter(state.player.position.z) === roundToDecimeter(position.z) &&
        Math.round(state.player.rotationY * 100) === Math.round(nextRotation * 100)
      ) {
        return state;
      }
      return {
        player: {
          ...state.player,
          position: {
            x: roundToDecimeter(position.x),
            y: roundToDecimeter(position.y),
            z: roundToDecimeter(position.z),
          },
          rotationY: nextRotation,
        },
      };
    }),
  setPlayerSpawnPosition: (position, rotationY = 0) =>
    set((state) => ({
      savedSpawnPendingMapLoad: false,
      playerResetVersion: state.playerResetVersion + 1,
      player: {
        ...state.player,
        spawnPosition: position,
        position,
        rotationY,
        motion: "idle",
        grounded: true,
      },
    })),
  setSavedGamePosition: (position, rotationY) =>
    set((state) => ({
      savedSpawnPendingMapLoad: true,
      playerResetVersion: state.playerResetVersion + 1,
      player: {
        ...state.player,
        spawnPosition: position,
        position,
        rotationY,
        motion: "idle",
        grounded: true,
      },
    })),
  initializeWorldSpawn: (position) => {
    if (get().savedSpawnPendingMapLoad) {
      set({ savedSpawnPendingMapLoad: false });
      return;
    }
    get().setPlayerSpawnPosition(position);
  },
  setMapLoadProgress: (progress) =>
    set({ mapLoadStatus: "loading", mapLoadProgress: Math.max(0, Math.min(progress, 1)) }),
  setMapLoadReady: (mapFeatureCounts) =>
    set({
      mapLoadStatus: "ready",
      mapLoadProgress: 1,
      mapLoadError: null,
      mapFeatureCounts,
    }),
  setMapLoadError: (mapLoadError) =>
    set({ mapLoadStatus: "error", mapLoadProgress: 0, mapLoadError }),
  retryMapLoad: () =>
    set((state) => ({
      mapRetryVersion: state.mapRetryVersion + 1,
      mapLoadStatus: "idle",
      mapLoadProgress: 0,
      mapLoadError: null,
    })),
  toggleMapDebug: () => set((state) => ({ mapDebug: !state.mapDebug })),
  setAmbientAudioEnabled: (ambientAudioEnabled) => set({ ambientAudioEnabled }),
  setAmbientAudioVolume: (ambientAudioVolume) =>
    set({ ambientAudioVolume: Math.max(0, Math.min(1, ambientAudioVolume)) }),
  setAmbientAudioError: (ambientAudioError) => set({ ambientAudioError }),
  enterSampleInterior: () =>
    set((state) => {
      if (state.inSampleInterior) return state;
      const spawnPosition = { x: 0, y: 1.05, z: 3 };
      return {
        inSampleInterior: true,
        interiorReturn: { position: state.player.position, rotationY: state.player.rotationY },
        playerResetVersion: state.playerResetVersion + 1,
        player: {
          ...state.player,
          spawnPosition,
          position: spawnPosition,
          rotationY: 0,
          motion: "idle",
          grounded: true,
        },
      };
    }),
  leaveSampleInterior: () =>
    set((state) => {
      if (!state.inSampleInterior || !state.interiorReturn) return state;
      const { position, rotationY } = state.interiorReturn;
      return {
        inSampleInterior: false,
        interiorReturn: null,
        playerResetVersion: state.playerResetVersion + 1,
        player: {
          ...state.player,
          spawnPosition: position,
          position,
          rotationY,
          motion: "idle",
          grounded: true,
        },
      };
    }),
  resetPlayer: () =>
    set((state) => ({
      playerResetVersion: state.playerResetVersion + 1,
      player: {
        ...state.player,
        position: state.player.spawnPosition,
        rotationY: 0,
        motion: "idle",
        grounded: true,
      },
    })),
}));
