import { useEffect } from "react";
import { stopAmbientAudio } from "./AmbientAudio";

export function AmbientAudioLifecycle() {
  useEffect(() => () => stopAmbientAudio(), []);
  return null;
}
