import * as THREE from "three";
import type { GeographicCoordinate, MapPosition } from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";

function ringPath(ring: MapPosition[], origin: GeographicCoordinate): THREE.Vector2[] {
  const positions =
    ring.length > 1 && ring[0]?.[0] === ring.at(-1)?.[0] && ring[0]?.[1] === ring.at(-1)?.[1]
      ? ring.slice(0, -1)
      : ring;

  return positions.map(([longitude, latitude]) => {
    const point = latLonToWorld({ latitude, longitude }, origin);
    return new THREE.Vector2(point.x, -point.z);
  });
}

export function createPolygonSurfaceGeometry(
  rings: MapPosition[][],
  origin: GeographicCoordinate,
  height: number,
): THREE.BufferGeometry | null {
  if (!rings[0] || rings[0].length < 4) return null;
  const outer = ringPath(rings[0], origin);
  if (outer.length < 3) return null;

  const shape = new THREE.Shape();
  shape.moveTo(outer[0]!.x, outer[0]!.y);
  for (const point of outer.slice(1)) shape.lineTo(point.x, point.y);
  shape.closePath();

  for (const ring of rings.slice(1)) {
    const holePoints = ringPath(ring, origin);
    if (holePoints.length < 3) continue;
    const hole = new THREE.Path();
    hole.moveTo(holePoints[0]!.x, holePoints[0]!.y);
    for (const point of holePoints.slice(1)) hole.lineTo(point.x, point.y);
    hole.closePath();
    shape.holes.push(hole);
  }

  const geometry = new THREE.ShapeGeometry(shape);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, height, 0);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
