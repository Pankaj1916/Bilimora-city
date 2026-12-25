import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import type { Request, Response } from "express";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const request = context.getRequest<Request>();
    const response = context.getResponse<Response>();
    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const payload = exception instanceof HttpException ? exception.getResponse() : undefined;
    const message =
      status >= 500
        ? "An unexpected error occurred"
        : typeof payload === "string"
          ? payload
          : typeof payload === "object" && payload !== null && "message" in payload
            ? (payload.message as string | string[])
            : "Request failed";
    const code =
      status >= 500
        ? "INTERNAL_SERVER_ERROR"
        : typeof payload === "object" && payload !== null && "error" in payload
          ? String(payload.error).toUpperCase().replaceAll(" ", "_")
          : "HTTP_ERROR";

    if (status >= 500)
      this.logger.error(
        `${request.method} ${request.url} returned ${status}`,
        exception instanceof Error ? exception.stack : undefined,
      );
    response.status(status).json({
      success: false,
      error: { code, message },
      timestamp: new Date().toISOString(),
    });
  }
}
