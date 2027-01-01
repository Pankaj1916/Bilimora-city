import type { VehicleControls } from "./VehicleTypes";

const pressedKeys = new Set<string>();

export const vehicleControls: VehicleControls = {
  throttle: 0,
  steering: 0,
  handbrake: false,
  horn: false,
};

export function updateVehicleKey(code: string, pressed: boolean): boolean {
  const supported = ["KeyW", "KeyA", "KeyS", "KeyD", "Space", "KeyV"].includes(code);
  if (!supported) return false;
  if (pressed) pressedKeys.add(code);
  else pressedKeys.delete(code);
  vehicleControls.throttle = Number(pressedKeys.has("KeyW")) - Number(pressedKeys.has("KeyS"));
  vehicleControls.steering = Number(pressedKeys.has("KeyD")) - Number(pressedKeys.has("KeyA"));
  vehicleControls.handbrake = pressedKeys.has("Space");
  vehicleControls.horn = pressedKeys.has("KeyV");
  return true;
}

export function clearVehicleControls(): void {
  pressedKeys.clear();
  vehicleControls.throttle = 0;
  vehicleControls.steering = 0;
  vehicleControls.handbrake = false;
  vehicleControls.horn = false;
}
