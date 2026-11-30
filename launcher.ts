import { resolve } from "node:path";

const entry = resolve(import.meta.dir, "src", "main.ts");
const execArgv = process.execArgv.filter((arg) => !arg.startsWith("--watch"));
const scriptArgs = process.argv.slice(2);
const FORCE_KILL_MS = 8_000;

let child: Bun.Subprocess | null = null;
let stopping = false;

const start = (): void => {
  try {
    child = Bun.spawn([process.execPath, ...execArgv, entry, ...scriptArgs], {
      stdin: "inherit",
      stdout: "inherit",
      stderr: "inherit",
      onExit: (proc, code, _, error) => {
        if (child !== proc) return;

        child = null;

        if (error) {
          console.error(`[launcher] failed: ${error.message}`);
          process.exitCode = 1;
          return;
        }

        if (!stopping && code === 75) {
          start();
          return;
        }

        process.exitCode = code ?? (stopping ? 0 : 1);
      },
    });
  } catch (error) {
    console.error(`[launcher] failed to start: ${error instanceof Error ? error.message : error}`);
    process.exitCode = 1;
  }
};

const stop = async (signal: NodeJS.Signals): Promise<void> => {
  if (stopping) return;

  stopping = true;

  if (!child) {
    process.exitCode = 0;
    return;
  }

  const proc = child;
  const keepAlive = setInterval(() => undefined, 1_000);
  const forceKill = setTimeout(() => proc.kill("SIGKILL"), FORCE_KILL_MS);

  try {
    proc.kill(signal);
    await proc.exited;
  } catch {
  } finally {
    clearInterval(keepAlive);
    clearTimeout(forceKill);
    process.exitCode = 0;
  }
};

process.on("SIGINT", () => void stop("SIGINT"));
process.on("SIGTERM", () => void stop("SIGTERM"));

start();
