import { useEffect } from "react";
import { useGameStore } from "@/store/game-store";
import {
  interactionInputLabel,
  isInteractionKey,
  isTextInputTarget,
} from "@/game/interaction/core/InteractionTypes";
import { useInteractionStore } from "@/game/interaction/stores/interaction-store";
import { useVehicleStore } from "@/game/vehicles/stores/vehicle-store";
import { useMissionStore } from "@/game/missions/stores/mission-store";

export function InteractionInput() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (isTextInputTarget(event.target) || event.defaultPrevented) return;
      const game = useGameStore.getState();
      const interaction = useInteractionStore.getState();
      if (event.key === "Escape" && interaction.active) {
        event.preventDefault();
        event.stopPropagation();
        interaction.close();
        return;
      }
      if (event.key === "Escape" && useMissionStore.getState().journalOpen) {
        event.preventDefault();
        event.stopPropagation();
        useMissionStore.getState().closeJournal();
        return;
      }
      if (event.key === "Escape" && game.status === "playing") {
        event.preventDefault();
        game.setStatus("paused");
        return;
      }
      if (event.key === "Escape" && game.status === "paused") {
        event.preventDefault();
        game.setStatus("playing");
        return;
      }
      if (
        !isInteractionKey(event) ||
        event.repeat ||
        game.status !== "playing" ||
        useVehicleStore.getState().vehicleMode !== "onFoot" ||
        interaction.active ||
        !interaction.nearby
      ) {
        return;
      }
      event.preventDefault();
      if (interaction.nearby.metadata.kind === "vehicle") {
        useVehicleStore.getState().enter(interaction.nearby.metadata.vehicleId);
        interaction.setNearby(null);
        return;
      }
      interaction.interactNearby();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return null;
}

export function InteractionOverlay() {
  const status = useGameStore((state) => state.status);
  const nearby = useInteractionStore((state) => state.nearby);
  const active = useInteractionStore((state) => state.active);
  const feedback = useInteractionStore((state) => state.feedback);
  const dialogueLine = useInteractionStore((state) => state.dialogueLine);
  const dialogueResponse = useInteractionStore((state) => state.dialogueResponse);
  const doorStates = useInteractionStore((state) => state.doorStates);
  const close = useInteractionStore((state) => state.close);
  const toggleDoor = useInteractionStore((state) => state.toggleDoor);
  const chooseDialogue = useInteractionStore((state) => state.chooseDialogue);
  const advanceDialogue = useInteractionStore((state) => state.advanceDialogue);
  const enter = useInteractionStore((state) => state.enter);
  const clearFeedback = useInteractionStore((state) => state.clearFeedback);
  const leaveInterior = useGameStore((state) => state.leaveSampleInterior);

  useEffect(() => {
    if (!feedback) return;
    const timeout = window.setTimeout(clearFeedback, 2400);
    return () => window.clearTimeout(timeout);
  }, [clearFeedback, feedback]);

  if (status !== "playing" || (!nearby && !active && !feedback)) return null;
  const metadata = active?.metadata;
  const lines = metadata?.kind === "talk" ? metadata.dialogue : [];
  const line = lines[dialogueLine];
  const activeDoorId =
    metadata?.kind === "open" || metadata?.kind === "close" || metadata?.kind === "enter"
      ? metadata.doorId
      : undefined;
  const doorIsOpen = activeDoorId ? (doorStates[activeDoorId] ?? false) : false;

  return (
    <div className="interaction-layer">
      {nearby && !active ? (
        <div className="interaction-prompt" role="status" aria-live="polite">
          <span className="interaction-key">{interactionInputLabel("keyboard")}</span>
          <span>
            <strong>{nearby.metadata.prompt}</strong>
            <small>{nearby.metadata.displayName}</small>
          </span>
        </div>
      ) : null}
      {feedback ? (
        <div className="interaction-feedback" role="status" aria-live="polite">
          {feedback}
        </div>
      ) : null}
      {active && metadata ? (
        <div className="interaction-dialog-backdrop">
          <section
            className="interaction-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="interaction-title"
          >
            <button className="interaction-close" onClick={close} aria-label="Close interaction">
              ×
            </button>
            <span className="eyebrow">{metadata.category}</span>
            <h2 id="interaction-title">{metadata.displayName}</h2>
            {metadata.kind === "talk" && line ? (
              <div className="interaction-dialogue">
                <strong>{line.speaker}</strong>
                <p>{dialogueResponse ?? line.text}</p>
                {!dialogueResponse
                  ? line.choices?.map((choice) => (
                      <button
                        key={choice.label}
                        className="interaction-choice"
                        onClick={() => chooseDialogue(choice.response)}
                      >
                        {choice.label}
                      </button>
                    ))
                  : null}
                <button
                  className="interaction-action"
                  onClick={() => {
                    if (dialogueLine + 1 >= lines.length) close();
                    else advanceDialogue();
                  }}
                >
                  {dialogueLine + 1 >= lines.length ? "End conversation" : "Continue"}
                </button>
              </div>
            ) : (
              <>
                <p className="interaction-description">{metadata.description}</p>
                {metadata.source === "OpenStreetMap" ? (
                  <span className="interaction-source">
                    Mapped data · © OpenStreetMap contributors
                  </span>
                ) : null}
                {metadata.geographicPosition ? (
                  <span className="interaction-coordinates">
                    {metadata.geographicPosition.latitude.toFixed(5)}° N ·{" "}
                    {metadata.geographicPosition.longitude.toFixed(5)}° E
                  </span>
                ) : null}
                {metadata.kind === "enter" ? (
                  <div className="interaction-actions">
                    <button
                      className="interaction-action"
                      onClick={() => (activeDoorId ? toggleDoor(activeDoorId) : undefined)}
                    >
                      {doorIsOpen ? "Close door" : "Open door"}
                    </button>
                    <button className="interaction-action" disabled={!doorIsOpen} onClick={enter}>
                      Enter sample interior
                    </button>
                  </div>
                ) : metadata.kind === "open" || metadata.kind === "close" ? (
                  <div className="interaction-actions">
                    <button
                      className="interaction-action"
                      disabled={metadata.locked}
                      onClick={() => toggleDoor(metadata.doorId)}
                    >
                      {doorIsOpen ? "Close door" : "Open door"}
                    </button>
                  </div>
                ) : metadata.kind === "exit" ? (
                  <div className="interaction-actions">
                    <button
                      className="interaction-action"
                      onClick={() => {
                        close();
                        leaveInterior();
                      }}
                    >
                      Return to Bilimora
                    </button>
                  </div>
                ) : null}
                <button className="interaction-dismiss" onClick={close}>
                  Close <kbd>ESC</kbd>
                </button>
              </>
            )}
          </section>
        </div>
      ) : null}
    </div>
  );
}
