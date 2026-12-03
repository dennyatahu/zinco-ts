import pino from "pino";
import pretty from "pino-pretty";
import { createNoopLogger, type Logger, type LogLevel } from "zapo-js";

import { config } from "@config";
import { adaptPino } from "@/infra/logger/pino-adapter";

const createLogger = (level: LogLevel): Logger =>
  adaptPino(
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
