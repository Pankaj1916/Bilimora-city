import type { WorldInteractionMetadata } from "@virtual-bilimora/shared-types";

const worldId = "bilimora";

export const defaultInteractionCatalog: WorldInteractionMetadata[] = [
  {
    id: "world-guide",
    worldId,
    kind: "read",
    displayName: "Virtual Bilimora field guide",
    prompt: "Read field guide",
    category: "Game guide",
    description:
      "This guide is a gameplay demo prop placed to introduce interactions. It is not a mapped city installation.",
    source: "gameplay-demo",
    range: 3.4,
    placement: { x: 4.5, z: -2 },
  },
  {
    id: "sample-guide",
    worldId,
    kind: "talk",
    displayName: "Bilimora guide (demo)",
    prompt: "Talk",
    category: "Dialogue demo",
    description: "A sample dialogue target for the interaction framework.",
    source: "gameplay-demo",
    range: 3.4,
    placement: { x: 7.5, z: -2 },
    dialogue: [
      { speaker: "Guide", text: "Welcome to this small interaction-system demo." },
      {
        speaker: "Guide",
        text: "Names and categories on mapped landmarks come from OpenStreetMap.",
        choices: [
          {
            label: "What can I interact with?",
            response: "Walk near a target and press E. Escape closes this conversation.",
          },
          {
            label: "Is this character part of the real city?",
            response: "No. This guide is a clearly labeled gameplay demo character.",
          },
        ],
      },
    ],
  },
  {
    id: "sample-bench",
    worldId,
    kind: "sit",
    displayName: "Demo bench",
    prompt: "Sit",
    category: "Rest spot",
    description:
      "This is a sample bench interaction. A seated animation is not available yet, so no sitting animation is played.",
    source: "gameplay-demo",
    range: 3.2,
    placement: { x: 10.5, z: -2 },
  },
  {
    id: "sample-building-entry",
    worldId,
    kind: "enter",
    displayName: "Prototype interior entrance",
    prompt: "Open demo door",
    category: "Interior prototype",
    description:
      "This standalone entry and its sample room demonstrate door and interior transitions. It is not a real mapped Bilimora building.",
    source: "gameplay-demo",
    range: 3.5,
    placement: { x: 14, z: -2 },
    doorId: "sample-entry-door",
    enterable: true,
    interiorId: "sample-room",
  },
  {
    id: "sample-locked-door",
    worldId,
    kind: "open",
    displayName: "Locked demo door",
    prompt: "Try locked door",
    category: "Door demo",
    description: "A locked sample door demonstrates clear feedback for unavailable access.",
    source: "gameplay-demo",
    range: 3.5,
    placement: { x: 17.5, z: -2 },
    doorId: "sample-locked-door",
    locked: true,
  },
  {
    id: "bilimora-junction",
    worldId,
    kind: "inspect",
    displayName: "Bilimora Junction",
    prompt: "Inspect landmark",
    category: "Railway station",
    description:
      "OpenStreetMap identifies this feature as a public transport station and railway station. Additional visitor or historical information is not available in the current map data.",
    source: "OpenStreetMap",
    range: 5,
    geographicPosition: { latitude: 20.7666352, longitude: 72.9700083 },
  },
];
