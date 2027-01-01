import { useEffect } from "react";
import type { ReactNode } from "react";
import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "../store/game-store";
import { GameCanvas } from "./GameCanvas";

const capability = vi.hoisted(() => ({ webgl: true }));
const renderingFailure = vi.hoisted(() => ({ message: null as string | null }));

vi.mock("./capabilities", () => ({ supportsWebGL: () => capability.webgl }));
vi.mock("./GameScene", () => ({
  GameScene: () => {
    if (renderingFailure.message) throw new Error(renderingFailure.message);
    return null;
  },
}));
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children, onCreated }: { children: ReactNode; onCreated: () => void }) => {
    useEffect(() => onCreated(), [onCreated]);
    return <div data-testid="canvas-mock">{children}</div>;
  },
}));

describe("GameCanvas", () => {
  beforeEach(() => {
    capability.webgl = true;
    renderingFailure.message = null;
    useGameStore.setState({ status: "loading", sceneError: null });
  });

  it("marks the world ready when canvas initialization succeeds", async () => {
    render(<GameCanvas />);
    await waitFor(() => expect(useGameStore.getState().status).toBe("mainMenu"));
  });

  it("reports unsupported WebGL instead of claiming initialization succeeded", async () => {
    capability.webgl = false;
    render(<GameCanvas />);
    await waitFor(() => expect(useGameStore.getState().status).toBe("error"));
  });

  it("preserves the scene error when rendering fails", async () => {
    renderingFailure.message = "Map geometry failed.";
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    useGameStore.setState({ status: "playing" });

    render(<GameCanvas />);

    await waitFor(() => {
      expect(useGameStore.getState().status).toBe("error");
      expect(useGameStore.getState().sceneError).toBe("Map geometry failed.");
    });
  });
});
