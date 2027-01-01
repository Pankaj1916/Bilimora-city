import { create } from "zustand";
import { useGameStore } from "@/store/game-store";
import type { InteractionTarget } from "../core/InteractionTypes";

interface InteractionState {
  nearby: InteractionTarget | null;
  active: InteractionTarget | null;
  feedback: string | null;
  dialogueLine: number;
  dialogueResponse: string | null;
  successfulInteraction: { targetId: string; sequence: number } | null;
  doorStates: Record<string, boolean>;
  setNearby: (target: InteractionTarget | null) => void;
  interactNearby: () => void;
  activate: (target: InteractionTarget) => void;
  close: () => void;
  toggleDoor: (doorId: string) => void;
  chooseDialogue: (response: string) => void;
  advanceDialogue: () => void;
  enter: () => void;
  exit: () => void;
  clearFeedback: () => void;
  recordSuccessfulInteraction: (targetId: string) => void;
  reset: () => void;
}

let lastInteractionAt = 0;

export const useInteractionStore = create<InteractionState>((set, get) => ({
  nearby: null,
  active: null,
  feedback: null,
  dialogueLine: 0,
  dialogueResponse: null,
  successfulInteraction: null,
  doorStates: {},
  setNearby: (nearby) =>
    set((state) => (state.nearby?.metadata.id === nearby?.metadata.id ? state : { nearby })),
  interactNearby: () => {
    const target = get().nearby;
    if (!target || !target.enabled || get().active) return;
    get().activate(target);
  },
  activate: (target) => {
    const now = performance.now();
    if (now - lastInteractionAt < 250) return;
    lastInteractionAt = now;
    const { metadata } = target;

    if ((metadata.kind === "open" || metadata.kind === "close") && metadata.locked) {
      set({ feedback: "This door is locked.", active: null });
      return;
    }

    if ((metadata.kind === "open" || metadata.kind === "close") && metadata.doorId) {
      const isOpen = metadata.kind === "open";
      get().recordSuccessfulInteraction(metadata.id);
      set((state) => ({
        doorStates: { ...state.doorStates, [metadata.doorId!]: isOpen },
        active: isOpen ? target : null,
        feedback: isOpen ? "Door opened." : "Door closed.",
      }));
      return;
    }

    if (metadata.kind === "enter" && metadata.doorId) {
      const open = get().doorStates[metadata.doorId] ?? false;
      set((state) => ({
        doorStates: open ? state.doorStates : { ...state.doorStates, [metadata.doorId!]: true },
        active: target,
        dialogueLine: 0,
        dialogueResponse: null,
        feedback: open ? null : "Demo door opened.",
      }));
      return;
    }

    if (metadata.kind === "exit" && metadata.doorId && !get().doorStates[metadata.doorId]) {
      set({ feedback: "Open the sample door before exiting." });
      return;
    }

    if (metadata.kind === "exit") {
      useGameStore.getState().leaveSampleInterior();
      get().recordSuccessfulInteraction(metadata.id);
      set({ active: null, feedback: null, dialogueLine: 0, dialogueResponse: null });
      return;
    }

    set({ active: target, dialogueLine: 0, dialogueResponse: null, feedback: null });
    if (metadata.kind !== "enter") get().recordSuccessfulInteraction(metadata.id);
  },
  close: () => set({ active: null, dialogueLine: 0, dialogueResponse: null }),
  toggleDoor: (doorId) =>
    set((state) => ({
      doorStates: { ...state.doorStates, [doorId]: !state.doorStates[doorId] },
      feedback: state.doorStates[doorId] ? "Door closed." : "Door opened.",
    })),
  chooseDialogue: (dialogueResponse) => set({ dialogueResponse }),
  advanceDialogue: () =>
    set((state) => ({
      dialogueLine: state.dialogueLine + 1,
      dialogueResponse: null,
    })),
  enter: () => {
    const active = get().active;
    if (active?.metadata.kind !== "enter" || !active.metadata.enterable) return;
    if (active.metadata.doorId && !get().doorStates[active.metadata.doorId]) {
      set({ feedback: "Open the sample door before entering." });
      return;
    }
    useGameStore.getState().enterSampleInterior();
    get().recordSuccessfulInteraction(active.metadata.id);
    set({ active: null, nearby: null, feedback: null, dialogueLine: 0 });
  },
  exit: () => {
    const target = get().nearby ?? get().active;
    if (target?.metadata.kind === "exit") get().activate(target);
  },
  clearFeedback: () => set({ feedback: null }),
  recordSuccessfulInteraction: (targetId) =>
    set((state) => ({
      successfulInteraction: {
        targetId,
        sequence: (state.successfulInteraction?.sequence ?? 0) + 1,
      },
    })),
  reset: () => {
    lastInteractionAt = 0;
    set({
      nearby: null,
      active: null,
      feedback: null,
      dialogueLine: 0,
      dialogueResponse: null,
      successfulInteraction: null,
      doorStates: {},
    });
  },
}));
