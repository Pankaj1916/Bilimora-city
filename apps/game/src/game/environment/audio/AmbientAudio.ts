import { defaultTownEnvironmentConfig } from "@virtual-bilimora/game-config";

let audioContext: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseSource: AudioBufferSourceNode | null = null;
let humSource: OscillatorNode | null = null;

function createNoiseBuffer(context: AudioContext): AudioBuffer {
  const durationSeconds = 3;
  const buffer = context.createBuffer(1, context.sampleRate * durationSeconds, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 0x92a47;
  for (let index = 0; index < samples.length; index += 1) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    samples[index] = ((seed >>> 0) / 0x80000000 - 1) * 0.45;
  }
  return buffer;
}

export async function startAmbientAudio(volume: number): Promise<void> {
  if (typeof window.AudioContext !== "function") {
    throw new Error("This browser does not support ambient audio.");
  }
  if (!audioContext || audioContext.state === "closed") audioContext = new window.AudioContext();
  const context = audioContext;

  if (!masterGain) {
    masterGain = context.createGain();
    masterGain.gain.value = Math.max(0, Math.min(1, volume));
    masterGain.connect(context.destination);

    const ambienceFilter = context.createBiquadFilter();
    ambienceFilter.type = "lowpass";
    ambienceFilter.frequency.value = defaultTownEnvironmentConfig.audio.ambientLowPassHz;
    const noiseGain = context.createGain();
    noiseGain.gain.value = defaultTownEnvironmentConfig.audio.ambientGain;
    noiseSource = context.createBufferSource();
    noiseSource.buffer = createNoiseBuffer(context);
    noiseSource.loop = true;
    noiseSource.connect(ambienceFilter);
    ambienceFilter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noiseSource.start();

    const humGain = context.createGain();
    humGain.gain.value = 0.035;
    humSource = context.createOscillator();
    humSource.type = "sine";
    humSource.frequency.value = defaultTownEnvironmentConfig.audio.humFrequencyHz;
    humSource.connect(humGain);
    humGain.connect(masterGain);
    humSource.start();
  }

  masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)), context.currentTime, 0.08);
  if (context.state === "suspended") await context.resume();
}

export function setAmbientAudioVolume(volume: number): void {
  if (!audioContext || !masterGain || audioContext.state === "closed") return;
  masterGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)), audioContext.currentTime, 0.08);
}

export function stopAmbientAudio(): void {
  if (!audioContext) return;
  noiseSource?.stop();
  noiseSource?.disconnect();
  humSource?.stop();
  humSource?.disconnect();
  masterGain?.disconnect();
  noiseSource = null;
  humSource = null;
  masterGain = null;
}
