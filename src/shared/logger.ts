import pino from "pino";
import pretty from "pino-pretty";
import { createNoopLogger, type Logger, type LogLevel } from "zapo-js";

import { config } from "@/core/config";

const wrap = (instance: pino.Logger): Logger => {
  const emit = (
    level: LogLevel,
    message: string,
    context?: Readonly<Record<string, unknown>>,
  ): void => {
    if (context) {
      instance[level](context, message);
      return;
    }
    instance[level](message);
  };

  return {
    get level() {
      return instance.level as LogLevel;
    },
    trace: (message, context) => emit("trace", message, context),
    debug: (message, context) => emit("debug", message, context),
    info: (message, context) => emit("info", message, context),
    warn: (message, context) => emit("warn", message, context),
    error: (message, context) => emit("error", message, context),
    child: (bindings, options) =>
      wrap(instance.child(bindings, options?.level ? { level: options.level } : {})),
  };
};

const createLogger = (level: LogLevel): Logger =>
  wrap(
    pino(
      { name: "zinco", level },
      pretty({
        colorize: true,
        translateTime: "SYS:HH:MM:ss",
        ignore: "pid,hostname",
        customColors: "trace:gray,debug:blue,info:green,warn:yellow,error:red",
      }),
    ),
  );

export const logger: Logger =
  config.logLevel === "silent" ? createNoopLogger() : createLogger(config.logLevel);
