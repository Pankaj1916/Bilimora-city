import type { MissionDefinition } from "@virtual-bilimora/shared-types";
import { validateMissionDefinition } from "./MissionValidator";

export class MissionRegistry {
  private readonly definitions = new Map<string, MissionDefinition>();

  register(candidate: unknown): MissionDefinition {
    const definition = validateMissionDefinition(candidate);
    if (this.definitions.has(definition.id)) {
      throw new Error(`Mission "${definition.id}" is already registered.`);
    }
    this.definitions.set(definition.id, definition);
    return definition;
  }

  get(id: string): MissionDefinition | undefined {
    return this.definitions.get(id);
  }

  list(): MissionDefinition[] {
    return [...this.definitions.values()];
  }

  clear(): void {
    this.definitions.clear();
  }
}
