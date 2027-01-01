import { useEffect, useMemo } from "react";
import { RigidBody } from "@react-three/rapier";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as THREE from "three";
import type { GeographicCoordinate, MapFeatureCollection } from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";
import { BuildingMesh } from "./BuildingMesh";
import { generateBuildingVolumes, groupBuildingVolumes } from "./BuildingGenerator";
import { BuildingDetails } from "./BuildingDetails";
import { buildingColor } from "./BuildingMaterial";

interface BuildingSystemProps {
  features: MapFeatureCollection;
  origin: GeographicCoordinate;
  debug: boolean;
}

function createBuildingGeometry(
  volumes: ReturnType<typeof generateBuildingVolumes>,
  origin: GeographicCoordinate,
): THREE.BufferGeometry | null {
  const geometries: THREE.BufferGeometry[] = [];

  for (const volume of volumes) {
    const outer = volume.footprint[0];
    if (!outer || outer.length < 4) continue;
    const shape = new THREE.Shape();
    const outerPoints = outer.slice(0, -1).map(([longitude, latitude]) => {
      const point = latLonToWorld({ latitude, longitude }, origin);
      return new THREE.Vector2(point.x, -point.z);
    });
    if (outerPoints.length < 3) continue;
    shape.moveTo(outerPoints[0]!.x, outerPoints[0]!.y);
    for (const point of outerPoints.slice(1)) shape.lineTo(point.x, point.y);
    shape.closePath();

    for (const ring of volume.footprint.slice(1)) {
      const points = ring.slice(0, -1).map(([longitude, latitude]) => {
        const point = latLonToWorld({ latitude, longitude }, origin);
        return new THREE.Vector2(point.x, -point.z);
      });
      if (points.length < 3) continue;
      const hole = new THREE.Path();
      hole.moveTo(points[0]!.x, points[0]!.y);
      for (const point of points.slice(1)) hole.lineTo(point.x, point.y);
      hole.closePath();
      shape.holes.push(hole);
    }

    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: volume.heightMeters,
      bevelEnabled: false,
      curveSegments: 1,
    });
    geometry.rotateX(-Math.PI / 2);
    const facadeColor = new THREE.Color(buildingColor(volume.visualType, volume.seed));
    const positionCount = geometry.getAttribute("position").count;
    const colors = new Float32Array(positionCount * 3);
    for (let index = 0; index < positionCount; index += 1) {
      colors[index * 3] = facadeColor.r;
      colors[index * 3 + 1] = facadeColor.g;
      colors[index * 3 + 2] = facadeColor.b;
    }
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometries.push(geometry);
  }

  if (geometries.length === 0) return null;
  const merged = mergeGeometries(geometries, false);
  for (const geometry of geometries) geometry.dispose();
  if (!merged) throw new Error("Building geometries could not be merged.");
  merged.computeVertexNormals();
  merged.computeBoundingSphere();
  return merged;
}

export function BuildingSystem({ features, origin, debug }: BuildingSystemProps) {
  const volumes = useMemo(() => generateBuildingVolumes(features, origin), [features, origin]);
  const groupedVolumes = useMemo(
    () => groupBuildingVolumes(volumes, (volume) => volume.visualType),
    [volumes],
  );
  const batches = useMemo(
    () =>
      [...groupedVolumes].flatMap(([category, categoryVolumes]) => {
        const geometry = createBuildingGeometry(categoryVolumes, origin);
        return geometry ? [{ category, geometry }] : [];
      }),
    [groupedVolumes, origin],
  );

  useEffect(
    () => () => {
      for (const batch of batches) batch.geometry.dispose();
    },
    [batches],
  );

  if (batches.length === 0) return null;

  return (
    <RigidBody type="fixed" colliders="trimesh" friction={0.9} restitution={0}>
      <group>
        {batches.map(({ category, geometry }) => (
          <BuildingMesh key={category} category={category} geometry={geometry} debug={debug} />
        ))}
        <BuildingDetails volumes={volumes} origin={origin} />
      </group>
    </RigidBody>
  );
}
