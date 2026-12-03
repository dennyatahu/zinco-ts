import { config } from "@config";
import { logger } from "@/infra/logger";
import type {
  PluginDefinition,
  PluginLoadFailure,
  RegisteredPlugin,
} from "@/modules/plugins/types";

type LoadResult = RegisteredPlugin | PluginLoadFailure;

const isFailure = (result: LoadResult): result is PluginLoadFailure => "message" in result;

const isPlugin = (result: LoadResult): result is RegisteredPlugin => !isFailure(result);

export class PluginRegistry {
  #commands = new Map<string, RegisteredPlugin>();
  #plugins: readonly RegisteredPlugin[] = [];
  #failures: readonly PluginLoadFailure[] = [];
  #queue: Promise<unknown> = Promise.resolve();

  get plugins(): readonly RegisteredPlugin[] {
    return this.#plugins;
  }

  get failures(): readonly PluginLoadFailure[] {
    return this.#failures;
  }

  get commandCount(): number {
    return this.#commands.size;
  }

  find(command: string): RegisteredPlugin | undefined {
    return this.#commands.get(command.toLowerCase());
  }

  reload(): Promise<void> {
    const task = this.#queue.then(() => this.#loadAll());

    this.#queue = task.catch((error: unknown) => {
      logger.error("plugins reload failed", { error });
    });

    return task;
  }

  async #scan(): Promise<string[]> {
    const glob = new Bun.Glob("**/*.ts");
    const paths = await Array.fromAsync(glob.scan({ cwd: config.paths.plugins, absolute: true }));

    return paths.sort();
  }

  async #import(path: string, stamp: number): Promise<LoadResult> {
    try {
      const module = (await import(`${Bun.pathToFileURL(path).href}?v=${stamp}`)) as {
        default?: PluginDefinition;
      };

      if (!module.default) throw new Error("missing default export");

      return Object.assign(module.default, { path });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);

      logger.error("failed to load plugin", { path, error });
      return { path, message };
    }
  }

  #indexCommands(plugins: readonly RegisteredPlugin[]): Map<string, RegisteredPlugin> {
    const commands = new Map<string, RegisteredPlugin>();

    for (const plugin of plugins) {
      for (const command of plugin.commands) {
        const key = command.toLowerCase();

        if (commands.has(key)) {
          logger.warn("duplicate plugin command, overriding", { command: key, path: plugin.path });
        }

        commands.set(key, plugin);
      }
    }

    return commands;
  }

  async #loadAll(): Promise<void> {
    const stamp = Date.now();
    const paths = await this.#scan();
    const results = await Promise.all(paths.map((path) => this.#import(path, stamp)));

    this.#plugins = results.filter(isPlugin);
    this.#failures = results.filter(isFailure);
    this.#commands = this.#indexCommands(this.#plugins);

    logger.info("plugins loaded", {
      plugins: this.#plugins.length,
      commands: this.#commands.size,
      failures: this.#failures.length,
    });
  }
}

export const pluginRegistry = new PluginRegistry();
