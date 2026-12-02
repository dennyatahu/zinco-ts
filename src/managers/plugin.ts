import { config } from "@config";
import { logger } from "@/logger";
import type { PluginInstance } from "@/plugin";

export interface LoadedPlugin extends PluginInstance {
  readonly path: string;
}

export interface PluginFailure {
  readonly path: string;
  readonly message: string;
}

export class PluginManager {
  #commands = new Map<string, LoadedPlugin>();
  #plugins: LoadedPlugin[] = [];
  #failures: PluginFailure[] = [];
  #queue: Promise<unknown> = Promise.resolve();

  get array(): readonly LoadedPlugin[] {
    return this.#plugins;
  }

  get failures(): readonly PluginFailure[] {
    return this.#failures;
  }

  get(command: string): LoadedPlugin | undefined {
    return this.#commands.get(command.toLowerCase());
  }

  load(): Promise<void> {
    const task = this.#queue.then(() => this.#loadAll());
    this.#queue = task.catch((error: unknown) => {
      logger.error("Plugins reload failed", { error });
    });
    return task;
  }

  async #scan(): Promise<string[]> {
    const glob = new Bun.Glob("**/*.ts");
    const paths: string[] = [];

    for await (const path of glob.scan({
      cwd: config.paths.plugins,
      absolute: true,
    })) {
      paths.push(path);
    }

    return paths.sort();
  }

  async #import(path: string): Promise<LoadedPlugin | PluginFailure> {
    try {
      const stamp = Date.now();
      const module = (await import(`${Bun.pathToFileURL(path).href}?v=${stamp}`)) as {
        default?: unknown;
      };

      if (!module.default) throw new Error("missing default export");

      return Object.assign(module.default as PluginInstance, { path });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      logger.error("Failed to load plugin", { path, error });
      return { path, message };
    }
  }

  #index(plugins: readonly LoadedPlugin[]): Map<string, LoadedPlugin> {
    const commands = new Map<string, LoadedPlugin>();

    for (const plugin of plugins) {
      for (const command of plugin.props.commands) {
        const key = command.toLowerCase();

        if (commands.has(key)) {
          logger.warn("Duplicate plugin command, overriding", {
            command: key,
            path: plugin.path,
          });
        }

        commands.set(key, plugin);
      }
    }

    return commands;
  }

  async #loadAll(): Promise<void> {
    const paths = await this.#scan();
    const results = await Promise.all(paths.map((path) => this.#import(path)));
    const plugins: LoadedPlugin[] = [];
    const failures: PluginFailure[] = [];

    for (const result of results) {
      if (!result) continue;

      if ("message" in result) {
        failures.push(result);
        continue;
      }

      plugins.push(result);
    }

    this.#plugins = plugins;
    this.#failures = failures;
    this.#commands = this.#index(plugins);

    logger.info("Plugins loaded", {
      plugins: plugins.length,
      commands: this.#commands.size,
      failures: failures.length,
    });
  }
}

export const pluginManager = new PluginManager();
