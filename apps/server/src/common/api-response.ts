import type { ApiResponse } from "@virtual-bilimora/shared-types";

export function apiSuccess<T>(data: T): ApiResponse<T> {
  return { success: true, data, timestamp: new Date().toISOString() };
}
