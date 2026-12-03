import type { MenuGroup } from "@/modules/menu/types";

interface GuideSection {
  readonly heading: string;
  readonly rows: readonly (readonly [syntax: string, description: string])[];
}

const TOP = "╭──「";
const SIDE = "│";
const BOTTOM = "╰──────────────";
const COMMAND = "✦";
const INFO = "✧";
const CATEGORY = "▨";
const ARROW = "➜";

const byLocale = (a: string, b: string): number => a.localeCompare(b);

const box = (title: string, lines: readonly string[]): string =>
  [
    `${TOP} *${title.toUpperCase()}* 」`,
    ...lines.map((line) => (line ? `${SIDE} ${line}` : SIDE)),
    BOTTOM,
  ].join("\n");

const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? "" : "s"}`;

const commandLines = (commands: readonly string[], prefix: string): string[] =>
  [...new Set(commands)].sort(byLocale).map((command) => `${COMMAND} ${prefix}${command}`);

const categoryBox = ({ category, commands }: MenuGroup, prefix: string): string =>
  box(category, [
    ...commandLines(commands, prefix),
    "",
    `${INFO} ${plural(commands.length, "command")}`,
  ]);

const totalCommands = (groups: readonly MenuGroup[]): number =>
  groups.reduce((sum, { commands }) => sum + new Set(commands).size, 0);

const tip = (label: string, command: string): string => `${label} ${ARROW} \`${command}\``;

export const mainMenu = (groups: readonly MenuGroup[], prefix: string): string => {
  const example = groups[0]?.category ?? "info";

  return [
    box("Menu", [
      `${INFO} Categories : ${groups.length}`,
      `${INFO} Commands   : ${totalCommands(groups)}`,
      `${INFO} Prefix     : ${prefix || "none"}`,
    ]),
    box(
      "Categories",
      groups.map(({ category, commands }) => `${CATEGORY} ${category} · ${commands.length}`),
    ),
    [
      tip("Open a category", `${prefix}menu ${example}`),
      tip("Show everything", `${prefix}menu all`),
    ].join("\n"),
  ].join("\n\n");
};

export const allMenu = (groups: readonly MenuGroup[], prefix: string): string =>
  [
    box("All Commands", [
      `${INFO} Categories : ${groups.length}`,
      `${INFO} Commands   : ${totalCommands(groups)}`,
    ]),
    ...groups.map((group) => categoryBox(group, prefix)),
  ].join("\n\n");

export const categoryMenu = (group: MenuGroup, prefix: string): string =>
  [categoryBox(group, prefix), tip("Back to categories", `${prefix}menu`)].join("\n\n");

export const unknownCategory = (
  input: string,
  groups: readonly MenuGroup[],
  prefix: string,
): string =>
  [
    `Category *${input}* not found.`,
    box(
      "Categories",
      groups.map(({ category }) => `${CATEGORY} ${category}`),
    ),
    tip("Show everything", `${prefix}menu all`),
  ].join("\n\n");

export const emptyMenu = (): string => box("Menu", [`${INFO} No commands available.`]);

export const savedList = (
  sections: readonly { readonly label: string; readonly names: readonly string[] }[],
): string =>
  sections
    .map(({ label, names }) =>
      box(
        `Saved ${label}`,
        names.length ? names.map((name, index) => `${index + 1}. ${name}`) : [`${INFO} Empty`],
      ),
    )
    .join("\n\n");

export const errorText = (message: string): string => `*Error*\n${INFO} ${message}`;

const GUIDE: readonly GuideSection[] = [
  {
    heading: "Browse",
    rows: [
      ["menu", "Show the categories."],
      ["menu <category>", "Show the commands in a category."],
      ["menu all", "Show every command."],
    ],
  },
  {
    heading: "Owner: Images",
    rows: [
      ["menu set thumb <url>", "Set the thumbnail from a link."],
      ["menu set thumb", "Set the thumbnail from an attached or replied image."],
      ["menu set thumb <name | number>", "Use a saved thumbnail."],
      ["menu get thumb", "Export the current thumbnail data."],
      ["menu save thumb [url] [name]", "Save a link or an image to the library."],
      ["menu saved [thumb | fav]", "List the saved images."],
      ["menu del thumb <name | number>", "Delete a saved thumbnail."],
      ["menu set | get | save | del fav", "Same options for the favicon."],
    ],
  },
  {
    heading: "Owner: Text",
    rows: [
      ["menu get url | title | desc", "Show the current value."],
      ["menu set url | title | desc <value>", "Set the value."],
      ["menu del url | title | desc", "Clear the value."],
    ],
  },
];

const NOTES: readonly string[] = [
  "thumb and fav are short for thumbnail and favicon.",
  "desc and description are the same field.",
  "TITLE_MENU and DESC_MENU in .env are only the defaults.",
  "Saved names can't be a number or a link.",
];

const EXAMPLES: readonly string[] = [
  "menu info",
  "menu set thumb https://example.com/image.jpg",
  "menu save thumb beach",
  "menu set thumb beach",
  "menu set title My Bot",
];

export const guide = (prefix: string): string =>
  [
    box("Menu", [`${INFO} Browse commands and customize the link preview.`]),
    ...GUIDE.map(({ heading, rows }) =>
      box(
        heading,
        rows.flatMap(([syntax, description], index) => [
          ...(index ? [""] : []),
          `${COMMAND} \`${prefix}${syntax}\``,
          `   ${description}`,
        ]),
      ),
    ),
    box(
      "Examples",
      EXAMPLES.map((example) => `${COMMAND} \`${prefix}${example}\``),
    ),
    box(
      "Notes",
      NOTES.map((note) => `${INFO} ${note}`),
    ),
  ].join("\n\n");
