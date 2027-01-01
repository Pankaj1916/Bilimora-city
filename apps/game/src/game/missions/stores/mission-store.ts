import { create } from "zustand";
import type {
  MissionListItem,
  MissionObjectiveDefinition,
  MissionObjectiveProgress,
  PlayerMission,
  PlayerProgression,
} from "@virtual-bilimora/shared-types";

export interface MissionNotificationItem {
  id: string;
  title: string;
  message: string;
  tone: "info" | "success" | "reward";
}

interface MissionState {
  definitions: MissionListItem[];
  playerMissions: PlayerMission[];
  progression: PlayerProgression | null;
  journalOpen: boolean;
  selectedTab: "available" | "active" | "completed" | "failed";
  selectedMissionId: string | null;
  showTracker: boolean;
  notifications: MissionNotificationItem[];
  completionNotice: { missionTitle: string; experience: number } | null;
  setDefinitions: (definitions: MissionListItem[]) => void;
  setPlayerMissions: (missions: PlayerMission[]) => void;
  setProgression: (progression: PlayerProgression | null) => void;
  openJournal: () => void;
  closeJournal: () => void;
  setSelectedTab: (tab: MissionState["selectedTab"]) => void;
  selectMission: (missionId: string | null) => void;
  toggleTracker: () => void;
  notify: (notification: MissionNotificationItem) => void;
  dismissNotification: (id: string) => void;
  showMissionComplete: (missionTitle: string, experience: number) => void;
  dismissMissionComplete: () => void;
  activeObjective: (mission: PlayerMission) => MissionObjectiveDefinition | undefined;
  activeProgress: (mission: PlayerMission) => MissionObjectiveProgress | undefined;
  reset: () => void;
}

const initialState = {
  definitions: [] as MissionListItem[],
  playerMissions: [] as PlayerMission[],
  progression: null as PlayerProgression | null,
  journalOpen: false,
  selectedTab: "available" as const,
  selectedMissionId: null as string | null,
  showTracker: true,
  notifications: [] as MissionNotificationItem[],
  completionNotice: null as { missionTitle: string; experience: number } | null,
};

export const useMissionStore = create<MissionState>((set, get) => ({
  ...initialState,
  setDefinitions: (definitions) => set({ definitions }),
  setPlayerMissions: (playerMissions) => set({ playerMissions }),
  setProgression: (progression) => set({ progression }),
  openJournal: () => set({ journalOpen: true }),
  closeJournal: () => set({ journalOpen: false, selectedMissionId: null }),
  setSelectedTab: (selectedTab) => set({ selectedTab, selectedMissionId: null }),
  selectMission: (selectedMissionId) => set({ selectedMissionId }),
  toggleTracker: () => set((state) => ({ showTracker: !state.showTracker })),
  notify: (notification) =>
    set((state) =>
      state.notifications.some(({ id }) => id === notification.id)
        ? state
        : { notifications: [...state.notifications, notification].slice(-4) },
    ),
  dismissNotification: (id) =>
    set((state) => ({ notifications: state.notifications.filter((item) => item.id !== id) })),
  showMissionComplete: (missionTitle, experience) =>
    set({ completionNotice: { missionTitle, experience } }),
  dismissMissionComplete: () => set({ completionNotice: null }),
  activeObjective: (mission) => {
    const activeId = get().activeProgress(mission)?.objectiveId;
    return mission.mission.objectives.find(({ id }) => id === activeId);
  },
  activeProgress: (mission) => mission.objectives.find(({ status }) => status === "active"),
  reset: () => set({ ...initialState }),
}));
