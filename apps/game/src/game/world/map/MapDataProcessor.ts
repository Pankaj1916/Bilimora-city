import type {
  GeographicBounds,
  MapFeature,
  MapFeatureCollection,
  MapFeatureLayer,
  MapPosition,
} from "@virtual-bilimora/shared-types";

export interface OsmNodeRecord {
  id: string;
  latitude: number;
  longitude: number;
  tags: Record<string, string>;
}

export interface OsmWayRecord {
  id: string;
  nodeIds: string[];
  tags: Record<string, string>;
}

const roadClasses = new Set([
  "motorway",
  "motorway_link",
  "trunk",
  "trunk_link",
  "primary",
  "primary_link",
  "secondary",
  "secondary_link",
  "tertiary",
  "tertiary_link",
  "residential",
  "service",
  "unclassified",
  "living_street",
  "cycleway",
  "bridleway",
  "corridor",
  "pedestrian",
  "footway",
  "path",
  "steps",
  "track",
]);

const railwayClasses = new Set([
  "rail",
  "narrow_gauge",
  "light_rail",
  "tram",
  "platform",
  "abandoned",
]);

const greenTags = {
  landuse: new Set([
    "grass",
    "meadow",
    "recreation_ground",
    "village_green",
    "forest",
    "farmland",
    "orchard",
    "vineyard",
    "plant_nursery",
    "allotments",
  ]),
  leisure: new Set(["park", "garden", "playground", "golf_course"]),
  natural: new Set(["grassland", "wood", "scrub"]),
};

const waterTags = {
  natural: new Set(["water", "wetland"]),
  landuse: new Set(["reservoir", "basin"]),
  waterway: new Set(["riverbank", "river", "stream", "canal", "drain", "ditch"]),
};

const landmarkTags = new Set([
  "amenity",
  "historic",
  "place",
  "public_transport",
  "railway",
  "shop",
  "office",
  "tourism",
]);

function isInside(position: MapPosition, bounds: GeographicBounds): boolean {
  return (
    position[0] >= bounds.west &&
    position[0] <= bounds.east &&
    position[1] >= bounds.south &&
    position[1] <= bounds.north
  );
}

function samePosition(left: MapPosition, right: MapPosition): boolean {
  return Math.abs(left[0] - right[0]) < 1e-10 && Math.abs(left[1] - right[1]) < 1e-10;
}

function clipSegment(
  start: MapPosition,
  end: MapPosition,
  bounds: GeographicBounds,
): [MapPosition, MapPosition] | null {
  const dx = end[0] - start[0];
  const dy = end[1] - start[1];
  const p = [-dx, dx, -dy, dy];
  const q = [
    start[0] - bounds.west,
    bounds.east - start[0],
    start[1] - bounds.south,
    bounds.north - start[1],
  ];
  let lower = 0;
  let upper = 1;

  for (let index = 0; index < p.length; index += 1) {
    const coefficient = p[index];
    const distance = q[index];
    if (coefficient === undefined || distance === undefined) continue;
    if (coefficient === 0) {
      if (distance < 0) return null;
      continue;
    }

    const ratio = distance / coefficient;
    if (coefficient < 0) lower = Math.max(lower, ratio);
    else upper = Math.min(upper, ratio);
    if (lower > upper) return null;
  }

  return [
    [start[0] + lower * dx, start[1] + lower * dy],
    [start[0] + upper * dx, start[1] + upper * dy],
  ];
}

export function clipLineToBounds(
  positions: MapPosition[],
  bounds: GeographicBounds,
): MapPosition[][] {
  const parts: MapPosition[][] = [];
  let current: MapPosition[] = [];
  const flush = () => {
    if (current.length >= 2) parts.push(current);
    current = [];
  };

  for (let index = 1; index < positions.length; index += 1) {
    const start = positions[index - 1];
    const end = positions[index];
    if (!start || !end) continue;
    const clipped = clipSegment(start, end, bounds);
    if (!clipped) {
      flush();
      continue;
    }

    const [clippedStart, clippedEnd] = clipped;
    if (samePosition(clippedStart, clippedEnd)) continue;
    if (current.length === 0) {
      current.push(clippedStart, clippedEnd);
    } else if (samePosition(current[current.length - 1]!, clippedStart)) {
      current.push(clippedEnd);
    } else {
      flush();
      current.push(clippedStart, clippedEnd);
    }
  }
  flush();

  return parts;
}

function clipRingToBounds(ring: MapPosition[], bounds: GeographicBounds): MapPosition[] {
  const openRing =
    ring.length > 1 && samePosition(ring[0]!, ring[ring.length - 1]!) ? ring.slice(0, -1) : ring;
  const edges: Array<{
    inside: (position: MapPosition) => boolean;
    intersection: (start: MapPosition, end: MapPosition) => MapPosition;
  }> = [
    {
      inside: ([longitude]) => longitude >= bounds.west,
      intersection: (start, end) => [
        bounds.west,
        start[1] + ((end[1] - start[1]) * (bounds.west - start[0])) / (end[0] - start[0]),
      ],
    },
    {
      inside: ([longitude]) => longitude <= bounds.east,
      intersection: (start, end) => [
        bounds.east,
        start[1] + ((end[1] - start[1]) * (bounds.east - start[0])) / (end[0] - start[0]),
      ],
    },
    {
      inside: ([, latitude]) => latitude >= bounds.south,
      intersection: (start, end) => [
        start[0] + ((end[0] - start[0]) * (bounds.south - start[1])) / (end[1] - start[1]),
        bounds.south,
      ],
    },
    {
      inside: ([, latitude]) => latitude <= bounds.north,
      intersection: (start, end) => [
        start[0] + ((end[0] - start[0]) * (bounds.north - start[1])) / (end[1] - start[1]),
        bounds.north,
      ],
    },
  ];
  let clipped = openRing;

  for (const edge of edges) {
    const source = clipped;
    clipped = [];
    if (source.length === 0) break;

    let previous = source[source.length - 1]!;
    for (const current of source) {
      const previousInside = edge.inside(previous);
      const currentInside = edge.inside(current);
      if (currentInside) {
        if (!previousInside) clipped.push(edge.intersection(previous, current));
        clipped.push(current);
      } else if (previousInside) {
        clipped.push(edge.intersection(previous, current));
      }
      previous = current;
    }
  }

  const distinct = clipped.filter(
    (position, index) => index === 0 || !samePosition(position, clipped[index - 1]!),
  );
  if (distinct.length < 3) return [];

  const closed = [...distinct, distinct[0]!];
  return closed;
}

export function clipPolygonToBounds(
  ring: MapPosition[],
  bounds: GeographicBounds,
): MapPosition[][] {
  const clipped = clipRingToBounds(ring, bounds);
  if (clipped.length < 4) return [];

  const area = clipped.reduce((sum, position, index) => {
    const next = clipped[index + 1];
    if (!next) return sum;
    return sum + position[0] * next[1] - next[0] * position[1];
  }, 0);
  return Math.abs(area) > 1e-10 ? [clipped] : [];
}

function isClosed(positions: MapPosition[]): boolean {
  return positions.length >= 4 && samePosition(positions[0]!, positions[positions.length - 1]!);
}

function hasTagValue(tags: Record<string, string>, group: Record<string, Set<string>>): boolean {
  return Object.entries(group).some(([key, values]) => {
    const value = tags[key];
    return value !== undefined && values.has(value);
  });
}

function wayLayer(tags: Record<string, string>, closed: boolean): MapFeatureLayer | null {
  if (tags.railway && railwayClasses.has(tags.railway)) return "railways";
  if (tags.highway && roadClasses.has(tags.highway)) return "roads";
  if (closed && tags.building && tags.building !== "no") return "buildings";
  if (closed && hasTagValue(tags, greenTags)) return "greenAreas";
  if (closed && hasTagValue(tags, waterTags)) return "waterBodies";
  if (tags.waterway && waterTags.waterway.has(tags.waterway)) return "waterBodies";
  if (tags.name && Object.keys(tags).some((key) => landmarkTags.has(key))) return "landmarks";
  return null;
}

export function convertOsmToMapFeatures(
  nodes: OsmNodeRecord[],
  ways: OsmWayRecord[],
  bounds: GeographicBounds,
): MapFeatureCollection {
  const nodeMap = new Map(nodes.map((node) => [node.id, node]));
  const features: MapFeature[] = [];

  for (const node of nodes) {
    const position: MapPosition = [node.longitude, node.latitude];
    if (!isInside(position, bounds)) continue;
    if (!Object.keys(node.tags).some((key) => landmarkTags.has(key))) continue;
    features.push({
      type: "Feature",
      id: `node/${node.id}`,
      osmType: "node",
      geometry: { type: "Point", coordinates: position },
      properties: { layer: "landmarks", tags: node.tags },
    });
  }

  for (const way of ways) {
    const sourcePositions = way.nodeIds.map((id) => nodeMap.get(id));
    if (sourcePositions.some((node) => node === undefined)) continue;
    const positions = sourcePositions.map(
      (node) => [node!.longitude, node!.latitude] as MapPosition,
    );
    const closed = isClosed(positions);
    const layer = wayLayer(way.tags, closed);
    if (!layer) continue;

    if (
      closed &&
      (layer === "buildings" ||
        layer === "greenAreas" ||
        layer === "waterBodies" ||
        (layer === "railways" && way.tags.railway === "platform"))
    ) {
      const rings = clipPolygonToBounds(positions, bounds);
      if (rings.length === 0) continue;
      features.push({
        type: "Feature",
        id: `way/${way.id}`,
        osmType: "way",
        geometry: { type: "Polygon", coordinates: rings },
        properties: { layer, tags: way.tags, nodeIds: way.nodeIds },
      });
      continue;
    }

    for (const [index, part] of clipLineToBounds(positions, bounds).entries()) {
      features.push({
        type: "Feature",
        id: `way/${way.id}${index === 0 ? "" : `/part/${index}`}`,
        osmType: "way",
        geometry: { type: "LineString", coordinates: part },
        properties: { layer, tags: way.tags, nodeIds: way.nodeIds },
      });
    }
  }

  return { type: "FeatureCollection", features };
}
