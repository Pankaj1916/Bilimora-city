import { useEffect } from "react";
import type { ReactNode } from "react";
import { render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "../store/game-store";
import { GameCanvas } from "./GameCanvas";

const capability = vi.hoisted(() => ({ webgl: true }));

vi.mock("./capabilities", () => ({ supportsWebGL: () => capability.webgl }));
vi.mock("./GameScene", () => ({ GameScene: () => null }));
vi.mock("@react-three/fiber", () => ({
  Canvas: ({ children, onCreated }: { children: ReactNode; onCreated: () => void }) => {
    useEffect(() => onCreated(), [onCreated]);
    return <div data-testid="canvas-mock">{children}</div>;
  },
}));

describe("GameCanvas", () => {
  beforeEach(() => {
    capability.webgl = true;
    useGameStore.setState({ status: "loading" });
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
});
