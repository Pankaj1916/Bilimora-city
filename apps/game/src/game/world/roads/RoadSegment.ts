import * as THREE from "three";
import type { GeographicCoordinate, MapPosition } from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";

export interface WorldPoint {
  x: number;
  z: number;
}

export interface RibbonPath {
  points: WorldPoint[];
  width: number;
  height?: number;
  lateralOffset?: number;
}

function perpendicular(start: WorldPoint, end: WorldPoint): WorldPoint {
  const deltaX = end.x - start.x;
  const deltaZ = end.z - start.z;
  const length = Math.hypot(deltaX, deltaZ) || 1;
  return { x: -deltaZ / length, z: deltaX / length };
}

export function offsetPolyline(points: WorldPoint[], distance: number): WorldPoint[] {
  if (points.length < 2 || distance === 0) return points.map((point) => ({ ...point }));

  return points.map((point, index) => {
    const previous = points[Math.max(index - 1, 0)]!;
    const next = points[Math.min(index + 1, points.length - 1)]!;
    const incoming = perpendicular(previous, point);
    const outgoing = perpendicular(point, next);
    const miterX = incoming.x + outgoing.x;
    const miterZ = incoming.z + outgoing.z;
    const miterLength = Math.hypot(miterX, miterZ);
    if (miterLength < 1e-6) {
      return { x: point.x + outgoing.x * distance, z: point.z + outgoing.z * distance };
    }

    const unitX = miterX / miterLength;
    const unitZ = miterZ / miterLength;
    const denominator = unitX * outgoing.x + unitZ * outgoing.z;
    const scale = Math.min(
      Math.abs(distance) * 3,
      Math.abs(distance / Math.max(0.35, denominator)),
    );
    const direction = Math.sign(distance);
    return {
      x: point.x + unitX * scale * direction,
      z: point.z + unitZ * scale * direction,
    };
  });
}

export function mapLineToWorld(
  positions: MapPosition[],
  origin: GeographicCoordinate,
): WorldPoint[] {
  return positions.map(([longitude, latitude]) => latLonToWorld({ latitude, longitude }, origin));
}

function appendRibbon(path: RibbonPath, vertices: number[], indices: number[]): void {
  const points = path.points.filter(
    (point, index) =>
      index === 0 ||
      Math.hypot(point.x - path.points[index - 1]!.x, point.z - path.points[index - 1]!.z) > 0.02,
  );
  if (points.length < 2 || path.width <= 0) return;

  const centerline =
    path.lateralOffset && path.lateralOffset !== 0
      ? offsetPolyline(points, path.lateralOffset)
      : points;
  const halfWidth = path.width / 2;
  const left = centerline.map((point, index) => {
    const previous = centerline[Math.max(0, index - 1)]!;
    const next = centerline[Math.min(centerline.length - 1, index + 1)]!;
    const incoming = perpendicular(previous, point);
    const outgoing = perpendicular(point, next);
    const miterX = incoming.x + outgoing.x;
    const miterZ = incoming.z + outgoing.z;
    const length = Math.hypot(miterX, miterZ);
    if (length < 1e-6)
      return { x: point.x + outgoing.x * halfWidth, z: point.z + outgoing.z * halfWidth };
    const unitX = miterX / length;
    const unitZ = miterZ / length;
    const denominator = Math.max(0.35, unitX * outgoing.x + unitZ * outgoing.z);
    const scale = Math.min(halfWidth * 3, halfWidth / denominator);
    return { x: point.x + unitX * scale, z: point.z + unitZ * scale };
  });
  const right = centerline.map((point, index) => {
    const previous = centerline[Math.max(0, index - 1)]!;
    const next = centerline[Math.min(centerline.length - 1, index + 1)]!;
    const incoming = perpendicular(previous, point);
    const outgoing = perpendicular(point, next);
    const miterX = incoming.x + outgoing.x;
    const miterZ = incoming.z + outgoing.z;
    const length = Math.hypot(miterX, miterZ);
    if (length < 1e-6)
      return { x: point.x - outgoing.x * halfWidth, z: point.z - outgoing.z * halfWidth };
    const unitX = miterX / length;
    const unitZ = miterZ / length;
    const denominator = Math.max(0.35, unitX * outgoing.x + unitZ * outgoing.z);
    const scale = Math.min(halfWidth * 3, halfWidth / denominator);
    return { x: point.x - unitX * scale, z: point.z - unitZ * scale };
  });
  const base = vertices.length / 3;

  for (let index = 0; index < points.length; index += 1) {
    const leftPoint = left[index]!;
    const rightPoint = right[index]!;
    vertices.push(leftPoint.x, path.height ?? 0.015, leftPoint.z);
    vertices.push(rightPoint.x, path.height ?? 0.015, rightPoint.z);
    if (index === 0) continue;
    const current = base + index * 2;
    const previous = current - 2;
    indices.push(previous, current, previous + 1, previous + 1, current, current + 1);
  }
}

export function createRibbonGeometry(paths: RibbonPath[]): THREE.BufferGeometry {
  const vertices: number[] = [];
  const indices: number[] = [];
  for (const path of paths) appendRibbon(path, vertices, indices);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}

export function createIntersectionGeometry(
  intersections: Array<{ x: number; z: number; radius: number }>,
  height = 0.018,
): THREE.BufferGeometry {
  const vertices: number[] = [];
  const indices: number[] = [];
  const segments = 12;

  for (const intersection of intersections) {
    const base = vertices.length / 3;
    vertices.push(intersection.x, height, intersection.z);
    for (let index = 0; index < segments; index += 1) {
      const angle = (index / segments) * Math.PI * 2;
      vertices.push(
        intersection.x + Math.cos(angle) * intersection.radius,
        height,
        intersection.z + Math.sin(angle) * intersection.radius,
      );
    }
    for (let index = 0; index < segments; index += 1) {
      const current = base + 1 + index;
      const next = base + 1 + ((index + 1) % segments);
      indices.push(base, next, current);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  return geometry;
}
