import { useRef } from "react";
import type { PlayerMotion } from "@/store/game-store";
import { PlayerCharacter } from "./PlayerCharacter";

export function PreviewCharacter() {
  const motionRef = useRef<PlayerMotion>("idle");
  const facingRef = useRef(0);

  return (
    <group name="menu-character-preview" userData={{ cameraIgnore: true }}>
      <PlayerCharacter motionRef={motionRef} facingRef={facingRef} />
    </group>
  );
}
