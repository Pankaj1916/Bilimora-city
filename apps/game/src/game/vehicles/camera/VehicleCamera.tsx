import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { RapierRigidBody } from "@react-three/rapier";
import * as THREE from "three";
import type { VehicleConfig } from "@virtual-bilimora/shared-types";
import { isTextInputTarget } from "../../interaction/core/InteractionTypes";
import { useVehicleStore } from "../stores/vehicle-store";
import { getBodyYaw } from "../physics/VehiclePhysics";

interface VehicleCameraProps {
  bodyRef: { current: RapierRigidBody | null };
  vehicle: VehicleConfig;
}

export function VehicleCamera({ bodyRef, vehicle }: VehicleCameraProps) {
  const { camera, gl, scene } = useThree();
  const orbitRef = useRef(0);
  const pitchRef = useRef(0.16);
  const draggingRef = useRef(false);
  const initializedRef = useRef(false);
  const targetRef = useRef(new THREE.Vector3());
  const desiredRef = useRef(new THREE.Vector3());
  const directionRef = useRef(new THREE.Vector3());
  const worldOffsetRef = useRef(new THREE.Vector3());
  const worldForwardRef = useRef(new THREE.Vector3());
  const smoothedTargetRef = useRef(new THREE.Vector3());
  const raycaster = useMemo(() => new THREE.Raycaster(), []);

  useEffect(() => {
    const element = gl.domElement;
    const onPointerDown = (event: PointerEvent) => {
      if (
        useVehicleStore.getState().activeVehicleId !== vehicle.id ||
        useVehicleStore.getState().cameraMode !== "follow" ||
        event.button !== 0 ||
        isTextInputTarget(event.target)
      )
        return;
      draggingRef.current = true;
      element.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!draggingRef.current || useVehicleStore.getState().activeVehicleId !== vehicle.id) return;
      orbitRef.current -= event.movementX * 0.004;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current + event.movementY * 0.003,
        -0.05,
        0.65,
      );
    };
    const onPointerUp = (event: PointerEvent) => {
      draggingRef.current = false;
      if (element.hasPointerCapture?.(event.pointerId))
        element.releasePointerCapture(event.pointerId);
    };
    const onWheel = (event: WheelEvent) => {
      if (useVehicleStore.getState().activeVehicleId !== vehicle.id) return;
      event.preventDefault();
    };
    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("pointerup", onPointerUp);
    element.addEventListener("pointercancel", onPointerUp);
    element.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      draggingRef.current = false;
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("pointerup", onPointerUp);
      element.removeEventListener("pointercancel", onPointerUp);
      element.removeEventListener("wheel", onWheel);
    };
  }, [gl, vehicle.id]);

  useFrame((_, frameDelta) => {
    if (useVehicleStore.getState().activeVehicleId !== vehicle.id) return;
    const body = bodyRef.current;
    if (!body) return;
    const position = body.translation();
    const yaw = getBodyYaw(body);
    const target = targetRef.current.set(position.x, position.y + 0.68, position.z);
    let desired: THREE.Vector3;
    if (useVehicleStore.getState().cameraMode === "driver") {
      const offset = worldOffsetRef.current
        .set(0, vehicle.dimensions.height * 0.12, -vehicle.dimensions.length * 0.12)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      target.add(offset);
      desired = target;
      worldForwardRef.current
        .set(0, 0, -1)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
        .multiplyScalar(10);
      smoothedTargetRef.current.copy(target).add(worldForwardRef.current);
    } else {
      const distance =
        vehicle.category === "motorcycle" ? 5.2 : vehicle.category === "auto-rickshaw" ? 6.4 : 7.2;
      const angle = yaw + orbitRef.current;
      desired = desiredRef.current.set(
        target.x + Math.sin(angle) * distance * Math.cos(pitchRef.current),
        target.y + 1.25 + Math.sin(pitchRef.current) * distance,
        target.z + Math.cos(angle) * distance * Math.cos(pitchRef.current),
      );
      smoothedTargetRef.current.lerp(target, 1 - Math.exp(-9 * Math.min(frameDelta, 0.05)));
      const direction = directionRef.current.copy(desired).sub(target);
      const desiredDistance = direction.length();
      direction.normalize();
      raycaster.set(target, direction);
      raycaster.near = 0.05;
      raycaster.far = desiredDistance;
      const blocker = raycaster.intersectObjects(scene.children, true).find(({ object }) => {
        if (!(object as THREE.Mesh).isMesh || !object.visible) return false;
        let ancestor: THREE.Object3D | null = object;
        while (ancestor) {
          if (ancestor.userData.cameraIgnore) return false;
          ancestor = ancestor.parent;
        }
        return true;
      });
      if (blocker && blocker.distance < desiredDistance) {
        desired.copy(target).addScaledVector(direction, Math.max(0.25, blocker.distance - 0.25));
      }
    }

    const smoothing = 1 - Math.exp(-8 * Math.min(frameDelta, 0.05));
    if (!initializedRef.current) {
      camera.position.copy(desired);
      initializedRef.current = true;
    } else {
      camera.position.lerp(desired, smoothing);
    }
    camera.lookAt(smoothedTargetRef.current);
  });

  return null;
}
