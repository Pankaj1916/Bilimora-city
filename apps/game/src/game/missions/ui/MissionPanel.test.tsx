import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defaultMissionCatalog } from "@virtual-bilimora/game-config";
import type { MissionListItem, PlayerMission } from "@virtual-bilimora/shared-types";
import { useMissionStore } from "../stores/mission-store";
import { MissionPanel } from "./MissionPanel";

afterEach(() => {
  cleanup();
  useMissionStore.getState().reset();
});

describe("MissionPanel", () => {
  it("discovers and accepts an available mission from its details", () => {
    const mission = defaultMissionCatalog[0]!;
    const onAccept = vi.fn();
    const item: MissionListItem = { mission, status: "available", currentAttempt: null };
    render(
      <MissionPanel
        definitions={[item]}
        missions={[]}
        progression={{
          experience: 0,
          level: 1,
          experienceToNextLevel: 100,
          completedMissionCount: 0,
        }}
        loading={false}
        error={null}
        pending={false}
        onRetry={vi.fn()}
        onAccept={onAccept}
        onAbandon={vi.fn()}
        onTrack={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /explore the neighborhood/i }));
    expect(screen.getByText("Visit Bilimora Junction")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept mission" }));
    expect(onAccept).toHaveBeenCalledWith(mission.id);
  });

  it("shows persisted progress and allows tracking or abandoning an active mission", () => {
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
      tracked: false,
      attempt: 1,
      acceptedAt: new Date().toISOString(),
      completedAt: null,
    };
    const onTrack = vi.fn();
    const onAbandon = vi.fn();
    render(
      <MissionPanel
        definitions={[{ mission, status: "active", currentAttempt: playerMission }]}
        missions={[playerMission]}
        progression={null}
        loading={false}
        error={null}
        pending={false}
        onRetry={vi.fn()}
        onAccept={vi.fn()}
        onAbandon={onAbandon}
        onTrack={onTrack}
      />,
    );
    fireEvent.click(screen.getByRole("tab", { name: "active" }));
    fireEvent.click(screen.getByRole("button", { name: "Track mission" }));
    fireEvent.click(screen.getByRole("button", { name: "Abandon" }));
    expect(onTrack).toHaveBeenCalledWith(mission.id);
    expect(onAbandon).toHaveBeenCalledWith(mission.id);
  });
});
