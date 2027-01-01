import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { XMLBuilder, XMLParser } from "fast-xml-parser";
import { defaultBilimoraMapConfig } from "@virtual-bilimora/game-config";
import type {
  GeographicBounds,
  WorldMapBuildingAttributeCounts,
  WorldMapFeatureCounts,
  WorldMapMetadata,
} from "@virtual-bilimora/shared-types";
import { mapFeatureCollectionSchema } from "@virtual-bilimora/validation";
import { convertOsmToMapFeatures } from "../src/game/world/map/MapDataProcessor.js";
import { generateBuildingVolumes } from "../src/game/world/buildings/BuildingGenerator.js";

interface OSMTag {
  k: string;
  v: string;
}

interface OSMNode {
  id: string;
  lat: string;
  lon: string;
  tag?: OSMTag[];
}

interface OSMNodeReference {
  ref: string;
}

interface OSMWay {
  id: string;
  nd?: OSMNodeReference[];
  tag?: OSMTag[];
}

interface OSMDocument {
  osm?: {
    version?: string;
    generator?: string;
    copyright?: string;
    attribution?: string;
    license?: string;
    node?: OSMNode[];
    way?: OSMWay[];
  };
}

interface SourceManifest {
  sourceUrl: string;
  retrievedAt: string;
  datasetVersion: string;
  geographicBounds: GeographicBounds;
  license: "ODbL-1.0";
}

const { west, south, east, north } = defaultBilimoraMapConfig.geographicBounds;
const sourceUrl = `https://api.openstreetmap.org/api/0.6/map?bbox=${west},${south},${east},${north}`;
const repositoryRoot = resolve(fileURLToPath(new URL("../../../", import.meta.url)));
const rawDirectory = resolve(repositoryRoot, "apps/game/data/osm/raw");
const rawFile = resolve(rawDirectory, "bilimora-central.osm");
const sourceManifestFile = resolve(rawDirectory, "source-manifest.json");
const publicDirectory = resolve(repositoryRoot, "apps/game/public/maps");
const assetFile = resolve(publicDirectory, "bilimora-central.geojson");
const assetManifestFile = resolve(publicDirectory, "bilimora-central.metadata.json");
const generatedMetadataFile = resolve(
  repositoryRoot,
  "packages/game-config/src/bilimora-map-generated.ts",
);

const allowedTagKeys = new Set([
  "amenity",
  "area",
  "building",
  "building:levels",
  "building:colour",
  "building:material",
  "bridge",
  "highway",
  "historic",
  "landuse",
  "leisure",
  "man_made",
  "natural",
  "name",
  "name:gu",
  "name:hi",
  "name:en",
  "name:ur",
  "name:zh",
  "place",
  "public_transport",
  "railway",
  "roof:colour",
  "roof:shape",
  "sidewalk",
  "shop",
  "surface",
  "tourism",
  "tunnel",
  "water",
  "waterway",
  "height",
  "cuisine",
  "layer",
  "office",
  "gauge",
]);

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  isArray: (name) => ["node", "way", "tag", "nd"].includes(name),
  parseTagValue: false,
  trimValues: true,
});

const builder = new XMLBuilder({
  ignoreAttributes: false,
  attributeNamePrefix: "",
  format: true,
  suppressEmptyNode: true,
});

function toArray<T>(value: T[] | T | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function tagsToObject(tags: OSMTag[] | undefined): Record<string, string> {
  return Object.fromEntries(
    toArray(tags)
      .filter(({ k, v }) => allowedTagKeys.has(k) && typeof v === "string")
      .map(({ k, v }) => [k, v]),
  );
}

function sanitizeSource(
  document: OSMDocument,
  manifest: SourceManifest,
): { xml: string; nodes: OSMNode[]; ways: OSMWay[] } {
  const osm = document.osm;
  if (!osm) throw new Error("The downloaded source is not an OSM XML document.");

  const nodes = toArray(osm.node)
    .filter((node) => Number.isFinite(Number(node.lat)) && Number.isFinite(Number(node.lon)))
    .map((node) => ({ ...node, tag: toArray(node.tag).filter(({ k }) => allowedTagKeys.has(k)) }));
  const ways = toArray(osm.way)
    .map((way) => ({
      ...way,
      nd: toArray(way.nd),
      tag: toArray(way.tag).filter(({ k }) => allowedTagKeys.has(k)),
    }))
    .filter((way) => way.nd.length > 1);
  const nodeIds = new Set(nodes.map((node) => node.id));
  const waysWithMissingNodes = ways.filter((way) => way.nd.some(({ ref }) => !nodeIds.has(ref)));
  if (waysWithMissingNodes.length > 0) {
    throw new Error(
      `The OSM extract contains ${waysWithMissingNodes.length} ways with missing node geometry.`,
    );
  }

  const xml = builder.build({
    osm: {
      version: osm.version ?? "0.6",
      generator: "Virtual Bilimora OSM extraction (geographic tags only)",
      copyright: "OpenStreetMap and contributors",
      attribution: "https://www.openstreetmap.org/copyright",
      license: "https://opendatacommons.org/licenses/odbl/1-0/",
      bounds: {
        minlat: manifest.geographicBounds.south,
        minlon: manifest.geographicBounds.west,
        maxlat: manifest.geographicBounds.north,
        maxlon: manifest.geographicBounds.east,
      },
      node: nodes,
      way: ways,
    },
  });

  return { xml, nodes, ways };
}

function countFeatures(
  features: ReturnType<typeof mapFeatureCollectionSchema.parse>["features"],
): WorldMapFeatureCounts {
  const counts: WorldMapFeatureCounts = {
    roads: 0,
    railways: 0,
    buildings: 0,
    greenAreas: 0,
    waterBodies: 0,
    landmarks: 0,
  };
  for (const feature of features) counts[feature.properties.layer] += 1;
  return counts;
}

function countBuildingAttributes(
  collection: ReturnType<typeof mapFeatureCollectionSchema.parse>,
): WorldMapBuildingAttributeCounts {
  const volumes = generateBuildingVolumes(collection);
  const footprintCount = collection.features.filter(
    (feature) => feature.properties.layer === "buildings",
  ).length;
  if (volumes.length !== footprintCount) {
    throw new Error(
      `Only ${volumes.length} of ${footprintCount} mapped building footprints are valid for generation.`,
    );
  }

  const osmHeights = volumes.filter((volume) => volume.heightSource === "osm").length;
  const osmFloorCounts = volumes.filter((volume) => volume.floorSource === "osm").length;
  return {
    footprints: volumes.length,
    osmHeights,
    estimatedHeights: volumes.length - osmHeights,
    osmFloorCounts,
    estimatedFloorCounts: volumes.length - osmFloorCounts,
  };
}

async function loadSource(): Promise<{ xml: string; manifest: SourceManifest }> {
  const offline = process.argv.includes("--offline");
  if (offline) {
    const [xml, manifestJson] = await Promise.all([
      readFile(rawFile, "utf8"),
      readFile(sourceManifestFile, "utf8"),
    ]);
    return { xml, manifest: JSON.parse(manifestJson) as SourceManifest };
  }

  const response = await fetch(sourceUrl, {
    headers: {
      Accept: "application/xml",
      "User-Agent": "VirtualBilimoraMapGenerator/1.0 (OpenStreetMap ODbL map integration)",
    },
  });
  if (!response.ok) {
    throw new Error(`OpenStreetMap returned ${response.status} ${response.statusText}.`);
  }

  const retrievedAt = new Date().toISOString().slice(0, 10);
  return {
    xml: await response.text(),
    manifest: {
      sourceUrl,
      retrievedAt,
      datasetVersion: retrievedAt,
      geographicBounds: defaultBilimoraMapConfig.geographicBounds,
      license: "ODbL-1.0",
    },
  };
}

async function main(): Promise<void> {
  const { xml: sourceXml, manifest } = await loadSource();
  if (
    JSON.stringify(manifest.geographicBounds) !==
    JSON.stringify(defaultBilimoraMapConfig.geographicBounds)
  ) {
    throw new Error("The saved OSM extract bounds do not match the configured playable region.");
  }

  const parsed = parser.parse(sourceXml) as OSMDocument;
  const source = sanitizeSource(parsed, manifest);
  const nodeRecords = source.nodes.map((node) => ({
    id: node.id,
    latitude: Number(node.lat),
    longitude: Number(node.lon),
    tags: tagsToObject(node.tag),
  }));
  const wayRecords = source.ways.map((way) => ({
    id: way.id,
    nodeIds: toArray(way.nd).map(({ ref }) => ref),
    tags: tagsToObject(way.tag),
  }));
  const collection = mapFeatureCollectionSchema.parse(
    convertOsmToMapFeatures(nodeRecords, wayRecords, manifest.geographicBounds),
  );
  if (collection.features.length === 0) {
    throw new Error("The configured OSM extract did not produce any in-bounds map features.");
  }

  const featureCounts = countFeatures(collection.features);
  const buildingAttributes = countBuildingAttributes(collection);
  const metadata: WorldMapMetadata = {
    worldId: defaultBilimoraMapConfig.worldId,
    datasetVersion: manifest.datasetVersion,
    source: "OpenStreetMap",
    sourceUrl: manifest.sourceUrl,
    attribution: "© OpenStreetMap contributors",
    license: "ODbL-1.0",
    retrievedAt: manifest.retrievedAt,
    featureCounts,
    buildingAttributes,
  };

  await Promise.all([
    mkdir(rawDirectory, { recursive: true }),
    mkdir(publicDirectory, { recursive: true }),
  ]);
  const manifestJson = `${JSON.stringify(manifest, null, 2)}\n`;
  const metadataJson = `${JSON.stringify(metadata, null, 2)}\n`;
  const generatedModule = `// prettier-ignore
export const generatedBilimoraMapData = ${JSON.stringify(
    {
      datasetVersion: metadata.datasetVersion,
      retrievedAt: metadata.retrievedAt,
      featureCounts: metadata.featureCounts,
      buildingAttributes: metadata.buildingAttributes,
    },
    null,
    2,
  )} as const;\n`;
  await Promise.all([
    writeFile(rawFile, source.xml, "utf8"),
    writeFile(sourceManifestFile, manifestJson, "utf8"),
    writeFile(assetFile, `${JSON.stringify(collection, null, 2)}\n`, "utf8"),
    writeFile(assetManifestFile, metadataJson, "utf8"),
    writeFile(generatedMetadataFile, generatedModule, "utf8"),
  ]);

  console.log(
    `Generated ${collection.features.length} OSM features (${JSON.stringify(featureCounts)}) for ${metadata.datasetVersion}.`,
  );
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
