import type { EnvironmentConfiguration, WorldConfig } from "@virtual-bilimora/shared-types";

export const defaultCameraConfig = {
  fov: 55,
  near: 0.1,
  far: 2500,
  position: [0, 9, 18] as const,
  target: [0, 0, 0] as const,
  minDistance: 6,
  maxDistance: 70,
};

export const defaultRendererConfig = {
  antialias: true,
  shadows: true,
  toneMapping: "aces",
  exposure: 1.05,
  dpr: { low: 1, medium: 1.5, high: 2 } as const,
};

export const defaultPhysicsConfig = {
  gravity: [0, -9.81, 0] as const,
  groundLevel: 0,
  description: "Static prototype ground only; gameplay physics are out of scope for Phase 1.",
};

export const defaultEnvironmentConfiguration: EnvironmentConfiguration = {
  timeOfDay: "morning",
  ambientLightIntensity: 0.65,
  sunlightIntensity: 2.1,
  fogNear: 120,
  fogFar: 900,
  groundColor: "#77876b",
  skyColor: "#a8cde2",
};

export const defaultWorldConfig: WorldConfig = {
  worldId: "bilimora",
  worldName: "Virtual Bilimora",
  version: "0.1.0",
  coordinateSystem: "right-handed-y-up",
  initialSpawnPosition: { x: 0, y: 0, z: 0 },
  environmentConfiguration: defaultEnvironmentConfiguration,
};
