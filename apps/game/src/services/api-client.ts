export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const apiBase = (import.meta.env.VITE_API_BASE_URL ?? "/api/v1").replace(/\/$/, "");
let refreshInFlight: Promise<void> | null = null;

async function performRequest<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    credentials: "include",
    headers: {
      ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init.headers,
    },
  });
  const result = (await response.json().catch(() => null)) as {
    success?: boolean;
    data?: T;
    error?: { message?: string };
  } | null;
  if (!response.ok || !result?.success) {
    throw new ApiError(
      result?.error?.message ?? "The request could not be completed.",
      response.status,
    );
  }
  return result.data as T;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  try {
    return await performRequest<T>(path, init);
  } catch (error) {
    if (
      !(error instanceof ApiError) ||
      error.status !== 401 ||
      path === "/auth/refresh" ||
      path === "/auth/login" ||
      path === "/auth/register" ||
      path === "/auth/logout"
    ) {
      throw error;
    }
    if (!refreshInFlight) {
      refreshInFlight = performRequest("/auth/refresh", { method: "POST" })
        .then(() => undefined)
        .finally(() => {
          refreshInFlight = null;
        });
    }
    try {
      await refreshInFlight;
    } catch (refreshError) {
      if (refreshError instanceof ApiError && refreshError.status === 401) {
        useAuthStore.getState().clear();
      }
      throw refreshError;
    }
    try {
      return await performRequest<T>(path, init);
    } catch (retryError) {
      if (retryError instanceof ApiError && retryError.status === 401) {
        useAuthStore.getState().clear();
      }
      throw retryError;
    }
  }
}

export interface Player {
  id: string;
  email: string;
  username: string;
  emailVerified: boolean;
  createdAt: string;
  profile: {
    displayName: string;
    avatarUrl: string | null;
    bio: string;
  } | null;
}

export interface SavedGameState {
  worldId: string;
  worldName: string;
  position: { x: number; y: number; z: number };
  rotationY: number;
  playerLevel: number;
  experience: number;
  health: number;
  savedAt: string;
  recovered?: boolean;
}

export interface PlayerSettings {
  masterVolume: number;
  musicVolume: number;
  soundEffectsVolume: number;
  graphicsQuality: "low" | "medium" | "high";
  mouseSensitivity: number;
  cameraSensitivity: number;
  invertY: boolean;
}
import { useAuthStore } from "@/store/auth-store";
