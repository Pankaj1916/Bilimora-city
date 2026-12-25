export interface Vector3 {
  x: number;
  y: number;
  z: number;
}

export type GameCoordinate = Vector3;

export interface EnvironmentConfiguration {
  timeOfDay: string;
  ambientLightIntensity: number;
  sunlightIntensity: number;
  fogNear: number;
  fogFar: number;
  groundColor: string;
  skyColor: string;
}

export interface WorldSpawnPoint {
  id: string;
  worldId: string;
  name: string;
  position: GameCoordinate;
  createdAt?: string;
  updatedAt?: string;
}

export interface WorldConfig {
  worldId: string;
  worldName: string;
  version: string;
  coordinateSystem: "right-handed-y-up";
  initialSpawnPosition: GameCoordinate;
  environmentConfiguration: EnvironmentConfiguration;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown;
  };
  timestamp: string;
}
