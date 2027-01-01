import { defaultInteractionCatalog, defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import { latLonToWorld } from "@virtual-bilimora/shared-types";
import type {
  GameCoordinate,
  GeographicCoordinate,
  MapFeature,
  MapFeatureCollection,
  WorldInteractionMetadata,
} from "@virtual-bilimora/shared-types";
import { landmarkPresentation } from "../../world/landmarks/LandmarkRegistry";
import type { InteractionTarget } from "./InteractionTypes";

function featureAnchor(feature: MapFeature): GeographicCoordinate | null {
  const geometry = feature.geometry;
  if (geometry.type === "Point") {
    return { longitude: geometry.coordinates[0], latitude: geometry.coordinates[1] };
  }
  if (geometry.type === "LineString") {
    const point = geometry.coordinates[Math.floor(geometry.coordinates.length / 2)];
    return point ? { longitude: point[0], latitude: point[1] } : null;
  }
  const ring = geometry.coordinates[0];
  if (!ring || ring.length < 4) return null;
  const points = ring.slice(0, -1);
  return {
    longitude: points.reduce((sum, point) => sum + point[0], 0) / points.length,
    latitude: points.reduce((sum, point) => sum + point[1], 0) / points.length,
  };
}

function targetFromMetadata(
  metadata: WorldInteractionMetadata,
  position: GameCoordinate,
): InteractionTarget {
  return { metadata, position, enabled: true };
}

function mappedTargets(
  features: MapFeatureCollection,
  origin: GeographicCoordinate,
  knownNames: Set<string>,
): InteractionTarget[] {
  const seenNames = new Set(knownNames);
  const targets: InteractionTarget[] = [];
  for (const feature of features.features) {
    if (feature.properties.layer !== "landmarks") continue;
    const tags = feature.properties.tags;
    const presentation = landmarkPresentation(tags);
    if (!presentation && !tags.information && !tags.shop) continue;
    const name = tags.name?.trim() || (tags.information ? "Mapped information sign" : "");
    if (!name || seenNames.has(name)) continue;
    const geographicPosition = featureAnchor(feature);
    if (!geographicPosition) continue;
    seenNames.add(name);
    const metadata: WorldInteractionMetadata = {
      id: `osm-${feature.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`,
      worldId: defaultBilimoraMapConfig.worldId,
      kind: tags.information ? "read" : "inspect",
      displayName: name,
      prompt: tags.information ? "Read sign" : "Inspect landmark",
      category: presentation?.label ?? (tags.information ? "Information sign" : "Mapped feature"),
      description: tags.information
        ? "This map feature is tagged as an information sign. The sign text is not present in the current map data."
        : `OpenStreetMap maps this feature as ${presentation?.label ?? "a shop feature"}. Additional visitor information is not available in the current map data.`,
      source: "OpenStreetMap",
      range: 4,
      geographicPosition,
    };
    const worldPosition = latLonToWorld(geographicPosition, origin);
    targets.push(targetFromMetadata(metadata, { x: worldPosition.x, y: 1.2, z: worldPosition.z }));
  }
  return targets;
}

export function createInteractionTargets(
  features: MapFeatureCollection,
  origin: GeographicCoordinate,
  spawn: GameCoordinate,
  insideInterior: boolean,
  doorStates: Record<string, boolean>,
): InteractionTarget[] {
  if (insideInterior) {
    const doorOpen = doorStates["sample-room-exit"] ?? false;
    const door: WorldInteractionMetadata = {
      id: "sample-room-door",
      worldId: defaultBilimoraMapConfig.worldId,
      kind: doorOpen ? "close" : "open",
      displayName: "Sample room door",
      prompt: doorOpen ? "Close door" : "Open door",
      category: "Interior prototype",
      description: "A reusable demo door. Its collider rotates with the leaf.",
      source: "gameplay-demo",
      range: 3.5,
      doorId: "sample-room-exit",
    };
    const exit: WorldInteractionMetadata = {
      id: "sample-room-exit",
      worldId: defaultBilimoraMapConfig.worldId,
      kind: "exit",
      displayName: "Return to Bilimora",
      prompt: "Exit to Bilimora",
      category: "Interior prototype",
      description: "Return to the saved position outside the sample room.",
      source: "gameplay-demo",
      range: 3.5,
      doorId: "sample-room-exit",
      interiorId: "sample-room",
    };
    return [
      targetFromMetadata(door, { x: 0, y: 1.2, z: -4.6 }),
      targetFromMetadata(exit, { x: 0, y: 1.2, z: -5.5 }),
    ];
  }

  const demoTargets = defaultInteractionCatalog.flatMap((metadata) => {
    if (!metadata.placement) return [];
    const { x, z } = metadata.placement;
    const targetPosition = {
      x: spawn.x + x,
      y: metadata.kind === "sit" ? 0.8 : 1.2,
      z: spawn.z + z + (metadata.kind === "enter" ? 1.5 : 0),
    };
    return [targetFromMetadata(metadata, targetPosition)];
  });
  const knownNames = new Set(defaultInteractionCatalog.map(({ displayName }) => displayName));
  const mapTargets = mappedTargets(features, origin, knownNames);
  const allTargets = [...demoTargets, ...mapTargets];
  return allTargets.map((target) => {
    if (target.metadata.kind !== "enter" || !target.metadata.doorId) return target;
    if (!doorStates[target.metadata.doorId]) return target;
    return {
      ...target,
      metadata: { ...target.metadata, prompt: "Enter sample interior" },
    };
  });
}
