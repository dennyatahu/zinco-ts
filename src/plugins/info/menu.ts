import { config } from "@config";
import { logger } from "@/infra/logger";
import {
  errorText,
  guide,
  isHttpUrl,
  MenuError,
  menuManager,
  type MediaKind,
  type MediaRef,
  type TextField,
} from "@/modules/menu";
import { definePlugin, type PluginContext } from "@/modules/plugins";
import { jidUser } from "@/shared/jid";
import { splitFirstWord } from "@/shared/split-first-word";

type Target =
  | { readonly kind: MediaKind; readonly rest: string | undefined }
  | { readonly field: TextField; readonly rest: string | undefined }
  | { readonly rest: string | undefined };

type Reply = string | undefined;

type Action = (value: string | undefined, context: PluginContext) => Reply | Promise<Reply>;

const OWNER_ONLY = "*Owner Only*\n▸ Only the owner can use this option.";
const NEED_ANY = "Specify thumb, fav, url, title, or desc.";
const NEED_MEDIA = "Specify thumb or fav.";

const MEDIA_ALIASES: Readonly<Record<string, MediaKind>> = {
  thumb: "thumbnail",
  thumbnail: "thumbnail",
  fav: "favicon",
  favicon: "favicon",
};

const TEXT_ALIASES: Readonly<Record<string, TextField>> = {
  url: "url",
  title: "title",
  desc: "description",
  description: "description",
};

const react = (m: PluginContext["m"], emoji: string): Promise<unknown> =>
  Promise.resolve(m.react(emoji)).catch(() => undefined);

const isOwner = ({ m }: PluginContext): boolean =>
  m.contact.pn !== undefined && config.owners.has(jidUser(m.contact.pn));

const parseTarget = (value: string | undefined): Target => {
  const { head, tail } = splitFirstWord(value);
  const key = head?.toLowerCase();

  if (key && Object.hasOwn(MEDIA_ALIASES, key)) {
    return { kind: MEDIA_ALIASES[key] as MediaKind, rest: tail };
  }

  if (key && Object.hasOwn(TEXT_ALIASES, key)) {
    return { field: TEXT_ALIASES[key] as TextField, rest: tail };
  }

  return { rest: value };
};

const parseSource = (value: string | undefined): { url?: string; name?: string } => {
  const { head, tail } = splitFirstWord(value);

  if (head && isHttpUrl(head)) return { url: head, ...(tail && { name: tail }) };

  return value ? { name: value } : {};
};

const parseRef = (value: string | undefined): MediaRef => {
  const input = value?.trim();
  if (input && /^\d+$/.test(input)) return { index: Number(input) };
  return input ? { name: input } : {};
};

const attachedImage = ({ client, m, q }: PluginContext): Promise<Uint8Array> | undefined => {
  if (m.type === "imageMessage") return client.message.downloadBytes(m);
  if (q?.type === "imageMessage") return client.message.downloadBytes(q.message);
  return undefined;
};

const set: Action = async (value, context) => {
  const target = parseTarget(value);

  if ("kind" in target) {
    const input = target.rest?.trim();
    const source = !input
      ? await attachedImage(context)
      : isHttpUrl(input)
        ? input
        : parseRef(input);

    await menuManager.setMedia(context.client, target.kind, source);
    return undefined;
  }

  if ("field" in target) {
    menuManager.setText(target.field, target.rest);
    return undefined;
  }

  throw new MenuError(NEED_ANY);
};

const get: Action = async (value, { client, jid, m }) => {
  const target = parseTarget(value);

  if ("field" in target) return menuManager.getText(target.field);
  if (!("kind" in target)) throw new MenuError(NEED_ANY);

  const data = Buffer.from(menuManager.getMedia(target.kind)).toString("base64");

  await client.message.send(
    jid,
    {
      type: "document",
      media: Buffer.from(JSON.stringify({ [`${target.kind}-buffer`]: data }, null, 2)),
      mimetype: "application/json",
      fileName: `${target.kind}-buffer.json`,
    },
    { quote: m },
  );

  return undefined;
};

const del: Action = (value) => {
  const target = parseTarget(value);

  if ("kind" in target) {
    menuManager.removeMedia(target.kind, parseRef(target.rest));
    return undefined;
  }

  if ("field" in target) {
    menuManager.clearText(target.field);
    return undefined;
  }

  throw new MenuError(NEED_ANY);
};

const save: Action = async (value, context) => {
  const target = parseTarget(value);
  if (!("kind" in target)) throw new MenuError(NEED_MEDIA);

  const { url, name } = parseSource(target.rest);
  const source = url ?? (await attachedImage(context));

  return menuManager.saveMedia(target.kind, source, name?.trim() || undefined);
};

const saved: Action = (value) => {
  const target = parseTarget(value);
  if ("field" in target) throw new MenuError(NEED_MEDIA);

  return menuManager.formatSaved("kind" in target ? [target.kind] : undefined);
};

const OWNER_ACTIONS: Readonly<Record<string, Action>> = { set, get, del, save, saved };

const runOwnerAction = async (
  action: Action,
  value: string | undefined,
  context: PluginContext,
): Promise<unknown> => {
  const { m } = context;

  if (!isOwner(context)) {
    await react(m, "❌");
    return m.reply(OWNER_ONLY);
  }

  try {
    const reply = await action(value, context);

    await react(m, "✅");
    return reply ? await m.reply(reply) : undefined;
  } catch (error) {
    await react(m, "❌");

    if (error instanceof MenuError) return m.reply(errorText(error.message));

    logger.error("menu action failed", { error });
    return m.reply(errorText("Something went wrong."));
  }
};

export default definePlugin({
  name: "menu",
  commands: ["menu"],
  category: "info",
  bypassP: true,

  run: async (context) => {
    const { client, m, P, text } = context;
    const prefix = P ?? "";
    const { head, tail } = splitFirstWord(text?.trim());
    const key = head?.toLowerCase();

    if (key === "-h" || key === "--help") return m.reply(guide(prefix));

    const action =
      key !== undefined && Object.hasOwn(OWNER_ACTIONS, key) ? OWNER_ACTIONS[key] : undefined;
    if (action) return runOwnerAction(action, tail, context);

    return m.reply(await menuManager.compose(menuManager.browse(text, prefix), client));
  },
});
