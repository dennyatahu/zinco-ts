import { exec } from "node:child_process";
import { promisify } from "node:util";

import { doc } from "@/modules/messaging";
import { definePlugin } from "@/modules/plugins";

const run = promisify(exec);

const MAX_BUFFER_BYTES = 20 * 1024 * 1024;
const MAX_REPLY_LENGTH = 3500;

interface ExecError extends Error {
  readonly stdout?: string;
  readonly stderr?: string;
}

const describeError = (error: unknown): string => {
  if (error instanceof Error) {
    const { stdout, stderr, message } = error as ExecError;
    return `${stdout ?? ""}${stderr ?? message}`.trim();
  }

  return String(error);
};

export default definePlugin({
  name: "shell",
  commands: ["$"],
  category: "owner",
  bypassP: true,
  ownerOnly: true,

  run: async ({ m, text }) => {
    const command = text?.trim();

    if (!command) return m.reply("Usage:\n $ <command>");

    let output: string;
    let fileName = "shell-output.txt";

    try {
      const { stdout, stderr } = await run(command, {
        windowsHide: true,
        maxBuffer: MAX_BUFFER_BYTES,
      });

      output = (stdout || stderr || "(no output)").trim();
    } catch (error) {
      output = describeError(error);
      fileName = "shell-error.txt";
    }

    if (output.length <= MAX_REPLY_LENGTH) return m.reply(output);

    return m.reply(doc(Buffer.from(output), { fileName, mimetype: "text/plain" }));
  },
});
