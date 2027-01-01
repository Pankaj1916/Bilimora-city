import { useGameStore } from "@/store/game-store";
import { setAmbientAudioVolume, startAmbientAudio, stopAmbientAudio } from "./AmbientAudio";

export function setAmbientAudioPreference(enabled: boolean): void {
  const store = useGameStore.getState();
  const volume = store.ambientAudioVolume;
  store.setAmbientAudioError(null);
  if (!enabled) {
    stopAmbientAudio();
    store.setAmbientAudioEnabled(false);
    return;
  }

  void startAmbientAudio(volume)
    .then(() => useGameStore.getState().setAmbientAudioEnabled(true))
    .catch((error: unknown) => {
      stopAmbientAudio();
      const message =
        error instanceof Error ? error.message : "Ambient audio could not be started.";
      useGameStore.getState().setAmbientAudioEnabled(false);
      useGameStore.getState().setAmbientAudioError(message);
    });
}

export function changeAmbientAudioVolume(volume: number): void {
  useGameStore.getState().setAmbientAudioVolume(volume);
  setAmbientAudioVolume(volume);
}
