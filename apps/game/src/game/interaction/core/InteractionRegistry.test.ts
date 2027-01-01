import { describe, expect, it } from "vitest";
import type { InteractionTarget } from "./InteractionTypes";
import { InteractionRegistry } from "./InteractionRegistry";

function target(
  id: string,
  x: number,
  options: { range?: number } = {},
  enabled = true,
): InteractionTarget {
  return {
    position: { x, y: 0, z: 0 },
    enabled,
    metadata: {
      id,
      worldId: "bilimora",
      kind: "inspect" as const,
      displayName: id,
      prompt: "Inspect",
      category: "test",
      description: "",
      source: "gameplay-demo",
      range: options.range ?? 4,
    },
  };
}

describe("InteractionRegistry", () => {
  it("selects the nearest enabled target within its individual range", () => {
    const registry = new InteractionRegistry();
    registry.register(target("near", 2));
    registry.register(target("far", 3));
    registry.register(target("disabled", 0.5, {}, false));
    registry.register(target("out-of-range", 5));
    expect(registry.findNearest({ x: 0, y: 0, z: 0 })?.target.metadata.id).toBe("near");
  });

  it("cleans up unloaded targets and supports moved target positions", () => {
    const registry = new InteractionRegistry();
    const moving = target("moving", 1);
    const cleanup = registry.register(moving);
    registry.update({ ...moving, position: { x: 100, y: 0, z: 0 } });
    expect(registry.findNearest({ x: 0, y: 0, z: 0 })).toBeNull();
    expect(registry.findNearest({ x: 100, y: 0, z: 0 })?.target.position.x).toBe(100);
    cleanup();
    expect(registry.findNearest({ x: 100, y: 0, z: 0 })).toBeNull();
  });

  it("refreshes live positions before querying spatial buckets", () => {
    const registry = new InteractionRegistry();
    let position = { x: 1, y: 0, z: 0 };
    const moving = { ...target("moving", 1), getPosition: () => position };
    registry.register(moving);

    expect(registry.findNearest({ x: 1, y: 0, z: 0 })?.target.position.x).toBe(1);
    position = { x: 100, y: 0, z: 0 };
    expect(registry.findNearest({ x: 1, y: 0, z: 0 })).toBeNull();
    expect(registry.findNearest({ x: 100, y: 0, z: 0 })?.target.position.x).toBe(100);
  });

  it("does not let an old cleanup callback remove a replacement registration", () => {
    const registry = new InteractionRegistry();
    const cleanupOld = registry.register(target("same-id", 1));
    registry.register(target("same-id", 2));

    cleanupOld();

    expect(registry.findNearest({ x: 0, y: 0, z: 0 })?.target.position.x).toBe(2);
  });

  it("supports optional line-of-sight filtering and deterministic ties", () => {
    const registry = new InteractionRegistry();
    registry.register({ ...target("blocked", 2), requiresLineOfSight: true });
    registry.register(target("visible", -2));
    expect(
      registry.findNearest({ x: 0, y: 0, z: 0 }, (candidate) => candidate.metadata.id !== "blocked")
        ?.target.metadata.id,
    ).toBe("visible");
    registry.register(target("alpha", 1));
    registry.register(target("beta", -1));
    expect(registry.findNearest({ x: 0, y: 0, z: 0 })?.target.metadata.id).toBe("alpha");
  });

  it("does not select a target requiring line of sight without a visibility check", () => {
    const registry = new InteractionRegistry();
    registry.register({ ...target("requires-check", 1), requiresLineOfSight: true });
    expect(registry.findNearest({ x: 0, y: 0, z: 0 })).toBeNull();
  });

  it("rejects non-positive and unsupported interaction ranges", () => {
    const registry = new InteractionRegistry();
    expect(() => registry.register(target("zero", 0, { range: 0 }))).toThrow(RangeError);
    expect(() => registry.register(target("too-far", 0, { range: 11 }))).toThrow(RangeError);
  });
});
