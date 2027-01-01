import { Component, Suspense, useEffect } from "react";
import type { ReactNode } from "react";
import { Canvas } from "@react-three/fiber";
import { defaultCameraConfig, defaultRendererConfig } from "@virtual-bilimora/game-config";
import { useGameStore } from "@/store/game-store";
import { supportsWebGL } from "./capabilities";
import { GameScene } from "./GameScene";

interface BoundaryProps {
  children: ReactNode;
  onError: (error: Error) => void;
}

interface BoundaryState {
  hasError: boolean;
}

class SceneErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { hasError: false };

  override componentDidCatch(error: Error) {
    console.error("Virtual Bilimora 3D scene failed to render.", error);
    this.setState({ hasError: true });
    this.props.onError(error);
  }

  override render() {
    return this.state.hasError ? null : this.props.children;
  }
}

export function GameCanvas() {
  const status = useGameStore((state) => state.status);
  const setStatus = useGameStore((state) => state.setStatus);
  const setSceneError = useGameStore((state) => state.setSceneError);
  const quality = useGameStore((state) => state.quality);

  useEffect(() => {
    if (!supportsWebGL()) {
      setSceneError(null);
      setStatus("error");
    }
  }, [setSceneError, setStatus]);

  if (status === "error") return null;

  return (
    <div className="game-canvas" aria-label="Virtual Bilimora 3D world">
      <SceneErrorBoundary
        onError={(error) => {
          setSceneError(error.message);
          setStatus("error");
        }}
      >
        <Canvas
          shadows={quality !== "low"}
          dpr={Math.min(window.devicePixelRatio, defaultRendererConfig.dpr[quality])}
          camera={{
            fov: defaultCameraConfig.fov,
            near: defaultCameraConfig.near,
            far: defaultCameraConfig.far,
            position: defaultCameraConfig.position,
          }}
          gl={{
            antialias: defaultRendererConfig.antialias,
            powerPreference: "high-performance",
            failIfMajorPerformanceCaveat: false,
          }}
          onCreated={() => {
            if (useGameStore.getState().status === "loading") setStatus("mainMenu");
          }}
        >
          <Suspense fallback={null}>
            <GameScene />
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>
    </div>
  );
}
