import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import type { VehicleConfig } from "@virtual-bilimora/shared-types";

interface ProceduralVehicleModelProps {
  vehicle: VehicleConfig;
  speedRef: { current: number };
  steeringRef: { current: number };
  brakingRef: { current: boolean };
  headlights: boolean;
}

function vehicleColor(id: string, category: VehicleConfig["category"]): string {
  if (category === "auto-rickshaw") return "#d7a62b";
  if (category === "motorcycle") return "#b9362e";
  return id.includes("sedan") ? "#315b75" : "#3d7053";
}

export function ProceduralVehicleModel({
  vehicle,
  speedRef,
  steeringRef,
  brakingRef,
  headlights,
}: ProceduralVehicleModelProps) {
  const rollingRefs = useRef<(THREE.Group | null)[]>([]);
  const steeringGroupRef = useRef<THREE.Group>(null);
  const leanGroupRef = useRef<THREE.Group>(null);
  const brakeLightMaterialRef = useRef<THREE.MeshStandardMaterial>(null);
  const materials = useMemo(
    () => ({
      tire: new THREE.MeshStandardMaterial({ color: "#17191b", roughness: 0.92 }),
      hub: new THREE.MeshStandardMaterial({ color: "#aeb6bb", metalness: 0.72, roughness: 0.28 }),
      window: new THREE.MeshStandardMaterial({
        color: "#172a35",
        roughness: 0.24,
        metalness: 0.25,
      }),
    }),
    [],
  );
  const { width, height, length, wheelbase, wheelRadius } = vehicle.dimensions;
  const color = vehicleColor(vehicle.id, vehicle.category);
  const wheelX =
    vehicle.category === "motorcycle"
      ? 0
      : vehicle.category === "auto-rickshaw"
        ? width * 0.34
        : width * 0.39;
  const wheelZ = wheelbase / 2;
  const wheelPositions =
    vehicle.category === "motorcycle"
      ? [
          [0, wheelRadius, -wheelZ],
          [0, wheelRadius, wheelZ],
        ]
      : vehicle.category === "auto-rickshaw"
        ? [
            [0, wheelRadius, -wheelZ],
            [-wheelX, wheelRadius, wheelZ],
            [wheelX, wheelRadius, wheelZ],
          ]
        : [
            [-wheelX, wheelRadius, -wheelZ],
            [wheelX, wheelRadius, -wheelZ],
            [-wheelX, wheelRadius, wheelZ],
            [wheelX, wheelRadius, wheelZ],
          ];

  useFrame((_, delta) => {
    const roll = (speedRef.current / wheelRadius) * delta;
    for (const [index, wheel] of rollingRefs.current.entries()) {
      if (!wheel) continue;
      wheel.rotation.x += roll;
      if (vehicle.category !== "motorcycle" && index < (vehicle.category === "car" ? 2 : 1)) {
        wheel.rotation.y = steeringRef.current * 0.32;
      }
    }
    if (steeringGroupRef.current) steeringGroupRef.current.rotation.y = steeringRef.current * 0.45;
    if (leanGroupRef.current) {
      leanGroupRef.current.rotation.z =
        vehicle.category === "motorcycle"
          ? -steeringRef.current * Math.min(Math.abs(speedRef.current) / 12, 0.24)
          : 0;
    }
    if (brakeLightMaterialRef.current) {
      brakeLightMaterialRef.current.emissiveIntensity = brakingRef.current ? 1.5 : 0.2;
    }
  });

  useEffect(
    () => () => {
      Object.values(materials).forEach((material) => material.dispose());
    },
    [materials],
  );

  return (
    <group userData={{ cameraIgnore: true }} position={[0, -height / 2, 0]}>
      <group ref={leanGroupRef}>
        {vehicle.category === "car" ? (
          <>
            <mesh castShadow receiveShadow position={[0, height * 0.44, 0]}>
              <boxGeometry args={[width, height * 0.28, length * 0.76]} />
              <meshStandardMaterial color={color} metalness={0.28} roughness={0.48} />
            </mesh>
            <mesh castShadow position={[0, height * 0.76, length * 0.055]}>
              <boxGeometry args={[width * 0.78, height * 0.38, length * 0.43]} />
              <meshStandardMaterial color={color} metalness={0.2} roughness={0.42} />
            </mesh>
            <mesh position={[0, height * 0.77, length * 0.055]}>
              <boxGeometry args={[width * 0.73, height * 0.28, length * 0.39]} />
              <primitive object={materials.window} attach="material" />
            </mesh>
            <mesh position={[0, height * 0.28, -length * 0.455]}>
              <boxGeometry args={[width * 0.2, 0.14, 0.035]} />
              <meshStandardMaterial
                color={headlights ? "#fff1c2" : "#b9aa76"}
                emissive="#ffe1a0"
                emissiveIntensity={headlights ? 1.8 : 0.04}
              />
            </mesh>
            {headlights ? (
              <>
                <pointLight
                  position={[-width * 0.3, 0.1, -length * 0.53]}
                  color="#ffe8b5"
                  intensity={2}
                  distance={14}
                />
                <pointLight
                  position={[width * 0.3, 0.1, -length * 0.53]}
                  color="#ffe8b5"
                  intensity={2}
                  distance={14}
                />
              </>
            ) : null}
            <mesh position={[0, height * 0.31, length * 0.455]}>
              <boxGeometry args={[width * 0.62, 0.12, 0.035]} />
              <meshStandardMaterial
                ref={brakeLightMaterialRef}
                color="#9b2b28"
                emissive="#e32f25"
                emissiveIntensity={0.2}
              />
            </mesh>
            {[-1, 1].map((side) => (
              <group key={side} position={[side * width * 0.42, height * 0.78, -length * 0.18]}>
                <mesh rotation={[0, 0, side * -0.28]} position={[side * 0.09, 0.02, 0]}>
                  <boxGeometry args={[0.2, 0.045, 0.06]} />
                  <meshStandardMaterial color={color} metalness={0.3} roughness={0.5} />
                </mesh>
                <mesh position={[side * 0.18, 0.035, -0.015]}>
                  <boxGeometry args={[0.11, 0.08, 0.055]} />
                  <meshStandardMaterial color="#202d32" roughness={0.35} />
                </mesh>
              </group>
            ))}
          </>
        ) : vehicle.category === "motorcycle" ? (
          <>
            <mesh castShadow position={[0, height * 0.45, 0.04]}>
              <capsuleGeometry args={[0.12, 0.67, 4, 8]} />
              <meshStandardMaterial color={color} metalness={0.32} roughness={0.42} />
            </mesh>
            <mesh castShadow position={[0, height * 0.66, 0.22]}>
              <boxGeometry args={[0.33, 0.14, 0.5]} />
              <meshStandardMaterial color="#222326" roughness={0.78} />
            </mesh>
            <mesh position={[0, height * 0.42, -0.41]}>
              <sphereGeometry args={[0.13, 12, 8]} />
              <meshStandardMaterial
                color={headlights ? "#fff1c2" : "#b9aa76"}
                emissive="#ffe1a0"
                emissiveIntensity={headlights ? 2 : 0.02}
              />
            </mesh>
            <group ref={steeringGroupRef} position={[0, height * 0.73, -wheelZ]}>
              <mesh rotation={[0, 0, Math.PI / 2]}>
                <cylinderGeometry args={[0.025, 0.025, width * 1.4, 8]} />
                <meshStandardMaterial color="#272a2c" metalness={0.55} roughness={0.34} />
              </mesh>
              {[-1, 1].map((side) => (
                <group key={side} position={[side * 0.21, 0.02, 0]}>
                  <mesh position={[side * 0.1, 0.09, 0.02]} rotation={[0, 0, side * -0.45]}>
                    <boxGeometry args={[0.025, 0.18, 0.025]} />
                    <meshStandardMaterial color="#3c4448" metalness={0.6} roughness={0.36} />
                  </mesh>
                  <mesh position={[side * 0.16, 0.19, 0.02]}>
                    <boxGeometry args={[0.13, 0.07, 0.045]} />
                    <meshStandardMaterial color="#242b2e" roughness={0.32} />
                  </mesh>
                </group>
              ))}
              <mesh position={[0, 0.16, -0.05]}>
                <sphereGeometry args={[0.09, 10, 8]} />
                <meshStandardMaterial color={color} />
              </mesh>
            </group>
            <mesh position={[0, height * 0.48, wheelZ * 0.55]}>
              <boxGeometry args={[0.28, 0.11, 0.45]} />
              <meshStandardMaterial color="#1d2022" roughness={0.7} />
            </mesh>
          </>
        ) : (
          <>
            <mesh castShadow receiveShadow position={[0, height * 0.34, 0.06]}>
              <boxGeometry args={[width * 0.9, height * 0.28, length * 0.82]} />
              <meshStandardMaterial color={color} metalness={0.16} roughness={0.58} />
            </mesh>
            <mesh castShadow position={[0, height * 0.68, length * 0.035]}>
              <boxGeometry args={[width * 0.82, height * 0.43, length * 0.47]} />
              <meshStandardMaterial color="#25302d" roughness={0.68} />
            </mesh>
            <mesh position={[0, height * 0.69, length * 0.035]}>
              <boxGeometry args={[width * 0.78, height * 0.31, length * 0.44]} />
              <primitive object={materials.window} attach="material" />
            </mesh>
            <mesh position={[0, height * 0.4, -length * 0.45]}>
              <boxGeometry args={[0.36, 0.22, 0.04]} />
              <meshStandardMaterial
                color={headlights ? "#fff1c2" : "#b9aa76"}
                emissive="#ffe1a0"
                emissiveIntensity={headlights ? 1.8 : 0.04}
              />
            </mesh>
            {headlights ? (
              <pointLight
                position={[0, 0.12, -length * 0.52]}
                color="#ffe8b5"
                intensity={3}
                distance={12}
              />
            ) : null}
            <mesh position={[0, height * 0.29, length * 0.47]}>
              <boxGeometry args={[0.72, 0.12, 0.035]} />
              <meshStandardMaterial
                ref={brakeLightMaterialRef}
                color="#9b2b28"
                emissive="#e32f25"
                emissiveIntensity={0.2}
              />
            </mesh>
            <mesh position={[0, height * 0.89, length * 0.02]}>
              <boxGeometry args={[width * 0.86, 0.06, 0.05]} />
              <meshStandardMaterial color="#d9bd63" metalness={0.2} roughness={0.5} />
            </mesh>
          </>
        )}
        {wheelPositions.map(([x, y, z], index) => (
          <group
            key={index}
            ref={(instance) => {
              rollingRefs.current[index] = instance;
            }}
            position={[x!, y!, z!]}
          >
            <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry
                args={[
                  wheelRadius,
                  wheelRadius,
                  vehicle.category === "motorcycle" ? 0.14 : 0.19,
                  16,
                ]}
              />
              <primitive object={materials.tire} attach="material" />
            </mesh>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[wheelRadius * 0.52, wheelRadius * 0.52, 0.2, 12]} />
              <primitive object={materials.hub} attach="material" />
            </mesh>
          </group>
        ))}
        {vehicle.category === "auto-rickshaw" ? (
          <mesh position={[0, height * 0.92, length * 0.03]}>
            <boxGeometry args={[width * 0.9, 0.08, length * 0.52]} />
            <meshStandardMaterial color="#202522" roughness={0.76} />
          </mesh>
        ) : null}
      </group>
    </group>
  );
}
