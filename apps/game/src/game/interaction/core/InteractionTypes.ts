import type { GameCoordinate, WorldInteractionMetadata } from "@virtual-bilimora/shared-types";

export interface InteractionTarget {
  metadata: WorldInteractionMetadata;
  position: GameCoordinate;
  getPosition?: () => GameCoordinate;
  enabled: boolean;
  requiresLineOfSight?: boolean;
}

export interface NearbyInteraction {
  target: InteractionTarget;
  distance: number;
}

export type InteractionInputDevice = "keyboard" | "gamepad";

export function interactionInputLabel(device: InteractionInputDevice): string {
  return device === "gamepad" ? "A" : "E";
}

export function isTextInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  return ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

export function isInteractionKey(event: Pick<KeyboardEvent, "code" | "key">): boolean {
  return event.code === "KeyE" || event.key.toLowerCase() === "e";
}
