import { useEffect } from "react";
import { OrbitControls, Sky } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import {
  defaultCameraConfig,
  defaultEnvironmentConfiguration,
  defaultPhysicsConfig,
  defaultRendererConfig,
} from "@virtual-bilimora/game-config";
import * as THREE from "three";
import { useGameStore } from "@/store/game-store";

export function CameraSystem() {
  return (
    <OrbitControls
      makeDefault
      target={defaultCameraConfig.target}
      minDistance={defaultCameraConfig.minDistance}
      maxDistance={defaultCameraConfig.maxDistance}
      maxPolarAngle={Math.PI / 2.05}
      enableDamping
    />
  );
}

export function LightingSystem() {
  return (
    <>
      <hemisphereLight
        args={["#d9edff", "#54644a", defaultEnvironmentConfiguration.ambientLightIntensity]}
      />
      <directionalLight
        castShadow={defaultRendererConfig.shadows}
        position={[70, 95, 25]}
        intensity={defaultEnvironmentConfiguration.sunlightIntensity}
        color="#fff0d6"
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-120}
        shadow-camera-right={120}
        shadow-camera-top={120}
        shadow-camera-bottom={-120}
        shadow-bias={-0.0001}
      />
    </>
  );
}

export function WorldEnvironment() {
  return (
    <>
      <color attach="background" args={[defaultEnvironmentConfiguration.skyColor]} />
      <fog
        attach="fog"
        args={[
          defaultEnvironmentConfiguration.skyColor,
          defaultEnvironmentConfiguration.fogNear,
          defaultEnvironmentConfiguration.fogFar,
        ]}
      />
      <Sky
        distance={1000}
        sunPosition={[70, 90, 20]}
        inclination={0.48}
        azimuth={0.25}
        turbidity={7}
        rayleigh={1.2}
        mieCoefficient={0.004}
      />
    </>
  );
}

export function PhysicsWorld() {
  const ground = defaultPhysicsConfig.groundLevel;
  return (
    <group name="static-world-ground">
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, ground, 0]}>
        <planeGeometry args={[1400, 1400, 1, 1]} />
        <meshStandardMaterial
          color={defaultEnvironmentConfiguration.groundColor}
          roughness={0.92}
        />
      </mesh>
      <gridHelper args={[360, 48, "#84927a", "#8e9a84"]} position={[0, ground + 0.015, 0]} />
      <mesh receiveShadow position={[0, 0.035, 0]}>
        <boxGeometry args={[8, 0.07, 8]} />
        <meshStandardMaterial color="#c4b28d" roughness={0.86} />
      </mesh>
    </group>
  );
}

export function PlayerSystem() {
  const spawn = useGameStore((state) => state.player.spawnPosition);
  return <group name="initial-spawn" position={[spawn.x, spawn.y, spawn.z]} />;
}

export function GameScene() {
  const { gl, scene } = useThree();
  const quality = useGameStore((state) => state.quality);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = defaultRendererConfig.exposure;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = defaultRendererConfig.shadows;
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.background = new THREE.Color(defaultEnvironmentConfiguration.skyColor);
  }, [gl, scene]);

  useEffect(() => {
    gl.setPixelRatio(Math.min(window.devicePixelRatio, defaultRendererConfig.dpr[quality]));
    gl.shadowMap.enabled = quality !== "low";
  }, [gl, quality]);

  return (
    <>
      <CameraSystem />
      <WorldEnvironment />
      <LightingSystem />
      <PhysicsWorld />
      <PlayerSystem />
    </>
  );
}
