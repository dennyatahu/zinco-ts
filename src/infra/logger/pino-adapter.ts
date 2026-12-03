import type pino from "pino";
import type { Logger, LogLevel } from "zapo-js";

type LogContext = Readonly<Record<string, unknown>>;

export const adaptPino = (instance: pino.Logger): Logger => {
  const write = (level: LogLevel, message: string, context?: LogContext): void => {
    if (context) instance[level](context, message);
    else instance[level](message);
  };

  return {
    get level() {
      return instance.level as LogLevel;
    },
    trace: (message, context) => write("trace", message, context),
    debug: (message, context) => write("debug", message, context),
    info: (message, context) => write("info", message, context),
    warn: (message, context) => write("warn", message, context),
    error: (message, context) => write("error", message, context),
    child: (bindings, options) =>
      adaptPino(instance.child(bindings, options?.level ? { level: options.level } : {})),
  };
};
