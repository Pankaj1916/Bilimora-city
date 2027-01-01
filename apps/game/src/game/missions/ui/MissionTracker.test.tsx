import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultMissionCatalog } from "@virtual-bilimora/game-config";
import type { PlayerMission } from "@virtual-bilimora/shared-types";
import { useMissionStore } from "../stores/mission-store";
import { MissionTracker } from "./MissionTracker";

afterEach(() => {
  cleanup();
  useMissionStore.getState().reset();
});

describe("MissionTracker", () => {
  it("shows objective progress and distance for the tracked mission", () => {
    const mission = defaultMissionCatalog[0]!;
    const playerMission: PlayerMission = {
      id: "player-mission-a",
      mission,
      status: "active",
      objectives: [
        {
          objectiveId: "visit-junction",
          status: "active",
          currentProgress: 0,
          requiredProgress: 1,
        },
      ],
      tracked: true,
      attempt: 1,
      acceptedAt: new Date().toISOString(),
      completedAt: null,
    };
    useMissionStore.getState().setPlayerMissions([playerMission]);
    render(
      <MissionTracker
        playerPosition={{ x: 0, y: 1, z: 0 }}
        playerRotation={0}
        onToggle={vi.fn()}
      />,
    );

    expect(screen.getByLabelText("Tracked mission")).toBeInTheDocument();
    expect(screen.getByText("Visit Bilimora Junction")).toBeInTheDocument();
    expect(screen.getByText(/\d+ m to destination/)).toBeInTheDocument();
  });

  it("supports hiding and restoring the mission tracker", () => {
    const mission = defaultMissionCatalog[0]!;
    useMissionStore.getState().setPlayerMissions([
      {
        id: "player-mission-a",
        mission,
        status: "active",
        objectives: [
          {
            objectiveId: "visit-junction",
            status: "active",
            currentProgress: 0,
            requiredProgress: 1,
          },
        ],
        tracked: true,
        attempt: 1,
        acceptedAt: new Date().toISOString(),
        completedAt: null,
      },
    ]);
    const onToggle = vi.fn(() => useMissionStore.getState().toggleTracker());
    render(
      <MissionTracker
        playerPosition={{ x: 0, y: 1, z: 0 }}
        playerRotation={0}
        onToggle={onToggle}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Hide mission tracker" }));
    expect(onToggle).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Show field guide" })).toBeInTheDocument();
  });
});
