import { Injectable } from "@nestjs/common";
import {
  defaultBilimoraMapConfig,
  defaultBilimoraMapMetadata,
} from "@virtual-bilimora/game-config";
import {
  worldMapBoundsSchema,
  worldMapConfigSchema,
  worldMapMetadataSchema,
} from "@virtual-bilimora/validation";

@Injectable()
export class MapService {
  getConfig() {
    return worldMapConfigSchema.parse(defaultBilimoraMapConfig);
  }

  getMetadata() {
    return worldMapMetadataSchema.parse(defaultBilimoraMapMetadata);
  }

  getBounds() {
    return worldMapBoundsSchema.parse({
      worldId: defaultBilimoraMapConfig.worldId,
      datasetVersion: defaultBilimoraMapConfig.datasetVersion,
      geographicBounds: defaultBilimoraMapConfig.geographicBounds,
      worldBounds: defaultBilimoraMapConfig.worldBounds,
    });
  }
}
