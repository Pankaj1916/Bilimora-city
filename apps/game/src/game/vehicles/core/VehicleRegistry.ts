import type { VehicleConfig } from "@virtual-bilimora/shared-types";

export class VehicleRegistry {
  private readonly vehicles = new Map<string, VehicleConfig>();

  constructor(configurations: VehicleConfig[] = []) {
    for (const vehicle of configurations) this.register(vehicle);
  }

  register(vehicle: VehicleConfig): void {
    if (this.vehicles.has(vehicle.id)) {
      throw new Error(`Vehicle "${vehicle.id}" is already registered`);
    }
    this.vehicles.set(vehicle.id, vehicle);
  }

  get(id: string): VehicleConfig | undefined {
    return this.vehicles.get(id);
  }

  list(): VehicleConfig[] {
    return [...this.vehicles.values()];
  }
}
