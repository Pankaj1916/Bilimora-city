import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useGameStore } from "@/store/game-store";
import type { InteractionTarget } from "@/game/interaction/core/InteractionTypes";
import { useInteractionStore } from "@/game/interaction/stores/interaction-store";
import { useVehicleStore } from "@/game/vehicles/stores/vehicle-store";
import { VehicleInput } from "@/game/vehicles/components/VehicleInput";
import { InteractionInput, InteractionOverlay } from "./InteractionOverlay";

const target: InteractionTarget = {
  enabled: true,
  position: { x: 0, y: 0, z: 0 },
  metadata: {
    id: "sample-guide",
    worldId: "bilimora",
    kind: "talk",
    displayName: "Bilimora guide (demo)",
    prompt: "Talk",
    category: "Dialogue demo",
    description: "A sample interaction.",
    source: "gameplay-demo",
    range: 3,
    dialogue: [
      { speaker: "Guide", text: "Hello, visitor." },
      {
        speaker: "Guide",
        text: "Choose a topic.",
        choices: [{ label: "Interaction controls", response: "Press E near an object." }],
      },
    ],
  },
};

describe("interaction overlay and input priority", () => {
  afterEach(() => {
    cleanup();
    useInteractionStore.getState().reset();
    useVehicleStore.getState().reset();
    useGameStore.setState({ status: "mainMenu" });
  });

  it("shows the nearby prompt and opens a dialogue with E", () => {
    useGameStore.setState({ status: "playing" });
    useInteractionStore.getState().setNearby(target);
    render(
      <>
        <InteractionInput />
        <InteractionOverlay />
      </>,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Talk");
    fireEvent.keyDown(window, { code: "KeyE", key: "e" });
    expect(screen.getByRole("dialog")).toHaveTextContent("Hello, visitor.");
  });

  it("ignores repeat and text-field input, and Escape closes before pausing", () => {
    useGameStore.setState({ status: "playing" });
    useInteractionStore.getState().setNearby(target);
    render(
      <>
        <InteractionInput />
        <InteractionOverlay />
        <input aria-label="Text field" />
      </>,
    );
    fireEvent.keyDown(window, { code: "KeyE", key: "e", repeat: true });
    expect(screen.queryByRole("dialog")).toBeNull();
    fireEvent.keyDown(screen.getByLabelText("Text field"), { code: "KeyE", key: "e" });
    expect(screen.queryByRole("dialog")).toBeNull();

    useInteractionStore.getState().activate(target);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(useGameStore.getState().status).toBe("playing");
    fireEvent.keyDown(window, { key: "Escape" });
    expect(useGameStore.getState().status).toBe("paused");
  });

  it("shows dialogue choices and renders the selected structured response", () => {
    useGameStore.setState({ status: "playing" });
    useInteractionStore.getState().activate(target);
    render(<InteractionOverlay />);
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.click(screen.getByRole("button", { name: "Interaction controls" }));
    expect(screen.getByText("Press E near an object.")).toBeInTheDocument();
  });

  it("enters the nearby vehicle instead of opening a generic interaction", () => {
    useGameStore.setState({ status: "playing" });
    useVehicleStore.getState().register(
      "car-1",
      {
        category: "car",
        displayName: "Compact hatchback",
        getPose: () => ({
          position: { x: 0, y: 0.8, z: 0 },
          rotationY: 0,
          speedKph: 0,
          health: 100,
        }),
        getSeatPosition: () => ({ x: 0, y: 0.8, z: 0 }),
        findSafeExit: () => ({ x: 2, y: 1, z: 0 }),
        saveState: async () => undefined,
      },
      100,
    );
    useInteractionStore.getState().setNearby({
      enabled: true,
      position: { x: 0, y: 0, z: 0 },
      metadata: {
        id: "vehicle-target-car-1",
        worldId: "bilimora",
        kind: "vehicle",
        vehicleId: "car-1",
        displayName: "Compact hatchback",
        prompt: "Enter vehicle",
        category: "car",
        description: "Drive the vehicle.",
        source: "gameplay-demo",
        range: 3.2,
      },
    });
    render(
      <>
        <InteractionInput />
        <VehicleInput />
        <InteractionOverlay />
      </>,
    );

    fireEvent.keyDown(window, { code: "KeyE", key: "e" });

    expect(useVehicleStore.getState().activeVehicleId).toBe("car-1");
    expect(useVehicleStore.getState().vehicleMode).toBe("enteringVehicle");
    expect(useInteractionStore.getState().active).toBeNull();
    expect(useInteractionStore.getState().nearby).toBeNull();

    useVehicleStore.getState().completeEnter("car-1");
    fireEvent.keyDown(window, { code: "KeyE", key: "e" });
    expect(useVehicleStore.getState().vehicleMode).toBe("exitingVehicle");
  });
});
