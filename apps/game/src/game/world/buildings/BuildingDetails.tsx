import { useLayoutEffect, useMemo, useRef } from "react";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import type { GeographicCoordinate } from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";
import { defaultTownEnvironmentConfig } from "@virtual-bilimora/game-config";
import type { BuildingVolume } from "./BuildingGenerator";

type DetailKind =
  | "windowFrame"
  | "windowGlass"
  | "door"
  | "shutter"
  | "signboard"
  | "awning"
  | "parapet"
  | "balcony"
  | "balconyRail";

interface DetailInstance {
  matrix: THREE.Matrix4;
  color: THREE.Color;
}

type DetailInstances = Record<DetailKind, DetailInstance[]>;

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const placeholderMaterial = new THREE.MeshStandardMaterial();
const detailMaterialSettings: Record<
  DetailKind,
  { roughness: number; metalness: number; castShadow: boolean }
> = {
  windowFrame: { roughness: 0.82, metalness: 0.02, castShadow: false },
  windowGlass: { roughness: 0.35, metalness: 0.12, castShadow: false },
  door: { roughness: 0.82, metalness: 0.02, castShadow: true },
  shutter: { roughness: 0.58, metalness: 0.26, castShadow: false },
  signboard: { roughness: 0.72, metalness: 0.02, castShadow: false },
  awning: { roughness: 0.9, metalness: 0, castShadow: false },
  parapet: { roughness: 0.88, metalness: 0, castShadow: true },
  balcony: { roughness: 0.85, metalness: 0.02, castShadow: true },
  balconyRail: { roughness: 0.55, metalness: 0.28, castShadow: false },
};

function emptyInstances(): DetailInstances {
  return {
    windowFrame: [],
    windowGlass: [],
    door: [],
    shutter: [],
    signboard: [],
    awning: [],
    parapet: [],
    balcony: [],
    balconyRail: [],
  };
}

function stableColor(seed: number, offset: number): THREE.Color {
  const colors = ["#e6c96f", "#d68154", "#5e8a86", "#d9d0b9", "#a77d64"];
  return new THREE.Color(colors[(seed + offset) % colors.length]!);
}

function addBox(
  instances: DetailInstances,
  kind: DetailKind,
  position: THREE.Vector3,
  yaw: number,
  size: [number, number, number],
  color: THREE.Color,
): void {
  const matrix = new THREE.Matrix4().compose(
    position,
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
    new THREE.Vector3(...size),
  );
  instances[kind].push({ matrix, color });
}

function buildingEdge(
  volume: BuildingVolume,
  edgeIndex: number,
  origin: GeographicCoordinate,
): { midpoint: THREE.Vector3; outward: THREE.Vector3; yaw: number; length: number } | null {
  const ring = volume.footprint[0];
  if (!ring || ring.length < 4) return null;
  const current = ring[edgeIndex];
  const next = ring[(edgeIndex + 1) % (ring.length - 1)];
  if (!current || !next) return null;
  const a = latLonToWorld({ latitude: current[1], longitude: current[0] }, origin);
  const b = latLonToWorld({ latitude: next[1], longitude: next[0] }, origin);
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.1) return null;
  const midpoint = new THREE.Vector3((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
  const center = new THREE.Vector3(0, 0, 0);
  for (const [longitude, latitude] of ring.slice(0, -1)) {
    const point = latLonToWorld({ latitude, longitude }, origin);
    center.x += point.x / (ring.length - 1);
    center.z += point.z / (ring.length - 1);
  }

  let yaw = Math.atan2(-dz, dx);
  const outward = new THREE.Vector3(-dz / length, 0, dx / length);
  const side = new THREE.Vector3().subVectors(midpoint, center);
  if (outward.dot(side) < 0) {
    yaw += Math.PI;
    outward.negate();
  }
  return { midpoint, outward, yaw, length };
}

export function createBuildingDetails(
  volumes: BuildingVolume[],
  origin: GeographicCoordinate,
): {
  instances: DetailInstances;
  shopSigns: Array<{ volume: BuildingVolume; position: THREE.Vector3; yaw: number }>;
} {
  const instances = emptyInstances();
  const shopSigns: Array<{ volume: BuildingVolume; position: THREE.Vector3; yaw: number }> = [];
  const buildingConfig = defaultTownEnvironmentConfig.building;
  const frameColor = new THREE.Color("#e8dcc4");
  const glassColor = new THREE.Color("#67888a");
  const shutterColor = new THREE.Color("#657477");
  const railingColor = new THREE.Color("#554d43");

  for (const volume of volumes) {
    const ring = volume.footprint[0];
    if (!ring || ring.length < 4) continue;
    const floorHeight = buildingConfig.floorHeightMeters;
    const floors = Math.max(1, Math.min(volume.floors, Math.floor(volume.heightMeters / 2)));
    for (let edgeIndex = 0; edgeIndex < ring.length - 1; edgeIndex += 1) {
      const edge = buildingEdge(volume, edgeIndex, origin);
      if (!edge) continue;
      const { midpoint, outward, yaw, length } = edge;
      const isFront = edgeIndex === volume.frontEdgeIndex;
      const topY = volume.heightMeters - buildingConfig.parapetHeightMeters / 2;
      addBox(
        instances,
        "parapet",
        new THREE.Vector3(midpoint.x, topY, midpoint.z).addScaledVector(outward, 0.02),
        yaw,
        [length, buildingConfig.parapetHeightMeters, 0.16],
        new THREE.Color("#e4d8c3"),
      );

      const columns = Math.min(6, Math.floor((length - 0.5) / 1.65));
      if (columns < 1) continue;
      const gap = length / columns;
      const firstCenter = -(length / 2) + gap / 2;
      for (let floor = 0; floor < floors; floor += 1) {
        const y = floor * floorHeight + 1.55;
        if (y + buildingConfig.windowHeightMeters / 2 > volume.heightMeters - 0.3) continue;
        for (let column = 0; column < columns; column += 1) {
          const offset = firstCenter + column * gap;
          const isStoreOpening =
            isFront &&
            floor === 0 &&
            volume.storefrontLabel !== null &&
            column === Math.floor(columns / 2);
          const isDoor =
            isFront &&
            floor === 0 &&
            volume.storefrontLabel === null &&
            column === Math.floor(columns / 2);
          const x = midpoint.x + Math.cos(yaw) * offset;
          const z = midpoint.z - Math.sin(yaw) * offset;
          const facePosition = new THREE.Vector3(x, y, z).addScaledVector(outward, 0.08);

          if (isStoreOpening) {
            addBox(
              instances,
              "shutter",
              new THREE.Vector3(x, 1.15, z).addScaledVector(outward, 0.09),
              yaw,
              [Math.min(1.55, gap * 0.86), 1.9, 0.09],
              shutterColor,
            );
            const signWidth = Math.min(length * 0.72, 3.5);
            addBox(
              instances,
              "signboard",
              new THREE.Vector3(x, 2.35, z).addScaledVector(outward, 0.18),
              yaw,
              [signWidth, 0.52, 0.13],
              stableColor(volume.seed, 1),
            );
            addBox(
              instances,
              "awning",
              new THREE.Vector3(x, 2.02, z).addScaledVector(outward, 0.44),
              yaw,
              [signWidth, 0.13, 0.72],
              stableColor(volume.seed, 2),
            );
            shopSigns.push({
              volume,
              position: new THREE.Vector3(x, 2.35, z).addScaledVector(outward, 0.29),
              yaw,
            });
            continue;
          }

          if (isDoor) {
            addBox(
              instances,
              "door",
              new THREE.Vector3(x, 1.05, z).addScaledVector(outward, 0.08),
              yaw,
              [0.88, 2.05, 0.12],
              new THREE.Color("#805a42"),
            );
            continue;
          }

          const windowSize: [number, number, number] = [
            Math.min(buildingConfig.windowWidthMeters, gap * 0.62),
            buildingConfig.windowHeightMeters,
            buildingConfig.facadeDepthMeters,
          ];
          addBox(
            instances,
            "windowFrame",
            facePosition,
            yaw,
            [windowSize[0] + 0.18, windowSize[1] + 0.18, windowSize[2]],
            frameColor,
          );
          addBox(
            instances,
            "windowGlass",
            facePosition.clone().addScaledVector(outward, 0.065),
            yaw,
            [windowSize[0], windowSize[1], 0.035],
            glassColor,
          );
          if (floor === 0 || (volume.seed + column + floor) % 2 === 0) {
            addBox(
              instances,
              "awning",
              facePosition
                .clone()
                .add(new THREE.Vector3(0, windowSize[1] / 2 + 0.1, 0))
                .addScaledVector(outward, 0.18),
              yaw,
              [windowSize[0] + 0.16, 0.08, 0.3],
              new THREE.Color("#ded0b6"),
            );
          }
        }
      }

      if (isFront && volume.visualType === "apartment" && floors > 1 && length > 3) {
        for (let floor = 1; floor < floors; floor += 2) {
          const balconyY = floor * floorHeight + 0.2;
          const balconyPosition = new THREE.Vector3(midpoint.x, balconyY, midpoint.z);
          addBox(
            instances,
            "balcony",
            balconyPosition.clone().addScaledVector(outward, 0.34),
            yaw,
            [Math.min(1.6, length * 0.45), 0.14, 0.7],
            new THREE.Color("#b9a78e"),
          );
          addBox(
            instances,
            "balconyRail",
            balconyPosition
              .clone()
              .add(new THREE.Vector3(0, 0.48, 0))
              .addScaledVector(outward, 0.66),
            yaw,
            [Math.min(1.6, length * 0.45), 0.7, 0.07],
            railingColor,
          );
        }
      }
    }
  }

  return { instances, shopSigns };
}

function InstancedDetail({ kind, instances }: { kind: DetailKind; instances: DetailInstance[] }) {
  const meshRef = useRef<THREE.InstancedMesh>(null);
  const settings = detailMaterialSettings[kind];

  useLayoutEffect(() => {
    const mesh = meshRef.current;
    if (!mesh) return;
    mesh.count = instances.length;
    instances.forEach(({ matrix, color }, index) => {
      mesh.setMatrixAt(index, matrix);
      mesh.setColorAt(index, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [instances]);

  if (instances.length === 0) return null;
  return (
    <instancedMesh
      ref={meshRef}
      args={[unitBox, placeholderMaterial, instances.length]}
      castShadow={settings.castShadow}
      receiveShadow
      frustumCulled
    >
      <meshStandardMaterial
        color="#ffffff"
        roughness={settings.roughness}
        metalness={settings.metalness}
      />
    </instancedMesh>
  );
}

export function BuildingDetails({
  volumes,
  origin,
}: {
  volumes: BuildingVolume[];
  origin: GeographicCoordinate;
}) {
  const details = useMemo(() => createBuildingDetails(volumes, origin), [volumes, origin]);

  return (
    <group name="procedural-building-details">
      {(Object.keys(details.instances) as DetailKind[]).map((kind) => (
        <InstancedDetail key={kind} kind={kind} instances={details.instances[kind]} />
      ))}
      {details.shopSigns.map(({ volume, position, yaw }) => (
        <Html
          key={`shop-sign-${volume.featureId}`}
          center
          transform
          position={position.toArray()}
          rotation={[0, yaw, 0]}
          distanceFactor={14}
          style={{ pointerEvents: "none", whiteSpace: "nowrap" }}
        >
          <span
            className="shopfront-label"
            data-source={volume.storefrontLabelSource ?? "estimated"}
            title={
              volume.storefrontLabelSource === "osm-name"
                ? "Name from OpenStreetMap"
                : "Generic visual estimate, not a verified business"
            }
          >
            {volume.storefrontLabel}
          </span>
        </Html>
      ))}
    </group>
  );
}
