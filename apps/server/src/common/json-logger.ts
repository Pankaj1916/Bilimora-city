import { ConsoleLogger, Injectable } from "@nestjs/common";

@Injectable()
export class JsonLogger extends ConsoleLogger {
  override log(message: unknown, context?: string) {
    process.stdout.write(
      `${JSON.stringify({ level: "info", message, context, timestamp: new Date().toISOString() })}\n`,
    );
  }

  override error(message: unknown, stack?: string, context?: string) {
    process.stderr.write(
      `${JSON.stringify({
        level: "error",
        message,
        context,
        ...(process.env.NODE_ENV !== "production" && stack ? { stack } : {}),
        timestamp: new Date().toISOString(),
      })}\n`,
    );
  }

  override warn(message: unknown, context?: string) {
    process.stderr.write(
      `${JSON.stringify({ level: "warn", message, context, timestamp: new Date().toISOString() })}\n`,
    );
  }
}
