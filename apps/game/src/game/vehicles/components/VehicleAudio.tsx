import { useEffect } from "react";
import { vehicleControls } from "../core/vehicle-controls";
import { useVehicleStore } from "../stores/vehicle-store";

export function VehicleAudio({ vehicleId }: { vehicleId: string }) {
  const active = useVehicleStore((state) => state.activeVehicleId === vehicleId);
  const enabled = useVehicleStore((state) => state.audioEnabled);

  useEffect(() => {
    if (!active || !enabled || typeof window.AudioContext === "undefined") return;
    const context = new window.AudioContext();
    const oscillator = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const horn = context.createOscillator();
    const hornGain = context.createGain();
    const brake = context.createOscillator();
    const brakeGain = context.createGain();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = 55;
    filter.type = "lowpass";
    filter.frequency.value = 240;
    gain.gain.value = 0.018;
    horn.type = "square";
    horn.frequency.value = 420;
    hornGain.gain.value = 0;
    brake.type = "triangle";
    brake.frequency.value = 170;
    brakeGain.gain.value = 0;
    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(context.destination);
    horn.connect(hornGain);
    hornGain.connect(context.destination);
    brake.connect(brakeGain);
    brakeGain.connect(context.destination);
    oscillator.start();
    horn.start();
    brake.start();
    void context.resume().catch(() => {
      useVehicleStore.getState().setMessage("Engine audio is unavailable in this browser.");
    });
    const timer = window.setInterval(() => {
      const speed = useVehicleStore.getState().speedKph;
      const throttle = vehicleControls.throttle;
      oscillator.frequency.setTargetAtTime(
        48 + speed * 1.25 + Math.max(0, throttle) * 18,
        context.currentTime,
        0.12,
      );
      gain.gain.setTargetAtTime(speed > 1 ? 0.026 : 0.012, context.currentTime, 0.18);
      hornGain.gain.setTargetAtTime(vehicleControls.horn ? 0.014 : 0, context.currentTime, 0.025);
      brakeGain.gain.setTargetAtTime(
        throttle < 0 && speed > 4 ? 0.003 : 0,
        context.currentTime,
        0.05,
      );
    }, 120);
    return () => {
      window.clearInterval(timer);
      oscillator.stop();
      horn.stop();
      brake.stop();
      void context.close();
    };
  }, [active, enabled]);

  return null;
}
