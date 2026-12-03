import { Database } from "bun:sqlite";

import { config } from "@config";
import { pragmas, schema } from "@/infra/database/schema";

export const database = new Database(config.paths.appDb);

database.run(pragmas);
database.run(schema);

export const withTransaction = <T>(task: () => T): T => database.transaction(task)();
