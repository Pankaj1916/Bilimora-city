import { create } from "zustand";
import type { Player } from "@/services/api-client";
import { queryClient } from "@/services/query-client";
import { useGameStore } from "@/store/game-store";
import { useInteractionStore } from "@/game/interaction/stores/interaction-store";

type AuthStatus = "initializing" | "anonymous" | "authenticated";

interface AuthState {
  status: AuthStatus;
  player: Player | null;
  notice: string | null;
  setPlayer: (player: Player | null) => void;
  setNotice: (notice: string | null) => void;
  clear: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  status: "initializing",
  player: null,
  notice: null,
  setPlayer: (player) => set({ player, status: player ? "authenticated" : "anonymous" }),
  setNotice: (notice) => set({ notice }),
  clear: () => {
    set({ player: null, notice: null, status: "anonymous" });
    useGameStore.getState().resetPlayer();
    useGameStore.getState().setStatus("mainMenu");
    useInteractionStore.getState().reset();
    queryClient.removeQueries({ queryKey: ["player"] });
    queryClient.removeQueries({ queryKey: ["auth", "me"] });
  },
}));
