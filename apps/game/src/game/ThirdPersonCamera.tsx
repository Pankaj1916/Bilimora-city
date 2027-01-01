import { useEffect, useMemo, useRef } from "react";
import type { MutableRefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { RapierRigidBody } from "@react-three/rapier";
import { defaultCameraConfig } from "@virtual-bilimora/game-config";
import * as THREE from "three";
import { useGameStore } from "@/store/game-store";
import { useInteractionStore } from "./interaction/stores/interaction-store";
import { useVehicleStore } from "./vehicles/stores/vehicle-store";

interface ThirdPersonCameraProps {
  bodyRef: MutableRefObject<RapierRigidBody | null>;
  yawRef: MutableRefObject<number>;
}

export function ThirdPersonCamera({ bodyRef, yawRef }: ThirdPersonCameraProps) {
  const { camera, gl, scene } = useThree();
  const cameraSettings = useGameStore((state) => state.camera);
  const setCameraDistance = useGameStore((state) => state.setCameraDistance);
  const pitchRef = useRef(0.22);
  const draggingRef = useRef(false);
  const pointerRef = useRef({ x: 0, y: 0 });
  const initializedRef = useRef(false);
  const resetVersionRef = useRef(useGameStore.getState().playerResetVersion);
  const targetRef = useRef(new THREE.Vector3());
  const smoothedTargetRef = useRef(new THREE.Vector3());
  const desiredRef = useRef(new THREE.Vector3());
  const directionRef = useRef(new THREE.Vector3());
  const raycaster = useMemo(() => new THREE.Raycaster(), []);

  useEffect(() => {
    const element = gl.domElement;
    const onPointerDown = (event: PointerEvent) => {
      if (
        useGameStore.getState().status !== "playing" ||
        useInteractionStore.getState().active ||
        useVehicleStore.getState().activeVehicleId ||
        event.button !== 0
      )
        return;
      draggingRef.current = true;
      pointerRef.current = { x: event.clientX, y: event.clientY };
      element.setPointerCapture?.(event.pointerId);
    };
    const onPointerMove = (event: PointerEvent) => {
      if (
        !draggingRef.current ||
        useGameStore.getState().status !== "playing" ||
        useInteractionStore.getState().active ||
        useVehicleStore.getState().activeVehicleId
      )
        return;
      const deltaX = event.movementX || event.clientX - pointerRef.current.x;
      const deltaY = event.movementY || event.clientY - pointerRef.current.y;
      pointerRef.current = { x: event.clientX, y: event.clientY };
      yawRef.current -= deltaX * cameraSettings.sensitivity;
      pitchRef.current = THREE.MathUtils.clamp(
        pitchRef.current + deltaY * cameraSettings.sensitivity * (cameraSettings.invertY ? -1 : 1),
        defaultCameraConfig.minPitch,
        defaultCameraConfig.maxPitch,
      );
    };
    const onPointerUp = (event: PointerEvent) => {
      draggingRef.current = false;
      if (element.hasPointerCapture?.(event.pointerId))
        element.releasePointerCapture(event.pointerId);
    };
    const onWheel = (event: WheelEvent) => {
      if (
        useGameStore.getState().status !== "playing" ||
        useInteractionStore.getState().active ||
        useVehicleStore.getState().activeVehicleId
      )
        return;
      event.preventDefault();
      setCameraDistance(
        THREE.MathUtils.clamp(
          useGameStore.getState().camera.distance + event.deltaY * 0.008,
          defaultCameraConfig.minDistance,
          defaultCameraConfig.maxDistance,
        ),
      );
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
  }, [cameraSettings.sensitivity, gl, setCameraDistance, yawRef]);

  useFrame((_, frameDelta) => {
    const body = bodyRef.current;
    if (!body) return;
    if (useVehicleStore.getState().activeVehicleId) return;

    const resetVersion = useGameStore.getState().playerResetVersion;
    if (resetVersion !== resetVersionRef.current) {
      yawRef.current = useGameStore.getState().player.rotationY;
      pitchRef.current = 0.22;
      resetVersionRef.current = resetVersion;
    }

    const position = body.translation();
    const target = targetRef.current.set(
      position.x,
      position.y + cameraSettings.height,
      position.z,
    );
    const distance = cameraSettings.distance;
    const horizontalDistance = distance * Math.cos(pitchRef.current);
    const desired = desiredRef.current.set(
      target.x + Math.sin(yawRef.current) * horizontalDistance,
      target.y + Math.sin(pitchRef.current) * distance,
      target.z + Math.cos(yawRef.current) * horizontalDistance,
    );
    const direction = directionRef.current.copy(desired).sub(target);
    const desiredDistance = direction.length();
    direction.normalize();
    raycaster.set(target, direction);
    raycaster.near = 0.05;
    raycaster.far = desiredDistance;
    let shortenForCollision = false;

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
      const safeDistance = Math.max(0.2, blocker.distance - 0.22);
      shortenForCollision = camera.position.distanceTo(target) > safeDistance;
      desired.copy(target).addScaledVector(direction, safeDistance);
    }

    const smoothing = 1 - Math.exp(-defaultCameraConfig.smoothing * Math.min(frameDelta, 0.05));
    if (!initializedRef.current) {
      smoothedTargetRef.current.copy(target);
      camera.position.copy(desired);
      initializedRef.current = true;
    } else {
      smoothedTargetRef.current.lerp(target, smoothing);
      camera.position.lerp(desired, shortenForCollision ? 1 : smoothing);
    }
    camera.lookAt(smoothedTargetRef.current);
  });

  return null;
}
