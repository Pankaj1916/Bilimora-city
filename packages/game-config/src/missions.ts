import type {
  GameCoordinate,
  MissionDefinition,
  WorldMapConfig,
} from "@virtual-bilimora/shared-types";
import { latLonToWorld } from "@virtual-bilimora/shared-types";

function worldPoint(
  map: WorldMapConfig,
  coordinate: { latitude: number; longitude: number },
  offsetX = 0,
  offsetZ = 0,
): GameCoordinate {
  const point = latLonToWorld(coordinate, map.origin);
  return { x: point.x + offsetX, y: 1.2, z: point.z + offsetZ };
}

const objective = (id: string, description: string, requiredProgress = 1) => ({
  id,
  description,
  requiredProgress,
});

export const experiencePerLevel = 100;

export function levelForExperience(experience: number): number {
  let level = 1;
  let remaining = Math.max(0, Math.floor(experience));
  while (remaining >= level * experiencePerLevel && level < 1000) {
    remaining -= level * experiencePerLevel;
    level += 1;
  }
  return level;
}

export function experienceToNextLevel(experience: number): number {
  const level = levelForExperience(experience);
  let consumed = 0;
  for (let current = 1; current < level; current += 1) {
    consumed += current * experiencePerLevel;
  }
  return Math.max(0, level * experiencePerLevel - (experience - consumed));
}

export function createDefaultMissionCatalog(map: WorldMapConfig): MissionDefinition[] {
  const station = worldPoint(map, { latitude: 20.7666352, longitude: 72.9700083 });
  const busDepot = worldPoint(map, { latitude: 20.76873166, longitude: 72.97057468 });
  const school = worldPoint(map, { latitude: 20.7707846, longitude: 72.96957284 });
  const demoGuide = worldPoint(map, map.spawnAnchor, 4.5, -2);
  return [
    {
      id: "explore-neighborhood",
      slug: "explore-neighborhood",
      title: "Explore the Neighborhood",
      description: "Find your bearings at Bilimora Junction, a mapped railway station.",
      category: "exploration",
      difficulty: "easy",
      estimatedMinutes: 5,
      startLocation: { x: 0, y: 1, z: 0 },
      objectives: [
        {
          ...objective("visit-junction", "Visit Bilimora Junction"),
          type: "reach-location",
          targetId: "bilimora-junction",
          location: station,
          radius: 12,
        },
      ],
      rewards: { experience: 50, unlockMissionIds: ["inspect-station"], achievementFlags: [] },
      prerequisites: [],
      minimumPlayerLevel: 1,
      repeatable: false,
      abandonable: true,
    },
    {
      id: "inspect-station",
      slug: "inspect-station",
      title: "A Closer Look",
      description: "Inspect the mapped station after finding your way to the junction.",
      category: "interaction",
      difficulty: "easy",
      estimatedMinutes: 4,
      startLocation: station,
      objectives: [
        {
          ...objective("inspect-junction", "Inspect Bilimora Junction"),
          type: "inspect-landmark",
          targetId: "bilimora-junction",
          location: station,
          radius: 12,
        },
      ],
      rewards: { experience: 50, unlockMissionIds: ["city-explorer"], achievementFlags: [] },
      prerequisites: ["explore-neighborhood"],
      minimumPlayerLevel: 1,
      repeatable: false,
      abandonable: true,
    },
    {
      id: "first-drive",
      slug: "first-drive",
      title: "First Drive",
      description: "Take a configured car for a drive to the mapped GSRTC bus depot.",
      category: "driving",
      difficulty: "easy",
      estimatedMinutes: 8,
      startLocation: station,
      objectives: [
        {
          ...objective("enter-car", "Enter a car"),
          type: "enter-vehicle",
          requiredVehicleCategory: "car",
        },
        {
          ...objective("reach-depot", "Drive to the GSRTC bus depot"),
          type: "reach-vehicle-checkpoint",
          targetId: "osm-way-508012278",
          location: busDepot,
          radius: 18,
        },
      ],
      rewards: { experience: 100, unlockMissionIds: ["city-explorer"], achievementFlags: [] },
      prerequisites: ["explore-neighborhood"],
      minimumPlayerLevel: 1,
      repeatable: false,
      abandonable: true,
    },
    {
      id: "local-delivery",
      slug: "local-delivery",
      title: "Local Delivery",
      description:
        "Pick up a fictional field-guide parcel from the gameplay demo guide and deliver it to the mapped junction.",
      category: "delivery",
      difficulty: "medium",
      estimatedMinutes: 10,
      startLocation: demoGuide,
      objectives: [
        {
          ...objective("collect-parcel", "Collect the demo parcel from the field guide"),
          type: "collect-item",
          targetId: "world-guide",
          itemId: "demo-field-guide-parcel",
          location: demoGuide,
          radius: 20,
        },
        {
          ...objective("deliver-parcel", "Deliver the parcel at Bilimora Junction"),
          type: "deliver-item",
          targetId: "bilimora-junction",
          itemId: "demo-field-guide-parcel",
          location: station,
          radius: 12,
        },
      ],
      rewards: { experience: 125, unlockMissionIds: ["city-explorer"], achievementFlags: [] },
      prerequisites: ["explore-neighborhood"],
      minimumPlayerLevel: 1,
      repeatable: false,
      abandonable: true,
    },
    {
      id: "city-explorer",
      slug: "city-explorer",
      title: "City Explorer",
      description: "Visit the junction, then continue to the mapped JJ Maheta High School.",
      category: "multi-step",
      difficulty: "medium",
      estimatedMinutes: 12,
      startLocation: station,
      objectives: [
        {
          ...objective("visit-station-again", "Visit Bilimora Junction"),
          type: "reach-location",
          targetId: "bilimora-junction",
          location: station,
          radius: 12,
        },
        {
          ...objective("visit-school", "Reach JJ Maheta High School"),
          type: "reach-location",
          targetId: "osm-way-582160303",
          location: school,
          radius: 18,
        },
      ],
      rewards: { experience: 200, unlockMissionIds: ["city-steward"], achievementFlags: [] },
      prerequisites: ["inspect-station", "first-drive"],
      minimumPlayerLevel: 1,
      repeatable: false,
      abandonable: true,
    },
    {
      id: "city-steward",
      slug: "city-steward",
      title: "A Familiar Route",
      description: "Return to the mapped GSRTC bus depot and retrace the city's transit route.",
      category: "exploration",
      difficulty: "medium",
      estimatedMinutes: 8,
      startLocation: busDepot,
      objectives: [
        {
          ...objective("revisit-depot", "Visit the GSRTC bus depot"),
          type: "reach-location",
          targetId: "osm-way-508012278",
          location: busDepot,
          radius: 18,
        },
      ],
      rewards: { experience: 100, unlockMissionIds: [], achievementFlags: [] },
      prerequisites: ["city-explorer"],
      minimumPlayerLevel: 1,
      repeatable: false,
      abandonable: true,
    },
  ];
}
