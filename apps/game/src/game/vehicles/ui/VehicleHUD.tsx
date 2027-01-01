import { vehicleCategoryLabel } from "../core/VehicleTypes";
import { useVehicleStore } from "../stores/vehicle-store";

export function VehicleHUD() {
  const vehicleMode = useVehicleStore((state) => state.vehicleMode);
  const vehicleId = useVehicleStore((state) => state.activeVehicleId);
  const vehicleName = useVehicleStore((state) => state.activeVehicleName);
  const category = useVehicleStore((state) => state.activeCategory);
  const speed = useVehicleStore((state) => state.speedKph);
  const health = useVehicleStore((state) => state.health);
  const gear = useVehicleStore((state) => state.gear);
  const cameraMode = useVehicleStore((state) => state.cameraMode);
  const handbrake = useVehicleStore((state) => state.handbrake);
  const headlights = useVehicleStore((state) => state.headlights);
  const audioEnabled = useVehicleStore((state) => state.audioEnabled);
  const message = useVehicleStore((state) => state.message);
  const toggleCamera = useVehicleStore((state) => state.toggleCamera);
  const toggleHeadlights = useVehicleStore((state) => state.toggleHeadlights);
  const toggleAudio = useVehicleStore((state) => state.toggleAudio);
  const clearMessage = useVehicleStore((state) => state.clearMessage);

  if (vehicleMode !== "driving" || !vehicleId || !category) return null;

  return (
    <section className="vehicle-hud" aria-label="Vehicle controls">
      <div className="vehicle-hud-main">
        <div className="vehicle-hud-identity">
          <span className="vehicle-hud-category">{vehicleCategoryLabel(category)}</span>
          <strong>{vehicleName ?? vehicleId}</strong>
        </div>
        <div className="vehicle-speed">
          <strong aria-label={`Speed ${speed} kilometers per hour`}>{speed}</strong>
          <span>km/h</span>
        </div>
        <div className="vehicle-hud-status">
          <span>
            MODE <strong>{gear}</strong>
          </span>
          <span className="vehicle-health-label">
            HEALTH <strong>{Math.max(0, Math.round(health))}%</strong>
          </span>
          <span className="vehicle-health-track" aria-label={`Vehicle health ${health}%`}>
            <i style={{ width: `${Math.max(0, Math.min(100, health))}%` }} />
          </span>
          <span>{handbrake ? "HANDBRAKE ON" : headlights ? "HEADLIGHTS ON" : "READY"}</span>
          <span>FUEL — PLACEHOLDER</span>
        </div>
      </div>
      <div className="vehicle-hud-actions">
        <button onClick={toggleCamera} aria-label="Change vehicle camera">
          {cameraMode === "follow" ? "Follow" : "Driver"} <kbd>C</kbd>
        </button>
        <button onClick={toggleHeadlights} aria-label="Toggle headlights">
          Lights <kbd>H</kbd>
        </button>
        <button
          onClick={toggleAudio}
          aria-label={audioEnabled ? "Mute engine audio" : "Enable engine audio"}
        >
          {audioEnabled ? "Audio on" : "Audio off"}
        </button>
      </div>
      <div className="vehicle-hud-controls">
        <span>
          <kbd>W</kbd> Accelerate
        </span>
        <span>
          <kbd>S</kbd> Brake / reverse
        </span>
        <span>
          <kbd>A</kbd>
          <kbd>D</kbd> Steer
        </span>
        <span>
          <kbd>Space</kbd> Handbrake
        </span>
        <span>
          <kbd>V</kbd> Horn
        </span>
        <span>
          <kbd>E</kbd> Exit
        </span>
      </div>
      {message ? (
        <button
          className="vehicle-hud-message"
          role="status"
          onClick={clearMessage}
          aria-label="Dismiss vehicle message"
        >
          {message}
        </button>
      ) : null}
    </section>
  );
}
