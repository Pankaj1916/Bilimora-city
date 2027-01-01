import { useEffect } from "react";
import { isTextInputTarget } from "../../interaction/core/InteractionTypes";
import { clearVehicleControls, updateVehicleKey } from "../core/vehicle-controls";
import { useVehicleStore } from "../stores/vehicle-store";
import { useGameStore } from "@/store/game-store";

function isUiControl(target: EventTarget | null): boolean {
  return (
    isTextInputTarget(target) ||
    (target instanceof HTMLElement && target.closest("button,[role='dialog']") !== null)
  );
}

export function VehicleInput() {
  const status = useGameStore((state) => state.status);
  useEffect(() => {
    if (status !== "playing") {
      clearVehicleControls();
      useVehicleStore.getState().setHandbrake(false);
    }
  }, [status]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        useGameStore.getState().status !== "playing" ||
        useVehicleStore.getState().vehicleMode !== "driving" ||
        isUiControl(event.target)
      )
        return;
      if (event.code === "KeyE" && !event.repeat) {
        event.preventDefault();
        useVehicleStore.getState().exit();
        return;
      }
      if (event.code === "KeyC" && !event.repeat) {
        event.preventDefault();
        useVehicleStore.getState().toggleCamera();
        return;
      }
      if (event.code === "KeyH" && !event.repeat) {
        event.preventDefault();
        useVehicleStore.getState().toggleHeadlights();
        return;
      }
      if (updateVehicleKey(event.code, true)) {
        event.preventDefault();
        useVehicleStore.getState().setHandbrake(event.code === "Space");
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (updateVehicleKey(event.code, false)) {
        event.preventDefault();
        useVehicleStore.getState().setHandbrake(false);
      }
    };
    const clear = () => {
      clearVehicleControls();
      useVehicleStore.getState().setHandbrake(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clear);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clear);
      clear();
    };
  }, []);

  return null;
}
