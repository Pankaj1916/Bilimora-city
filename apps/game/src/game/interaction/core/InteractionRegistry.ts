import type { GameCoordinate } from "@virtual-bilimora/shared-types";
import type { InteractionTarget, NearbyInteraction } from "./InteractionTypes";

const CELL_SIZE = 16;
const MAX_INTERACTION_RANGE = 10;

function cellCoordinate(value: number): number {
  return Math.floor(value / CELL_SIZE);
}

function bucketKey(x: number, z: number): string {
  return `${x}:${z}`;
}

export class InteractionRegistry {
  private readonly targets = new Map<string, InteractionTarget>();
  private readonly buckets = new Map<string, Set<string>>();
  private readonly registrations = new Map<string, symbol>();
  private readonly dynamicTargets = new Set<string>();

  register(target: InteractionTarget): () => void {
    if (target.metadata.range <= 0 || target.metadata.range > MAX_INTERACTION_RANGE) {
      throw new RangeError(
        `Interaction range must be greater than 0 and at most ${MAX_INTERACTION_RANGE}`,
      );
    }
    this.remove(target.metadata.id);
    const registration = Symbol(target.metadata.id);
    this.registrations.set(target.metadata.id, registration);
    this.targets.set(target.metadata.id, target);
    if (target.getPosition) this.dynamicTargets.add(target.metadata.id);
    this.addToBucket(target);
    return () => {
      if (this.registrations.get(target.metadata.id) === registration) {
        this.remove(target.metadata.id);
      }
    };
  }

  update(target: InteractionTarget): void {
    if (!this.targets.has(target.metadata.id)) return;
    this.removeFromBucket(target.metadata.id);
    this.targets.set(target.metadata.id, target);
    if (target.getPosition) this.dynamicTargets.add(target.metadata.id);
    else this.dynamicTargets.delete(target.metadata.id);
    this.addToBucket(target);
  }

  remove(id: string): void {
    this.removeFromBucket(id);
    this.targets.delete(id);
    this.registrations.delete(id);
    this.dynamicTargets.delete(id);
  }

  clear(): void {
    this.targets.clear();
    this.buckets.clear();
    this.registrations.clear();
    this.dynamicTargets.clear();
  }

  findNearest(
    position: GameCoordinate,
    lineOfSight?: (target: InteractionTarget) => boolean,
  ): NearbyInteraction | null {
    this.refreshDynamicTargets();
    const centerX = cellCoordinate(position.x);
    const centerZ = cellCoordinate(position.z);
    const cellRadius = Math.ceil(MAX_INTERACTION_RANGE / CELL_SIZE);
    let nearest: NearbyInteraction | null = null;

    for (let x = centerX - cellRadius; x <= centerX + cellRadius; x += 1) {
      for (let z = centerZ - cellRadius; z <= centerZ + cellRadius; z += 1) {
        const ids = this.buckets.get(bucketKey(x, z));
        if (!ids) continue;
        for (const id of ids) {
          const target = this.targets.get(id);
          if (!target || !target.enabled) continue;
          const distance = Math.hypot(
            target.position.x - position.x,
            target.position.y - position.y,
            target.position.z - position.z,
          );
          if (distance > target.metadata.range) continue;
          if (target.requiresLineOfSight && (!lineOfSight || !lineOfSight(target))) continue;
          if (
            !nearest ||
            distance < nearest.distance ||
            (distance === nearest.distance && id.localeCompare(nearest.target.metadata.id) < 0)
          ) {
            nearest = { target, distance };
          }
        }
      }
    }
    return nearest;
  }

  private refreshDynamicTargets(): void {
    for (const id of this.dynamicTargets) {
      const target = this.targets.get(id);
      if (!target?.getPosition) continue;
      const position = target.getPosition();
      if (
        target.position.x === position.x &&
        target.position.y === position.y &&
        target.position.z === position.z
      ) {
        continue;
      }
      this.update({ ...target, position });
    }
  }

  private addToBucket(target: InteractionTarget): void {
    const key = bucketKey(cellCoordinate(target.position.x), cellCoordinate(target.position.z));
    let ids = this.buckets.get(key);
    if (!ids) {
      ids = new Set();
      this.buckets.set(key, ids);
    }
    ids.add(target.metadata.id);
  }

  private removeFromBucket(id: string): void {
    const previous = this.targets.get(id);
    if (!previous) return;
    const key = bucketKey(cellCoordinate(previous.position.x), cellCoordinate(previous.position.z));
    const ids = this.buckets.get(key);
    ids?.delete(id);
    if (ids?.size === 0) this.buckets.delete(key);
  }
}
