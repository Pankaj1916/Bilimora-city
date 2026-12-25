import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useGameStore } from "../store/game-store";
import { GameApp } from "./GameApp";

vi.mock("../game/GameCanvas", () => ({ GameCanvas: () => null }));

describe("game menu", () => {
  afterEach(cleanup);

  beforeEach(() => {
    useGameStore.setState({ status: "mainMenu", quality: "high", showControls: false });
  });

  it("shows initialization progress before the world is ready", () => {
    useGameStore.setState({ status: "loading" });
    render(<GameApp />);
    expect(screen.getByRole("status", { name: "Loading Virtual Bilimora" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /enter the world/i })).not.toBeInTheDocument();
  });

  it("opens settings and applies render quality", () => {
    render(<GameApp />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "medium" } });
    expect(useGameStore.getState().quality).toBe("medium");
    fireEvent.click(screen.getByRole("button", { name: "Back to menu" }));
    expect(screen.getByRole("button", { name: /enter the world/i })).toBeInTheDocument();
  });

  it("enters, pauses, and resumes the prototype", () => {
    render(<GameApp />);
    fireEvent.click(screen.getByRole("button", { name: /enter the world/i }));
    expect(screen.getByText("WORLD PREVIEW")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByText("PREVIEW PAUSED")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /resume preview/i }));
    expect(screen.getByText("WORLD PREVIEW")).toBeInTheDocument();
  });

  it("explains the available camera controls", () => {
    render(<GameApp />);
    fireEvent.click(screen.getByRole("button", { name: /how to explore/i }));
    expect(screen.getByText("Look around")).toBeInTheDocument();
    expect(screen.getByText(/character movement is not part/i)).toBeInTheDocument();
  });
});
