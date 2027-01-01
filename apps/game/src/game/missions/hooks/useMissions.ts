import { useCallback, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  MissionGameplayEvent,
  MissionListItem,
  PlayerMission,
  PlayerProgression,
} from "@virtual-bilimora/shared-types";
import { apiRequest } from "@/services/api-client";
import { useMissionStore } from "../stores/mission-store";

export function useMissions(playerId: string) {
  const queryClient = useQueryClient();
  const missionsKey = ["missions", playerId];
  const playerMissionsKey = ["player", "missions", playerId];
  const progressionKey = ["player", "progression", playerId];
  const definitions = useQuery({
    queryKey: missionsKey,
    queryFn: () => apiRequest<MissionListItem[]>("/missions"),
    enabled: Boolean(playerId),
    staleTime: 15_000,
  });
  const playerMissions = useQuery({
    queryKey: playerMissionsKey,
    queryFn: () => apiRequest<PlayerMission[]>("/player/missions"),
    enabled: Boolean(playerId),
    staleTime: 15_000,
  });
  const progression = useQuery({
    queryKey: progressionKey,
    queryFn: () => apiRequest<PlayerProgression>("/player/progression"),
    enabled: Boolean(playerId),
    staleTime: 15_000,
  });
  const refresh = useCallback(async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: missionsKey }),
      queryClient.invalidateQueries({ queryKey: playerMissionsKey }),
      queryClient.invalidateQueries({ queryKey: progressionKey }),
    ]);
  }, [missionsKey, playerMissionsKey, progressionKey, queryClient]);
  const accept = useMutation({
    mutationFn: (missionId: string) =>
      apiRequest<PlayerMission>(`/player/missions/${encodeURIComponent(missionId)}/accept`, {
        method: "POST",
      }),
    onSuccess: async (mission) => {
      useMissionStore.getState().notify({
        id: `accepted:${mission.id}`,
        title: "Mission accepted",
        message: mission.mission.title,
        tone: "success",
      });
      await refresh();
    },
  });
  const abandon = useMutation({
    mutationFn: (missionId: string) =>
      apiRequest<PlayerMission>(`/player/missions/${encodeURIComponent(missionId)}/abandon`, {
        method: "POST",
      }),
    onSuccess: refresh,
  });
  const track = useMutation({
    mutationFn: (missionId: string) =>
      apiRequest<PlayerMission>(`/player/missions/${encodeURIComponent(missionId)}/track`, {
        method: "POST",
      }),
    onSuccess: refresh,
  });
  const submitEvent = useMutation({
    mutationFn: ({ missionId, ...event }: MissionGameplayEvent & { missionId: string }) =>
      apiRequest<{
        mission: PlayerMission;
        readyToComplete: boolean;
        duplicate: boolean;
      }>(`/player/missions/${encodeURIComponent(missionId)}/events`, {
        method: "POST",
        body: JSON.stringify(event),
      }),
  });
  const complete = useMutation({
    mutationFn: (missionId: string) =>
      apiRequest<{
        mission: PlayerMission;
        progression: PlayerProgression;
        rewards: Array<{ type: string; amount: number; metadata: unknown }>;
      }>(`/player/missions/${encodeURIComponent(missionId)}/complete`, { method: "POST" }),
  });

  const claimCompletion = useCallback(
    async (missionId: string) => {
      const completion = await complete.mutateAsync(missionId);
      const experience = completion.rewards
        .filter(({ type }) => type === "experience")
        .reduce((total, reward) => total + reward.amount, 0);
      useMissionStore.getState().showMissionComplete(completion.mission.mission.title, experience);
      useMissionStore.getState().notify({
        id: `reward:${completion.mission.id}`,
        title: "Reward received",
        message: `+${experience} XP`,
        tone: "reward",
      });
      completion.rewards
        .filter(({ type }) => type === "mission_unlock")
        .forEach((reward) => {
          const missionIdFromMetadata =
            typeof reward.metadata === "object" &&
            reward.metadata !== null &&
            "missionId" in reward.metadata
              ? reward.metadata.missionId
              : null;
          const unlocked = useMissionStore
            .getState()
            .definitions.find(({ mission }) => mission.id === missionIdFromMetadata);
          if (unlocked) {
            useMissionStore.getState().notify({
              id: `unlock:${completion.mission.id}:${unlocked.mission.id}`,
              title: "New mission unlocked",
              message: unlocked.mission.title,
              tone: "info",
            });
          }
        });
      useMissionStore.getState().setProgression(completion.progression);
      await refresh();
      return completion;
    },
    [complete.mutateAsync, refresh],
  );

  const sendEvent = useCallback(
    async (missionId: string, event: MissionGameplayEvent) => {
      const result = await submitEvent.mutateAsync({ missionId, ...event });
      if (!result.duplicate) {
        const completed =
          result.mission.objectives.find(({ objectiveId }) => objectiveId === event.objectiveId)
            ?.status === "completed";
        useMissionStore.getState().notify({
          id: `objective:${event.eventId}`,
          title: completed ? "Objective complete" : "Objective progress updated",
          message:
            result.mission.mission.objectives.find(({ id }) => id === event.objectiveId)
              ?.description ?? "Mission progress updated",
          tone: "success",
        });
      }
      await refresh();
      return result;
    },
    [refresh, submitEvent.mutateAsync],
  );

  useEffect(() => {
    if (definitions.data) useMissionStore.getState().setDefinitions(definitions.data);
  }, [definitions.data]);
  useEffect(() => {
    if (playerMissions.data) useMissionStore.getState().setPlayerMissions(playerMissions.data);
  }, [playerMissions.data]);
  useEffect(() => {
    if (progression.data) useMissionStore.getState().setProgression(progression.data);
  }, [progression.data]);

  return {
    definitions,
    playerMissions,
    progression,
    accept,
    abandon,
    track,
    sendEvent,
    claimCompletion,
    refresh,
  };
}
