import { lazy, Suspense, useEffect } from "react";
import { Sky } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import {
  defaultEnvironmentConfiguration,
  defaultRendererConfig,
} from "@virtual-bilimora/game-config";
import * as THREE from "three";
import { useGameStore } from "@/store/game-store";
import { PreviewCharacter } from "./PreviewCharacter";
import { AmbientAudioLifecycle } from "./environment/audio/AmbientAudioLifecycle";

const PlayableWorld = lazy(() =>
  import("./PlayableWorld").then((module) => ({ default: module.PlayableWorld })),
);

export function LightingSystem() {
  const quality = useGameStore((state) => state.quality);
  const shadowMapSize = quality === "high" ? 2048 : 1024;

  return (
    <>
      <hemisphereLight
        args={["#d9edff", "#54644a", defaultEnvironmentConfiguration.ambientLightIntensity]}
      />
      <ambientLight intensity={0.2} color="#fff5e4" />
      <directionalLight
        castShadow={quality !== "low"}
        position={[18, 28, 12]}
        intensity={defaultEnvironmentConfiguration.sunlightIntensity}
        color="#fff0d6"
        shadow-mapSize-width={shadowMapSize}
        shadow-mapSize-height={shadowMapSize}
        shadow-camera-left={-24}
        shadow-camera-right={24}
        shadow-camera-top={24}
        shadow-camera-bottom={-24}
        shadow-camera-near={1}
        shadow-camera-far={70}
        shadow-bias={-0.0002}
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

export function GameScene() {
  const { gl, scene } = useThree();
  const quality = useGameStore((state) => state.quality);
  const status = useGameStore((state) => state.status);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = defaultRendererConfig.exposure;
    gl.outputColorSpace = THREE.SRGBColorSpace;
    gl.shadowMap.enabled = quality !== "low";
    gl.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.background = new THREE.Color(defaultEnvironmentConfiguration.skyColor);
  }, [gl, quality, scene]);

  return (
    <>
      <AmbientAudioLifecycle />
      <WorldEnvironment />
      <LightingSystem />
      {status === "playing" || status === "paused" ? (
        <Suspense fallback={null}>
          <PlayableWorld />
        </Suspense>
      ) : (
        <PreviewCharacter />
      )}
    </>
  );
}
