import { useEffect, useState } from "react";
import type { GameCoordinate, PlayerMission } from "@virtual-bilimora/shared-types";
import { distanceToObjective, getActiveObjective } from "../core/MissionEngine";
import { useMissionStore } from "../stores/mission-store";
import { useVehicleStore } from "@/game/vehicles/stores/vehicle-store";

export function MissionTracker({
  playerPosition,
  playerRotation,
  onToggle,
}: {
  playerPosition: GameCoordinate;
  playerRotation: number;
  onToggle: () => void;
}) {
  const showTracker = useMissionStore((state) => state.showTracker);
  const missions = useMissionStore((state) => state.playerMissions);
  const tracked = missions.find(
    ({ status, tracked: isTracked }) => status === "active" && isTracked,
  );
  const activeObjective = tracked
    ? getActiveObjective(tracked.mission, tracked.objectives)
    : undefined;
  const progress = tracked?.objectives.find(({ status }) => status === "active");
  const [vehiclePosition, setVehiclePosition] = useState<GameCoordinate | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      const vehicleId = useVehicleStore.getState().activeVehicleId;
      const pose = vehicleId ? useVehicleStore.getState().runtimes[vehicleId]?.getPose() : null;
      if (!pose) {
        setVehiclePosition(null);
        return;
      }
      setVehiclePosition((current) =>
        current &&
        Math.round(current.x * 10) === Math.round(pose.position.x * 10) &&
        Math.round(current.z * 10) === Math.round(pose.position.z * 10)
          ? current
          : pose.position,
      );
    }, 400);
    return () => window.clearInterval(interval);
  }, []);

  if (!showTracker || !tracked || !activeObjective) {
    return (
      <button className="mission-tracker-show" onClick={onToggle}>
        {showTracker ? "No active story" : "Show field guide"}
      </button>
    );
  }
  const position = vehiclePosition ?? playerPosition;
  const distance = distanceToObjective(activeObjective, position);
  const marker = "location" in activeObjective ? activeObjective.location : null;
  const direction =
    marker && distance !== null
      ? (Math.atan2(marker.x - position.x, position.z - marker.z) - playerRotation) *
        (180 / Math.PI)
      : 0;
  return (
    <aside className="mission-tracker" aria-label="Tracked mission">
      <div className="mission-tracker-heading">
        <span className="eyebrow">CURRENT MISSION</span>
        <button onClick={onToggle} aria-label="Hide mission tracker">
          −
        </button>
      </div>
      <strong className="mission-tracker-title">{tracked.mission.title}</strong>
      <p>{activeObjective.description}</p>
      <div className="mission-tracker-progress" aria-label="Objective progress">
        <span>
          {progress?.currentProgress ?? 0} / {progress?.requiredProgress ?? 1}
        </span>
        <span className="mission-tracker-progress-track">
          <i
            style={{
              width: `${Math.min(100, ((progress?.currentProgress ?? 0) / (progress?.requiredProgress ?? 1)) * 100)}%`,
            }}
          />
        </span>
      </div>
      {distance !== null ? (
        <div className="mission-tracker-destination" aria-live="polite">
          <span
            className="mission-direction-arrow"
            style={{ transform: `rotate(${direction}deg)` }}
          >
            ↑
          </span>
          {Math.round(distance)} m to destination
        </div>
      ) : null}
    </aside>
  );
}

export function getTrackedMission(missions: PlayerMission[]): PlayerMission | undefined {
  return missions.find(({ status, tracked }) => status === "active" && tracked);
}
