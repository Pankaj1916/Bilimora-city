import { afterEach, describe, expect, it } from "vitest";
import { useGameStore } from "@/store/game-store";
import type { InteractionTarget } from "../core/InteractionTypes";
import { useInteractionStore } from "./interaction-store";

function makeTarget(id: string, metadata: InteractionTarget["metadata"]): InteractionTarget {
  return {
    metadata: { ...metadata, id, worldId: "bilimora" },
    enabled: true,
    position: { x: 0, y: 0, z: 0 },
  };
}

const baseMetadata = {
  id: "test",
  worldId: "bilimora",
  displayName: "Demo",
  prompt: "Interact",
  category: "Test",
  description: "Test interaction",
  source: "gameplay-demo" as const,
  range: 3,
};

describe("interaction store", () => {
  afterEach(() => {
    useInteractionStore.getState().reset();
    useGameStore.setState({ inSampleInterior: false, interiorReturn: null });
  });

  it("opens inspect panels and dismisses them", () => {
    const store = useInteractionStore.getState();
    const target = makeTarget("sign", { ...baseMetadata, kind: "read" });
    store.setNearby(target);
    useInteractionStore.getState().interactNearby();
    expect(useInteractionStore.getState().active?.metadata.id).toBe("sign");
    useInteractionStore.getState().close();
    expect(useInteractionStore.getState().active).toBeNull();
  });

  it("provides locked-door feedback without changing its state", () => {
    useInteractionStore.getState().setNearby(
      makeTarget("locked", {
        ...baseMetadata,
        kind: "open",
        doorId: "locked-door",
        locked: true,
      }),
    );
    useInteractionStore.getState().interactNearby();
    expect(useInteractionStore.getState().feedback).toContain("locked");
    expect(useInteractionStore.getState().doorStates["locked-door"]).toBeUndefined();
  });

  it("opens an enterable sample room and restores the previous world position", async () => {
    useGameStore.setState((state) => ({
      player: {
        ...state.player,
        position: { x: 12, y: 1.05, z: -7 },
        rotationY: 1.25,
      },
    }));
    useInteractionStore.getState().setNearby(
      makeTarget("entry", {
        ...baseMetadata,
        kind: "enter",
        doorId: "entry-door",
        enterable: true,
        interiorId: "sample-room",
      }),
    );
    useInteractionStore.getState().interactNearby();
    expect(useInteractionStore.getState().doorStates["entry-door"]).toBe(true);
    useInteractionStore.getState().enter();
    expect(useGameStore.getState().inSampleInterior).toBe(true);
    expect(useGameStore.getState().player.position).toEqual({ x: 0, y: 1.05, z: 3 });

    useInteractionStore.getState().setNearby(
      makeTarget("exit", {
        ...baseMetadata,
        kind: "exit",
        doorId: "entry-door",
        interiorId: "sample-room",
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 260));
    useInteractionStore.getState().interactNearby();
    expect(useGameStore.getState().inSampleInterior).toBe(false);
    expect(useGameStore.getState().player.position).toEqual({ x: 12, y: 1.05, z: -7 });
    expect(useGameStore.getState().player.rotationY).toBe(1.25);
  });

  it("advances structured dialogue choices", () => {
    const talker = makeTarget("guide", {
      ...baseMetadata,
      kind: "talk",
      dialogue: [
        { speaker: "Guide", text: "Hello" },
        {
          speaker: "Guide",
          text: "Choose",
          choices: [{ label: "A question", response: "A structured response" }],
        },
      ],
    });
    useInteractionStore.getState().activate(talker);
    useInteractionStore.getState().advanceDialogue();
    useInteractionStore.getState().chooseDialogue("A structured response");
    expect(useInteractionStore.getState().dialogueLine).toBe(1);
    expect(useInteractionStore.getState().dialogueResponse).toBe("A structured response");
  });
});
