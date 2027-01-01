import { useCallback, useEffect, useRef } from "react";
import type {
  MissionGameplayEventType,
  MissionObjectiveDefinition,
} from "@virtual-bilimora/shared-types";
import { useAuthStore } from "@/store/auth-store";
import { useGameStore } from "@/store/game-store";
import { apiRequest } from "@/services/api-client";
import { useInteractionStore } from "@/game/interaction/stores/interaction-store";
import { savePlayerVehicleState, useVehicleStore } from "@/game/vehicles/stores/vehicle-store";
import { getActiveObjective } from "../core/MissionEngine";
import { useMissionStore } from "../stores/mission-store";
import { useMissions } from "../hooks/useMissions";
import { MissionPanel } from "../ui/MissionPanel";
import { MissionTracker } from "../ui/MissionTracker";
import { MissionNotification } from "../ui/MissionNotification";
import { MissionCompleteScreen } from "../ui/MissionCompleteScreen";
import { isTextInputTarget } from "@/game/interaction/core/InteractionTypes";
import "../ui/missions.css";

const eventForObjective: Partial<
  Record<MissionObjectiveDefinition["type"], MissionGameplayEventType>
> = {
  "reach-location": "reach-location",
  "interact-with-object": "interact",
  "inspect-landmark": "inspect",
  "enter-building": "enter-building",
  "collect-item": "collect-item",
  "deliver-item": "deliver-item",
  "enter-vehicle": "enter-vehicle",
  "reach-vehicle-checkpoint": "vehicle-checkpoint",
};

export function MissionManager() {
  const playerId = useAuthStore((state) => state.player?.id ?? "");
  const status = useGameStore((state) => state.status);
  const position = useGameStore((state) => state.player.position);
  const rotationY = useGameStore((state) => state.player.rotationY);
  const missions = useMissionStore((state) => state.playerMissions);
  const journalOpen = useMissionStore((state) => state.journalOpen);
  const setJournalOpen = useMissionStore((state) => state.openJournal);
  const closeJournal = useMissionStore((state) => state.closeJournal);
  const interactions = useInteractionStore((state) => state.active);
  const query = useMissions(playerId);
  const inFlight = useRef(new Set<string>());
  const claimsInFlight = useRef(new Set<string>());
  const retryAfter = useRef(new Map<string, number>());
  const acceptedTriggers = useRef(new Set<string>());
  const locationEntries = useRef(new Set<string>());
  const activePlayerId = useRef(playerId);

  useEffect(() => {
    if (activePlayerId.current === playerId) return;
    activePlayerId.current = playerId;
    useMissionStore.getState().reset();
    inFlight.current.clear();
    claimsInFlight.current.clear();
    retryAfter.current.clear();
    acceptedTriggers.current.clear();
    locationEntries.current.clear();
  }, [playerId]);

  const claimMission = useCallback(
    async (missionId: string, missionTitle: string) => {
      if (claimsInFlight.current.has(missionId)) return;
      claimsInFlight.current.add(missionId);
      try {
        await query.claimCompletion(missionId);
      } catch (error) {
        useMissionStore.getState().notify({
          id: `mission-claim-error:${missionId}:${Date.now()}`,
          title: "Mission rewards are not ready",
          message: error instanceof Error ? error.message : `Could not complete ${missionTitle}.`,
          tone: "info",
        });
      } finally {
        claimsInFlight.current.delete(missionId);
      }
    },
    [query.claimCompletion],
  );

  const submitObjective = useCallback(
    async (
      missionId: string,
      attempt: number,
      objective: MissionObjectiveDefinition,
      eventType: MissionGameplayEventType,
      eventTargetId?: string,
      itemId?: string,
      vehicleId?: string,
    ) => {
      const key = `${missionId}:${attempt}:${objective.id}`;
      if (
        inFlight.current.has(key) ||
        acceptedTriggers.current.has(key) ||
        (retryAfter.current.get(key) ?? 0) > Date.now()
      ) {
        return;
      }
      inFlight.current.add(key);
      try {
        const player = useGameStore.getState().player;
        await apiRequest("/player/game-state", {
          method: "PUT",
          body: JSON.stringify({
            worldId: "bilimora",
            x: player.position.x,
            y: player.position.y,
            z: player.position.z,
            rotationY: player.rotationY,
          }),
        });
        if (vehicleId) {
          const runtime = useVehicleStore.getState().runtimes[vehicleId];
          if (runtime) await savePlayerVehicleState(vehicleId, runtime.getPose());
        }
        const result = await query.sendEvent(missionId, {
          eventId: crypto.randomUUID(),
          objectiveId: objective.id,
          eventType,
          ...(eventTargetId ? { targetId: eventTargetId } : {}),
          ...(itemId ? { itemId } : {}),
          ...(vehicleId ? { vehicleId } : {}),
        });
        if (
          result.mission.objectives.find(({ objectiveId }) => objectiveId === objective.id)
            ?.status === "completed"
        ) {
          acceptedTriggers.current.add(key);
        }
        if (result.readyToComplete) {
          await claimMission(missionId, result.mission.mission.title);
        }
      } catch (error) {
        retryAfter.current.set(key, Date.now() + 3000);
        if (eventType === "reach-location" || eventType === "vehicle-checkpoint") {
          locationEntries.current.delete(key);
        }
        useMissionStore.getState().notify({
          id: `mission-progress-error:${missionId}:${objective.id}`,
          title: "Mission progress could not be saved",
          message: error instanceof Error ? error.message : "Try the objective again.",
          tone: "info",
        });
      } finally {
        inFlight.current.delete(key);
      }
    },
    [claimMission, query.sendEvent],
  );

  const observeLocation = useCallback(
    (current: { x: number; z: number }, vehicleId?: string) => {
      if (status !== "playing") return;
      for (const mission of useMissionStore.getState().playerMissions) {
        if (mission.status !== "active") continue;
        const objective = getActiveObjective(mission.mission, mission.objectives);
        if (!objective || !("location" in objective)) continue;
        const isVehicleObjective = objective.type === "reach-vehicle-checkpoint";
        if (isVehicleObjective !== Boolean(vehicleId)) continue;
        const key = `${mission.mission.id}:${mission.attempt}:${objective.id}`;
        if (
          Math.hypot(current.x - objective.location.x, current.z - objective.location.z) >
          objective.radius
        ) {
          locationEntries.current.delete(key);
          continue;
        }
        if (locationEntries.current.has(key)) continue;
        if ((retryAfter.current.get(key) ?? 0) > Date.now()) continue;
        locationEntries.current.add(key);
        const eventType = eventForObjective[objective.type];
        if (eventType) {
          void submitObjective(
            mission.mission.id,
            mission.attempt,
            objective,
            eventType,
            objective.targetId,
            undefined,
            vehicleId,
          );
        }
      }
    },
    [status, submitObjective],
  );

  useEffect(() => {
    if (status === "playing" && !useVehicleStore.getState().activeVehicleId) {
      observeLocation(position, undefined);
    }
  }, [missions, observeLocation, position, status]);

  useEffect(() => {
    if (status !== "playing") return;
    const unsubscribe = useInteractionStore.subscribe((next, previous) => {
      const currentEvent = next.successfulInteraction;
      if (!currentEvent || currentEvent.sequence === previous.successfulInteraction?.sequence)
        return;
      for (const mission of useMissionStore.getState().playerMissions) {
        if (mission.status !== "active") continue;
        const objective = getActiveObjective(mission.mission, mission.objectives);
        if (
          !objective ||
          !("targetId" in objective) ||
          objective.targetId !== currentEvent.targetId
        ) {
          continue;
        }
        const eventType = eventForObjective[objective.type];
        if (eventType && eventType !== "reach-location" && eventType !== "vehicle-checkpoint") {
          void submitObjective(
            mission.mission.id,
            mission.attempt,
            objective,
            eventType,
            currentEvent.targetId,
            objective.type === "collect-item" || objective.type === "deliver-item"
              ? objective.itemId
              : undefined,
          );
        }
      }
    });
    return unsubscribe;
  }, [status, submitObjective]);

  useEffect(() => {
    if (status !== "playing") return;
    const unsubscribe = useVehicleStore.subscribe((next, previous) => {
      const vehicleId = next.activeVehicleId;
      if (!vehicleId || vehicleId === previous.activeVehicleId) return;
      for (const mission of useMissionStore.getState().playerMissions) {
        if (mission.status !== "active") continue;
        const objective = getActiveObjective(mission.mission, mission.objectives);
        if (objective?.type === "enter-vehicle") {
          void submitObjective(
            mission.mission.id,
            mission.attempt,
            objective,
            "enter-vehicle",
            undefined,
            undefined,
            vehicleId,
          );
        }
      }
    });
    return unsubscribe;
  }, [status, submitObjective]);

  useEffect(() => {
    if (status !== "playing") return;
    const interval = window.setInterval(() => {
      const vehicleId = useVehicleStore.getState().activeVehicleId;
      if (!vehicleId) return;
      const pose = useVehicleStore.getState().runtimes[vehicleId]?.getPose();
      if (pose) observeLocation(pose.position, vehicleId);
    }, 500);
    return () => window.clearInterval(interval);
  }, [observeLocation, status]);

  useEffect(() => {
    const ready = missions.find(
      (mission) =>
        mission.status === "active" &&
        mission.objectives.length > 0 &&
        mission.objectives.every(({ status: objectiveStatus }) => objectiveStatus === "completed"),
    );
    if (ready) void claimMission(ready.mission.id, ready.mission.title);
  }, [claimMission, missions]);

  useEffect(() => {
    if (interactions?.metadata.id !== "mission-board-demo") return;
    useInteractionStore.getState().close();
    setJournalOpen();
    useMissionStore.getState().setSelectedTab("available");
  }, [interactions, setJournalOpen]);

  useEffect(() => {
    if (status !== "playing") return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTextInputTarget(event.target) || event.repeat) return;
      if (event.key === "Escape" && journalOpen) {
        event.preventDefault();
        event.stopPropagation();
        closeJournal();
        return;
      }
      if (event.key.toLowerCase() !== "j") return;
      event.preventDefault();
      if (useMissionStore.getState().journalOpen) closeJournal();
      else setJournalOpen();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [closeJournal, journalOpen, setJournalOpen, status]);

  const visible = status === "playing" || status === "paused";
  if (!visible) return null;
  return (
    <>
      <button
        className="mission-journal-toggle"
        onClick={() => (journalOpen ? closeJournal() : setJournalOpen())}
        aria-expanded={journalOpen}
        aria-label={journalOpen ? "Close field guide" : "Open field guide"}
      >
        Field guide{" "}
        <span>
          {missions.filter(({ status: missionStatus }) => missionStatus === "active").length}
        </span>
      </button>
      <MissionTracker
        playerPosition={position}
        playerRotation={rotationY}
        onToggle={() => useMissionStore.getState().toggleTracker()}
      />
      {journalOpen ? (
        <MissionPanel
          definitions={query.definitions.data ?? []}
          missions={query.playerMissions.data ?? []}
          progression={query.progression.data ?? null}
          loading={query.definitions.isPending || query.playerMissions.isPending}
          error={query.definitions.error ?? query.playerMissions.error}
          onRetry={() => void query.refresh()}
          onAccept={(id) => query.accept.mutate(id)}
          onAbandon={(id) => query.abandon.mutate(id)}
          onTrack={(id) => query.track.mutate(id)}
          pending={query.accept.isPending || query.abandon.isPending || query.track.isPending}
        />
      ) : null}
      <MissionNotification />
      <MissionCompleteScreen />
    </>
  );
}
