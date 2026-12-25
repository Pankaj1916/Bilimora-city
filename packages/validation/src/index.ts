import { z } from "zod";

export const vector3Schema = z
  .object({
    x: z.number().finite(),
    y: z.number().finite(),
    z: z.number().finite(),
  })
  .strict();

export const environmentConfigurationSchema = z
  .object({
    timeOfDay: z.string().min(1),
    ambientLightIntensity: z.number().nonnegative(),
    sunlightIntensity: z.number().nonnegative(),
    fogNear: z.number().nonnegative(),
    fogFar: z.number().positive(),
    groundColor: z.string().regex(/^#[\da-f]{6}$/i),
    skyColor: z.string().regex(/^#[\da-f]{6}$/i),
  })
  .refine((environment) => environment.fogFar > environment.fogNear, {
    message: "fogFar must be greater than fogNear",
    path: ["fogFar"],
  });

export const worldConfigSchema = z
  .object({
    worldId: z.string().min(1),
    worldName: z.string().min(1),
    version: z.string().min(1),
    coordinateSystem: z.literal("right-handed-y-up"),
    initialSpawnPosition: vector3Schema,
    environmentConfiguration: environmentConfigurationSchema,
  })
  .strict();

export const worldSpawnPointSchema = z
  .object({
    id: z.string().min(1),
    worldId: z.string().min(1),
    name: z.string().min(1),
    position: vector3Schema,
    createdAt: z.string().datetime().optional(),
    updatedAt: z.string().datetime().optional(),
  })
  .strict();

export const apiResponseSchema = <T extends z.ZodTypeAny>(dataSchema: T) =>
  z
    .object({
      success: z.boolean(),
      data: dataSchema.optional(),
      error: z
        .object({
          code: z.string(),
          message: z.string(),
          details: z.unknown().optional(),
        })
        .optional(),
      timestamp: z.string().datetime(),
    })
    .strict();
