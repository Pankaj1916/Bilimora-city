import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PropsWithChildren } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useGameStore } from "../store/game-store";
import { useAuthStore } from "../store/auth-store";
import { GameApp } from "./GameApp";

const audioControls = vi.hoisted(() => ({
  setAmbientAudioPreference: vi.fn(),
  changeAmbientAudioVolume: vi.fn(),
}));

vi.mock("../game/GameCanvas", () => ({ GameCanvas: () => null }));
vi.mock("../game/environment/audio/AmbientAudioControls", () => audioControls);

describe("game interface", () => {
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      status: "authenticated",
      player: {
        id: "test-player",
        email: "player@example.com",
        username: "player",
        emailVerified: true,
        createdAt: new Date().toISOString(),
        profile: { displayName: "Player", avatarUrl: null, bio: "" },
      },
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const path = String(input);
        const data = path.endsWith("/player/settings")
          ? {
              masterVolume: 0.8,
              musicVolume: 0.6,
              soundEffectsVolume: 0.8,
              graphicsQuality: "high",
              mouseSensitivity: 1,
              cameraSensitivity: 1,
              invertY: false,
            }
          : null;
        return new Response(
          JSON.stringify({ success: true, data, timestamp: new Date().toISOString() }),
          {
            status: 200,
            headers: { "Content-Type": "application/json" },
          },
        );
      }),
    );
    useGameStore.setState({
      status: "mainMenu",
      sceneError: null,
      quality: "high",
      showControls: false,
      mapLoadStatus: "ready",
      mapLoadProgress: 0,
      mapLoadError: null,
      savedSpawnPendingMapLoad: false,
      mapRetryVersion: 0,
      mapDebug: false,
      mapFeatureCounts: null,
      player: {
        spawnPosition: { x: 0, y: 1, z: 0 },
        position: { x: 0, y: 1, z: 0 },
        motion: "idle",
        grounded: true,
        rotationY: 0,
      },
    });
  });

  const createWrapper = () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return ({ children }: PropsWithChildren) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
  };
  const renderApp = () => render(<GameApp />, { wrapper: createWrapper() });

  it("shows initialization progress while the renderer is loading", () => {
    useGameStore.setState({ status: "loading" });
    renderApp();
    expect(screen.getByRole("status", { name: "Loading Virtual Bilimora" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /begin exploring/i })).not.toBeInTheDocument();
  });

  it("distinguishes a scene rendering failure from unsupported WebGL", () => {
    useGameStore.setState({ status: "error", sceneError: "Map geometry failed." });
    renderApp();

    expect(screen.getByRole("heading", { name: "The 3D world stopped while rendering." })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("Map geometry failed.");
  });

  it("opens settings and applies visual and camera preferences", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "medium" } });
    fireEvent.change(screen.getByLabelText(/Camera distance/), { target: { value: "9" } });
    fireEvent.click(screen.getByLabelText(/Map data debug/));
    expect(useGameStore.getState().quality).toBe("medium");
    expect(useGameStore.getState().camera.distance).toBe(9);
    expect(useGameStore.getState().mapDebug).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Back to menu" }));
    expect(screen.getByRole("button", { name: /continue your visit/i })).toBeInTheDocument();
  });

  it("starts or mutes optional ambience and adjusts its volume", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(screen.getByLabelText(/Town ambience/));
    fireEvent.change(screen.getByLabelText(/Ambient volume/), {
      target: { value: "0.75" },
    });

    expect(audioControls.setAmbientAudioPreference).toHaveBeenCalledWith(true);
    expect(audioControls.changeAmbientAudioVolume).toHaveBeenCalledWith(0.75);
  });

  it("exposes a mute control in the game HUD", () => {
    useGameStore.setState({ status: "playing" });
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: "Enable ambience" }));
    expect(audioControls.setAmbientAudioPreference).toHaveBeenCalledWith(true);
  });

  it("enters the playable HUD, pauses, and resumes", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: /begin exploring/i }));
    expect(screen.getByLabelText("City exploration controls and status")).toBeInTheDocument();
    expect(screen.getByText("WALK")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("dialog", { name: "Take a breather" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /resume exploring/i }));
    expect(screen.getByLabelText("City exploration controls and status")).toBeInTheDocument();
  });

  it("continues from the server-saved position and rotation", async () => {
    const saved = {
      worldId: "bilimora",
      worldName: "Virtual Bilimora",
      position: { x: 12.3, y: 1.1, z: -7.8 },
      rotationY: 0.75,
      playerLevel: 2,
      experience: 40,
      health: 100,
      savedAt: new Date().toISOString(),
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const path = String(input);
        const data = path.endsWith("/player/game-state") ? saved : null;
        return new Response(JSON.stringify({ success: true, data, timestamp: "" }), {
          status: 200,
        });
      }),
    );
    useGameStore.setState({ mapLoadStatus: "idle" });
    renderApp();
    const continueButton = await screen.findByRole("button", { name: /continue your visit/i });
    await waitFor(() => expect(continueButton).toBeEnabled());
    fireEvent.click(continueButton);
    expect(useGameStore.getState().status).toBe("playing");
    expect(useGameStore.getState().player.spawnPosition).toEqual(saved.position);
    expect(useGameStore.getState().player.rotationY).toBe(saved.rotationY);
    expect(useGameStore.getState().savedSpawnPendingMapLoad).toBe(true);
  });

  it("lets a new game start while the map loads", () => {
    useGameStore.setState({ mapLoadStatus: "idle" });
    renderApp();

    const newGameButton = screen.getByRole("button", { name: /begin exploring/i });
    expect(newGameButton).toBeEnabled();
    fireEvent.click(newGameButton);

    expect(useGameStore.getState().status).toBe("playing");
  });

  it("clears the in-memory player after server logout", async () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: /log out/i }));
    await waitFor(() => expect(useAuthStore.getState().status).toBe("anonymous"));
    expect(screen.getByRole("heading", { name: "Welcome back" })).toBeInTheDocument();
  });

  it("explains movement, jump, and camera controls", () => {
    renderApp();
    fireEvent.click(screen.getByRole("button", { name: /how to explore/i }));
    expect(screen.getByText("Move")).toBeInTheDocument();
    expect(screen.getByText("Jump")).toBeInTheDocument();
    expect(screen.getByText(/move relative to the camera/i)).toBeInTheDocument();
  });

  it("shows map loading progress and lets the player retry a failed map load", () => {
    useGameStore.setState({
      status: "playing",
      mapLoadStatus: "loading",
      mapLoadProgress: 0.6,
    });
    const { rerender } = render(<GameApp />, { wrapper: createWrapper() });
    expect(screen.getByRole("status", { name: "Loading Bilimora map" })).toHaveTextContent("60%");

    useGameStore.setState({
      mapLoadStatus: "error",
      mapLoadError: "The generated map asset is missing.",
    });
    rerender(<GameApp />);
    expect(screen.getByRole("alert")).toHaveTextContent("generated map asset is missing");
    fireEvent.click(screen.getByRole("button", { name: "Retry map load" }));
    expect(useGameStore.getState().mapRetryVersion).toBe(1);
    expect(useGameStore.getState().mapLoadStatus).toBe("idle");
  });

  it("credits OpenStreetMap in the game HUD", () => {
    useGameStore.setState({
      status: "playing",
      mapLoadStatus: "ready",
      mapFeatureCounts: {
        roads: 180,
        railways: 27,
        buildings: 30,
        greenAreas: 0,
        waterBodies: 0,
        landmarks: 44,
      },
    });
    renderApp();
    expect(
      screen.getByRole("link", { name: /OpenStreetMap contributors · ODbL 1.0/ }),
    ).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
  });
});
