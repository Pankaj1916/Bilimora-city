import type { ReactNode } from "react";
import { Physics } from "@react-three/rapier";
import { defaultPhysicsConfig } from "@virtual-bilimora/game-config";
import type { WorldCoordinateBounds } from "@virtual-bilimora/shared-types";
import { Terrain } from "./world/terrain/Terrain";

interface PhysicsWorldProps {
  children: ReactNode;
  paused: boolean;
  bounds: WorldCoordinateBounds;
}

export function PhysicsWorld({ children, paused, bounds }: PhysicsWorldProps) {
  return (
    <Physics
      gravity={[
        defaultPhysicsConfig.gravity[0],
        defaultPhysicsConfig.gravity[1],
        defaultPhysicsConfig.gravity[2],
      ]}
      paused={paused}
      timeStep={defaultPhysicsConfig.fixedTimeStep}
      colliders={false}
      numSolverIterations={6}
    >
      <Terrain bounds={bounds} />
      {children}
    </Physics>
  );
}
