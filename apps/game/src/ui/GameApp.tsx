import { useCallback, useEffect, useRef, useState } from "react";
import { useProgress } from "@react-three/drei";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  defaultCameraConfig,
  defaultBilimoraMapConfig,
  defaultBilimoraMapMetadata,
} from "@virtual-bilimora/game-config";
import { worldToLatLon } from "@virtual-bilimora/shared-types";
import { GameCanvas } from "../game/GameCanvas";
import {
  changeAmbientAudioVolume,
  setAmbientAudioPreference,
} from "../game/environment/audio/AmbientAudioControls";
import { useGameStore } from "@/store/game-store";
import { useAuthStore } from "@/store/auth-store";
import {
  apiRequest,
  type Player,
  type PlayerSettings,
  type SavedGameState,
} from "@/services/api-client";
import { AuthScreen } from "./auth/AuthScreen";
import { ProfilePanel } from "./player/ProfilePanel";
import { InteractionInput, InteractionOverlay } from "./interaction/InteractionOverlay";
import { VehicleInput } from "@/game/vehicles/components/VehicleInput";
import { VehicleHUD } from "@/game/vehicles/ui/VehicleHUD";
import { VehicleAudio } from "@/game/vehicles/components/VehicleAudio";
import { useVehicleStore } from "@/game/vehicles/stores/vehicle-store";
import { MissionManager } from "@/game/missions/components/MissionManager";

function normalizeSettings(settings: PlayerSettings): PlayerSettings {
  return {
    masterVolume: settings.masterVolume,
    musicVolume: settings.musicVolume,
    soundEffectsVolume: settings.soundEffectsVolume,
    graphicsQuality: settings.graphicsQuality,
    mouseSensitivity: settings.mouseSensitivity,
    cameraSensitivity: settings.cameraSensitivity,
    invertY: settings.invertY,
  };
}

function Icon({ name }: { name: "play" | "settings" | "back" | "pause" }) {
  const paths = {
    play: <path d="m8 5 12 7-12 7V5Z" />,
    settings: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a7 7 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a7 7 0 0 1 0 1.8Z" />
      </>
    ),
    back: <path d="m15 18-6-6 6-6M9 12h11" />,
    pause: <path d="M8 5h3v14H8zm6 0h3v14h-3z" />,
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      {paths[name]}
    </svg>
  );
}

function LoadingScreen() {
  const { progress } = useProgress();

  return (
    <section className="loading-screen" role="status" aria-label="Loading Virtual Bilimora">
      <div className="loading-mark">VB</div>
      <div className="loading-copy">
        <span className="eyebrow">A WORLD IN THE MAKING</span>
        <h1>Virtual Bilimora</h1>
        <p>
          {progress > 0
            ? `Loading character and world assets ${Math.round(progress)}%`
            : "Preparing the landscape..."}
        </p>
      </div>
      <div className="loading-track">
        <span style={{ width: `${Math.max(progress, 12)}%` }} />
      </div>
    </section>
  );
}

function ErrorScreen() {
  const sceneError = useGameStore((state) => state.sceneError);

  return (
    <section className="error-screen" role="alert">
      <span className="eyebrow">WORLD UNAVAILABLE</span>
      <h1>
        {sceneError
          ? "The 3D world stopped while rendering."
          : "This browser can’t render the 3D world."}
      </h1>
      <p>
        {sceneError
          ? import.meta.env.DEV
            ? sceneError
            : "Reload the game. If the problem persists, contact support."
          : "Enable WebGL and hardware acceleration in a supported browser, then reload to try again."}
      </p>
    </section>
  );
}

function MapLoadingScreen() {
  const progress = useGameStore((state) => state.mapLoadProgress);
  const percentage = Math.round(progress * 100);

  return (
    <section
      className="loading-screen map-loading-screen"
      role="status"
      aria-label="Loading Bilimora map"
    >
      <div className="loading-mark">VB</div>
      <div className="loading-copy">
        <span className="eyebrow">
          OPENSTREETMAP DATASET {defaultBilimoraMapConfig.datasetVersion}
        </span>
        <h1>Loading Bilimora</h1>
        <p>Preparing mapped streets, railway lines, buildings and landmarks · {percentage}%</p>
      </div>
      <div className="loading-track">
        <span className="map-progress-fill" style={{ width: `${Math.max(percentage, 4)}%` }} />
      </div>
      <span className="map-data-credit">{defaultBilimoraMapMetadata.attribution} · ODbL 1.0</span>
    </section>
  );
}

function MapErrorPanel() {
  const error = useGameStore((state) => state.mapLoadError);
  const retryMapLoad = useGameStore((state) => state.retryMapLoad);
  const setStatus = useGameStore((state) => state.setStatus);

  return (
    <section className="error-screen map-error-screen" role="alert">
      <span className="eyebrow">BILIMORA MAP UNAVAILABLE</span>
      <h1>The mapped world could not be loaded.</h1>
      <p>{error ?? "Check the local map asset and try again."}</p>
      <div className="map-error-actions">
        <button className="primary-button" onClick={retryMapLoad}>
          Retry map load
        </button>
        <button className="secondary-button" onClick={() => setStatus("mainMenu")}>
          Return to menu
        </button>
      </div>
    </section>
  );
}

function ControlsPanel({ onClose }: { onClose: () => void }) {
  return (
    <section className="dialog-card controls-card" aria-labelledby="controls-title">
      <button className="icon-button dialog-close" aria-label="Close controls" onClick={onClose}>
        <Icon name="back" />
      </button>
      <span className="eyebrow">GETTING AROUND</span>
      <h2 id="controls-title">Explore the world</h2>
      <div className="control-row">
        <span>Move</span>
        <kbd>W A S D</kbd>
      </div>
      <div className="control-row">
        <span>Run</span>
        <kbd>SHIFT</kbd>
      </div>
      <div className="control-row">
        <span>Jump</span>
        <kbd>SPACE</kbd>
      </div>
      <div className="control-row">
        <span>Look around / zoom</span>
        <kbd>DRAG / SCROLL</kbd>
      </div>
      <div className="control-row">
        <span>Pause / resume</span>
        <kbd>ESC</kbd>
      </div>
      <p className="dialog-note">
        Move relative to the camera; the character turns smoothly toward travel.
      </p>
    </section>
  );
}

function SettingsPanel({ onBack }: { onBack: () => void }) {
  const queryClient = useQueryClient();
  const setQuality = useGameStore((state) => state.setQuality);
  const camera = useGameStore((state) => state.camera);
  const setCameraDistance = useGameStore((state) => state.setCameraDistance);
  const setCameraHeight = useGameStore((state) => state.setCameraHeight);
  const mapDebug = useGameStore((state) => state.mapDebug);
  const toggleMapDebug = useGameStore((state) => state.toggleMapDebug);
  const ambientAudioEnabled = useGameStore((state) => state.ambientAudioEnabled);
  const ambientAudioVolume = useGameStore((state) => state.ambientAudioVolume);
  const ambientAudioError = useGameStore((state) => state.ambientAudioError);
  const setCameraSensitivity = useGameStore((state) => state.setCameraSensitivity);
  const [preferences, setPreferences] = useState<PlayerSettings>({
    masterVolume: 0.8,
    musicVolume: 0.6,
    soundEffectsVolume: 0.8,
    graphicsQuality: "high",
    mouseSensitivity: 1,
    cameraSensitivity: 1,
    invertY: false,
  });
  const settingsQuery = useQuery({
    queryKey: ["player", "settings"],
    queryFn: () => apiRequest<PlayerSettings>("/player/settings"),
  });
  const settingsMutation = useMutation({
    mutationFn: (settings: PlayerSettings) =>
      apiRequest<PlayerSettings>("/player/settings", {
        method: "PATCH",
        body: JSON.stringify(settings),
      }),
    onSuccess: (settings) => queryClient.setQueryData(["player", "settings"], settings),
  });
  const setInvertY = useGameStore((state) => state.setInvertY);
  const lastLoadedSettingsRef = useRef("");

  useEffect(() => {
    if (!settingsQuery.data) return;
    const savedSettings = normalizeSettings(settingsQuery.data);
    setPreferences(savedSettings);
    lastLoadedSettingsRef.current = JSON.stringify(savedSettings);
    setQuality(savedSettings.graphicsQuality);
    setCameraSensitivity(
      defaultCameraConfig.sensitivity *
        savedSettings.cameraSensitivity *
        savedSettings.mouseSensitivity,
    );
    setInvertY(savedSettings.invertY);
    changeAmbientAudioVolume(savedSettings.masterVolume);
  }, [settingsQuery.data, setCameraSensitivity, setInvertY, setQuality]);

  useEffect(() => {
    if (!settingsQuery.data || lastLoadedSettingsRef.current === JSON.stringify(preferences))
      return;
    const timeout = window.setTimeout(() => settingsMutation.mutate(preferences), 600);
    return () => window.clearTimeout(timeout);
  }, [preferences, settingsQuery.data, settingsMutation.mutate]);

  const updatePreference = <K extends keyof PlayerSettings>(key: K, value: PlayerSettings[K]) => {
    setPreferences((current) => ({ ...current, [key]: value }));
    if (key === "masterVolume") changeAmbientAudioVolume(value as number);
    if (key === "graphicsQuality") setQuality(value as PlayerSettings["graphicsQuality"]);
    if (key === "cameraSensitivity" || key === "mouseSensitivity") {
      const next = { ...preferences, [key]: value };
      setCameraSensitivity(
        defaultCameraConfig.sensitivity * next.cameraSensitivity * next.mouseSensitivity,
      );
    }
    if (key === "invertY") setInvertY(value as boolean);
  };
  const saveAndBack = () => {
    if (!settingsQuery.data) {
      onBack();
      return;
    }
    settingsMutation.mutate(preferences, { onSuccess: onBack });
  };

  return (
    <section className="dialog-card" aria-labelledby="settings-title">
      <button className="icon-button dialog-close" aria-label="Back to menu" onClick={saveAndBack}>
        <Icon name="back" />
      </button>
      <span className="eyebrow">PREFERENCES</span>
      <h2 id="settings-title">Settings</h2>
      {settingsQuery.isPending ? <p className="dialog-note">Loading saved preferences…</p> : null}
      {settingsMutation.error ? (
        <p className="auth-error" role="alert">
          Settings could not be saved. Changes remain active for this visit.
        </p>
      ) : null}
      <label className="setting-row" htmlFor="render-quality">
        <span>
          <strong>Render quality</strong>
          <small>Balance detail and performance</small>
        </span>
        <select
          id="render-quality"
          value={preferences.graphicsQuality}
          onChange={(event) =>
            updatePreference(
              "graphicsQuality",
              event.target.value as PlayerSettings["graphicsQuality"],
            )
          }
        >
          <option value="low">Low</option>
          <option value="medium">Balanced</option>
          <option value="high">High</option>
        </select>
      </label>
      <label className="setting-slider" htmlFor="master-volume">
        <span>
          Master volume <strong>{Math.round(preferences.masterVolume * 100)}%</strong>
        </span>
        <input
          id="master-volume"
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={preferences.masterVolume}
          onChange={(event) => updatePreference("masterVolume", Number(event.target.value))}
        />
      </label>
      <label className="setting-slider" htmlFor="music-volume">
        <span>
          Music volume <strong>{Math.round(preferences.musicVolume * 100)}%</strong>
        </span>
        <input
          id="music-volume"
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={preferences.musicVolume}
          onChange={(event) => updatePreference("musicVolume", Number(event.target.value))}
        />
      </label>
      <label className="setting-slider" htmlFor="effects-volume">
        <span>
          Sound effects <strong>{Math.round(preferences.soundEffectsVolume * 100)}%</strong>
        </span>
        <input
          id="effects-volume"
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={preferences.soundEffectsVolume}
          onChange={(event) => updatePreference("soundEffectsVolume", Number(event.target.value))}
        />
      </label>
      <label className="setting-slider" htmlFor="mouse-sensitivity">
        <span>
          Mouse sensitivity <strong>{preferences.mouseSensitivity.toFixed(2)}×</strong>
        </span>
        <input
          id="mouse-sensitivity"
          type="range"
          min="0.25"
          max="3"
          step="0.05"
          value={preferences.mouseSensitivity}
          onChange={(event) => updatePreference("mouseSensitivity", Number(event.target.value))}
        />
      </label>
      <label className="setting-slider" htmlFor="camera-sensitivity">
        <span>
          Camera sensitivity <strong>{preferences.cameraSensitivity.toFixed(2)}×</strong>
        </span>
        <input
          id="camera-sensitivity"
          type="range"
          min="0.25"
          max="3"
          step="0.05"
          value={preferences.cameraSensitivity}
          onChange={(event) => updatePreference("cameraSensitivity", Number(event.target.value))}
        />
      </label>
      <label className="setting-row" htmlFor="invert-y">
        <span>
          <strong>Invert Y-axis</strong>
          <small>Reverse vertical camera movement</small>
        </span>
        <input
          id="invert-y"
          type="checkbox"
          checked={preferences.invertY}
          onChange={(event) => updatePreference("invertY", event.target.checked)}
        />
      </label>
      <label className="setting-slider" htmlFor="camera-distance">
        <span>
          Camera distance <strong>{camera.distance.toFixed(1)} m</strong>
        </span>
        <input
          id="camera-distance"
          type="range"
          min="3.5"
          max="12"
          step="0.5"
          value={camera.distance}
          onChange={(event) => setCameraDistance(Number(event.target.value))}
        />
      </label>
      <label className="setting-slider" htmlFor="camera-height">
        <span>
          Camera height <strong>{camera.height.toFixed(1)} m</strong>
        </span>
        <input
          id="camera-height"
          type="range"
          min="0.5"
          max="2.5"
          step="0.1"
          value={camera.height}
          onChange={(event) => setCameraHeight(Number(event.target.value))}
        />
      </label>
      <label className="setting-row map-debug-toggle" htmlFor="map-debug">
        <span>
          <strong>Map data debug</strong>
          <small>Highlight layers and show source labels</small>
        </span>
        <input id="map-debug" type="checkbox" checked={mapDebug} onChange={toggleMapDebug} />
      </label>
      <label className="setting-row" htmlFor="ambient-audio">
        <span>
          <strong>Town ambience</strong>
          <small>Optional synthesized wind and distant street hum</small>
        </span>
        <input
          id="ambient-audio"
          type="checkbox"
          checked={ambientAudioEnabled}
          onChange={(event) => setAmbientAudioPreference(event.target.checked)}
        />
      </label>
      <label className="setting-slider" htmlFor="ambient-volume">
        <span>
          Ambient volume <strong>{Math.round(ambientAudioVolume * 100)}%</strong>
        </span>
        <input
          id="ambient-volume"
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={ambientAudioVolume}
          onChange={(event) => updatePreference("masterVolume", Number(event.target.value))}
        />
      </label>
      {ambientAudioError ? (
        <p className="audio-error" role="alert">
          {ambientAudioError}
        </p>
      ) : null}
      <a
        className="map-credit-link"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
      >
        © OpenStreetMap contributors · ODbL 1.0
      </a>
      <p className="dialog-note">Visual quality and follow-camera framing update immediately.</p>
    </section>
  );
}

function MenuPanel() {
  const status = useGameStore((state) => state.status);
  const setStatus = useGameStore((state) => state.setStatus);
  const mapLoadStatus = useGameStore((state) => state.mapLoadStatus);
  const setPlayerSpawnPosition = useGameStore((state) => state.setPlayerSpawnPosition);
  const setSavedGamePosition = useGameStore((state) => state.setSavedGamePosition);
  const showControls = useGameStore((state) => state.showControls);
  const toggleControls = useGameStore((state) => state.toggleControls);
  const player = useAuthStore((state) => state.player);
  const clearAuth = useAuthStore((state) => state.clear);
  const queryClient = useQueryClient();
  const savedGameQuery = useQuery({
    queryKey: ["player", "game-state"],
    queryFn: () => apiRequest<SavedGameState | null>("/player/game-state"),
  });
  const logoutMutation = useMutation({
    mutationFn: () => apiRequest<{ loggedOut: boolean }>("/auth/logout", { method: "POST" }),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["player"] });
      clearAuth();
    },
  });
  const startNewGame = () => {
    if (
      savedGameQuery.data &&
      !window.confirm(
        "Start a new game? Your current saved position will be replaced after your next save.",
      )
    ) {
      return;
    }
    setPlayerSpawnPosition(useGameStore.getState().player.spawnPosition);
    setStatus("playing");
  };
  const continueGame = () => {
    const saved = savedGameQuery.data;
    if (!saved) return;
    if (saved.recovered || mapLoadStatus === "ready") {
      setPlayerSpawnPosition(
        saved.recovered ? useGameStore.getState().player.spawnPosition : saved.position,
        saved.recovered ? 0 : saved.rotationY,
      );
    } else {
      setSavedGamePosition(saved.position, saved.rotationY);
    }
    setStatus("playing");
  };

  return (
    <div className="menu-layout">
      <header className="topbar">
        <div className="wordmark">
          <span className="wordmark-mark">V</span> VIRTUAL <b>BILIMORA</b>
        </div>
        <span className="location-tag">
          <span className="live-dot" /> GUJARAT, INDIA
        </span>
      </header>
      <section className="hero-copy">
        <span className="eyebrow">
          <span className="eyebrow-line" /> A NEW PERSPECTIVE ON HOME
        </span>
        <h1>
          Find your way
          <br />
          to <em>Bilimora.</em>
        </h1>
        <p className="hero-description">
          A living world inspired by the rhythms, colors, and quiet beauty of South Gujarat.
        </p>
        {status === "settings" ? (
          <SettingsPanel onBack={() => setStatus("mainMenu")} />
        ) : status === "profile" ? (
          <ProfilePanel onBack={() => setStatus("mainMenu")} />
        ) : showControls ? (
          <ControlsPanel onClose={toggleControls} />
        ) : (
          <div className="menu-actions">
            <button
              className="primary-button"
              onClick={continueGame}
              disabled={!savedGameQuery.data || savedGameQuery.isPending}
            >
              <Icon name="play" /> Continue your visit <span className="button-arrow">↗</span>
            </button>
            <button className="secondary-button" onClick={startNewGame}>
              <Icon name="play" /> Begin exploring
            </button>
            <button className="secondary-button" onClick={() => setStatus("settings")}>
              <Icon name="settings" /> Settings
            </button>
            <button className="secondary-button" onClick={() => setStatus("profile")}>
              Explorer profile
            </button>
            <button
              className="text-button"
              onClick={() => logoutMutation.mutate()}
              disabled={logoutMutation.isPending}
            >
              {logoutMutation.isPending
                ? "Signing out…"
                : `Log out · ${player?.username ?? "player"}`}
            </button>
            <button className="text-button" onClick={toggleControls}>
              How to explore <span>→</span>
            </button>
            {savedGameQuery.error ? (
              <p className="auth-error" role="alert">
                Saved progress is unavailable. Retry by returning to this menu.
              </p>
            ) : null}
            {!savedGameQuery.isPending && !savedGameQuery.data ? (
              <p className="dialog-note">
                Begin exploring to create your first save. Continue your visit becomes available
                afterward.
              </p>
            ) : null}
            {savedGameQuery.data?.recovered ? (
              <p className="auth-error" role="status">
                The saved position was outside safe Bilimora bounds. Continue your visit will
                recover at the starting point.
              </p>
            ) : null}
            {logoutMutation.error ? (
              <p className="auth-error" role="alert">
                Could not sign out. Please retry.
              </p>
            ) : null}
          </div>
        )}
      </section>
      <footer className="bottom-bar">
        <div>
          <span className="footer-label">YOU ARE EXPLORING</span>
          <strong>{defaultBilimoraMapConfig.regionName}</strong>
        </div>
        <div className="footer-coordinate">
          <span>{defaultBilimoraMapConfig.origin.latitude.toFixed(4)}° N</span>
          <i /> <span>{defaultBilimoraMapConfig.origin.longitude.toFixed(4)}° E</span>
        </div>
        <span className="version-tag">OPENSTREETMAP · ODbL 1.0</span>
      </footer>
    </div>
  );
}

function GameHud({
  onSave,
  saveState,
}: {
  onSave: () => void;
  saveState: "idle" | "saving" | "saved" | "error";
}) {
  const motion = useGameStore((state) => state.player.motion);
  const grounded = useGameStore((state) => state.player.grounded);
  const position = useGameStore((state) => state.player.position);
  const mapDebug = useGameStore((state) => state.mapDebug);
  const featureCounts = useGameStore((state) => state.mapFeatureCounts);
  const ambientAudioEnabled = useGameStore((state) => state.ambientAudioEnabled);
  const setStatus = useGameStore((state) => state.setStatus);
  const coordinates = worldToLatLon(position, defaultBilimoraMapConfig.origin);
  const movementLabel =
    motion === "idle"
      ? "Exploring"
      : motion === "walking"
        ? "Walking"
        : motion === "running"
          ? "On the move"
          : motion === "jumping"
            ? "Jumping"
            : "In motion";

  return (
    <div className="game-hud" aria-label="City exploration controls and status">
      <div className="hud-header">
        <div className="hud-world-status">
          <span className="live-dot" />
          <span>{defaultBilimoraMapConfig.regionName}</span>
          <i />
          <span>{movementLabel}</span>
        </div>
        <button className="hud-pause-button" onClick={() => setStatus("paused")}>
          <Icon name="pause" /> Pause walk <kbd>ESC</kbd>
        </button>
        <button className="hud-save-button" onClick={onSave} disabled={saveState === "saving"}>
          {saveState === "saving" ? "SAVING…" : "SAVE JOURNEY"}
        </button>
        <button
          className="hud-audio-button"
          onClick={() => setAmbientAudioPreference(!ambientAudioEnabled)}
          aria-label={ambientAudioEnabled ? "Mute ambience" : "Enable ambience"}
          title={ambientAudioEnabled ? "Mute ambience" : "Enable ambience"}
        >
          {ambientAudioEnabled ? "SOUND ON" : "SOUND OFF"}
        </button>
      </div>
      <div className={`hud-save-status save-${saveState}`} role="status" aria-live="polite">
        {saveState === "saving"
          ? "Saving progress…"
          : saveState === "error"
            ? "Save failed · retry"
            : saveState === "saved"
              ? "Progress saved"
              : "Autosave every 45s"}
      </div>
      <div className="hud-status" role="status" aria-live="polite">
        <span className={grounded ? "ground-indicator" : "ground-indicator airborne"} />
        {grounded ? "On the ground" : motion === "jumping" ? "Jumping" : "Airborne"}
      </div>
      <div className="hud-position" data-player-position>
        {coordinates.latitude.toFixed(5)}° N <i /> {coordinates.longitude.toFixed(5)}° E
      </div>
      <div className="hud-controls">
        <div className="hud-control-row">
          <span>WALK</span>
          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd>
        </div>
        <div className="hud-control-row">
          <span>HURRY</span>
          <kbd>SHIFT</kbd>
          <span>JUMP</span>
          <kbd>SPACE</kbd>
        </div>
        <div className="hud-control-row">
          <span>LOOK</span>
          <kbd>DRAG</kbd>
          <span>ZOOM</span>
          <kbd>SCROLL</kbd>
        </div>
      </div>
      {mapDebug && featureCounts ? (
        <div className="map-debug-panel" role="status" aria-label="Map data layer counts">
          <strong>OSM LAYERS</strong>
          <span>Roads {featureCounts.roads}</span>
          <span>Railways {featureCounts.railways}</span>
          <span>Buildings {featureCounts.buildings}</span>
          <span>
            Heights: {defaultBilimoraMapMetadata.buildingAttributes.osmHeights} OSM /{" "}
            {defaultBilimoraMapMetadata.buildingAttributes.estimatedHeights} estimated
          </span>
          <span>
            Green / water {featureCounts.greenAreas} / {featureCounts.waterBodies}
          </span>
        </div>
      ) : null}
      <a
        className="hud-map-credit"
        href="https://www.openstreetmap.org/copyright"
        target="_blank"
        rel="noreferrer"
        onClick={(event) => event.stopPropagation()}
      >
        © OpenStreetMap contributors · ODbL 1.0
      </a>
    </div>
  );
}

function PausePanel({
  onSave,
  onExit,
  saveState,
}: {
  onSave: () => void;
  onExit: () => void;
  saveState: "idle" | "saving" | "saved" | "error";
}) {
  const setStatus = useGameStore((state) => state.setStatus);

  return (
    <div className="pause-overlay">
      <section
        className="dialog-card pause-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-title"
      >
        <span className="eyebrow">TAKE A MOMENT</span>
        <h2 id="pause-title">Take a breather</h2>
        <p className="dialog-note">Your visit is paused. Your progress stays safe.</p>
        <div className="pause-actions">
          <button className="secondary-button" onClick={onSave} disabled={saveState === "saving"}>
            {saveState === "saving" ? "Saving…" : "Save journey"}
          </button>
          <button className="primary-button" onClick={() => setStatus("playing")}>
            <Icon name="play" /> Resume exploring
          </button>
          <button className="secondary-button" onClick={onExit} disabled={saveState === "saving"}>
            Return to menu
          </button>
          {saveState === "error" ? (
            <p className="auth-error" role="alert">
              Could not save. Your local game remains active; retry before leaving.
            </p>
          ) : null}
        </div>
      </section>
    </div>
  );
}

export function GameApp() {
  const status = useGameStore((state) => state.status);
  const activeVehicleId = useVehicleStore((state) => state.activeVehicleId);
  const mapLoadStatus = useGameStore((state) => state.mapLoadStatus);
  const setStatus = useGameStore((state) => state.setStatus);
  const authStatus = useAuthStore((state) => state.status);
  const resetPasswordRequested = new URLSearchParams(window.location.search).has("resetPassword");
  const setPlayer = useAuthStore((state) => state.setPlayer);
  const clearAuth = useAuthStore((state) => state.clear);
  const authNotice = useAuthStore((state) => state.notice);
  const setAuthNotice = useAuthStore((state) => state.setNotice);
  const queryClient = useQueryClient();
  const lastSavedPosition = useRef("");
  const [emailNotice, setEmailNotice] = useState("");
  const authQuery = useQuery({
    queryKey: ["auth", "me"],
    queryFn: () => apiRequest<Player>("/auth/me"),
    enabled: authStatus === "initializing",
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
  const savedStateQuery = useQuery({
    queryKey: ["player", "game-state"],
    queryFn: () => apiRequest<SavedGameState | null>("/player/game-state"),
    enabled: authStatus === "authenticated",
  });
  const saveMutation = useMutation({
    mutationFn: (body: { worldId: string; x: number; y: number; z: number; rotationY: number }) =>
      apiRequest<SavedGameState>("/player/game-state", {
        method: "PUT",
        body: JSON.stringify(body),
      }),
  });
  const saveInFlight = useRef(false);

  useEffect(() => {
    if (authQuery.data) setPlayer(authQuery.data);
    else if (authQuery.isError) clearAuth();
  }, [authQuery.data, authQuery.isError, clearAuth, setPlayer]);

  useEffect(() => {
    const verificationToken = new URLSearchParams(window.location.search).get("verifyEmail");
    if (!verificationToken) return;
    void apiRequest<{ verified: boolean }>("/auth/verify-email", {
      method: "POST",
      body: JSON.stringify({ token: verificationToken }),
    })
      .then(() => {
        setEmailNotice("Email verified.");
        setAuthNotice("Email verified.");
        const current = useAuthStore.getState().player;
        if (current) setPlayer({ ...current, emailVerified: true });
      })
      .catch(() => {
        setEmailNotice("This email verification link is invalid or expired.");
        setAuthNotice("This email verification link is invalid or expired.");
      })
      .finally(() => {
        const url = new URL(window.location.href);
        url.searchParams.delete("verifyEmail");
        window.history.replaceState({}, "", url);
      });
  }, [setAuthNotice, setPlayer]);

  useEffect(() => {
    const saved = savedStateQuery.data;
    if (saved)
      lastSavedPosition.current = JSON.stringify({ ...saved.position, rotationY: saved.rotationY });
  }, [savedStateQuery.data]);

  const saveGame = useCallback(
    async (force = false) => {
      const game = useGameStore.getState();
      if (game.mapLoadStatus !== "ready" || (game.status !== "playing" && game.status !== "paused"))
        return false;
      const { position, rotationY } = game.player;
      const body = {
        worldId: defaultBilimoraMapConfig.worldId,
        x: position.x,
        y: position.y,
        z: position.z,
        rotationY,
      };
      const fingerprint = JSON.stringify({ x: body.x, y: body.y, z: body.z, rotationY });
      if (!force && fingerprint === lastSavedPosition.current) return true;
      if (saveInFlight.current) return false;
      saveInFlight.current = true;
      try {
        const saved = await saveMutation.mutateAsync(body);
        lastSavedPosition.current = fingerprint;
        queryClient.setQueryData(["player", "game-state"], saved);
        return true;
      } catch {
        return false;
      } finally {
        saveInFlight.current = false;
      }
    },
    [queryClient, saveMutation.mutateAsync],
  );

  useEffect(() => {
    if (status === "paused") void saveGame();
  }, [status, saveGame]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (useGameStore.getState().status === "playing") void saveGame();
    }, 45_000);
    const onPageHide = () => {
      const current = useGameStore.getState();
      if ((current.status !== "playing" && current.status !== "paused") || saveInFlight.current)
        return;
      const position = current.player.position;
      void apiRequest<SavedGameState>("/player/game-state", {
        method: "PUT",
        body: JSON.stringify({
          worldId: defaultBilimoraMapConfig.worldId,
          x: position.x,
          y: position.y,
          z: position.z,
          rotationY: current.player.rotationY,
        }),
        keepalive: true,
      }).catch(() => undefined);
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("pagehide", onPageHide);
    };
  }, [saveGame]);

  const returnToMenu = async () => {
    const saved = await saveGame(true);
    if (saved) setStatus("mainMenu");
  };

  if (resetPasswordRequested) return <AuthScreen />;
  if (authStatus === "initializing") {
    return (
      <main className="auth-loading" role="status">
        <span className="loading-mark">VB</span>
        <p>Checking your saved world…</p>
      </main>
    );
  }
  if (authStatus === "anonymous") return <AuthScreen />;

  return (
    <main className="game-shell">
      <GameCanvas />
      <InteractionInput />
      <VehicleInput />
      <MissionManager />
      {activeVehicleId ? <VehicleAudio vehicleId={activeVehicleId} /> : null}
      <div className={`scene-vignette ${status === "playing" ? "playing-vignette" : ""}`} />
      {status === "loading" ? <LoadingScreen /> : null}
      {status === "error" ? <ErrorScreen /> : null}
      {status === "mainMenu" || status === "settings" || status === "profile" ? (
        <MenuPanel />
      ) : null}
      {emailNotice || authNotice ? (
        <div className="email-notice" role="status">
          {emailNotice || authNotice}
          <button
            aria-label="Dismiss message"
            onClick={() => {
              setEmailNotice("");
              setAuthNotice(null);
            }}
          >
            ×
          </button>
        </div>
      ) : null}
      {status === "playing" ? (
        <GameHud
          onSave={() => void saveGame(true)}
          saveState={
            saveMutation.isPending
              ? "saving"
              : saveMutation.error
                ? "error"
                : saveMutation.isSuccess
                  ? "saved"
                  : "idle"
          }
        />
      ) : null}
      {status === "playing" && mapLoadStatus !== "ready" && mapLoadStatus !== "error" ? (
        <MapLoadingScreen />
      ) : null}
      {status === "playing" && mapLoadStatus === "error" ? <MapErrorPanel /> : null}
      {status === "playing" ? <InteractionOverlay /> : null}
      {status === "playing" ? <VehicleHUD /> : null}
      {status === "paused" ? (
        <>
          <GameHud
            onSave={() => void saveGame(true)}
            saveState={
              saveMutation.isPending
                ? "saving"
                : saveMutation.error
                  ? "error"
                  : saveMutation.isSuccess
                    ? "saved"
                    : "idle"
            }
          />
          <PausePanel
            onSave={() => void saveGame(true)}
            onExit={() => void returnToMenu()}
            saveState={
              saveMutation.isPending
                ? "saving"
                : saveMutation.error
                  ? "error"
                  : saveMutation.isSuccess
                    ? "saved"
                    : "idle"
            }
          />
        </>
      ) : null}
    </main>
  );
}
