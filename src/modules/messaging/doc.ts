import { basename, extname } from "node:path";
import type { Readable } from "node:stream";

import type { WaSendMessageContent } from "zapo-js";

export type DocMedia = string | Uint8Array | ArrayBuffer | Readable;

export type DocContent = Extract<WaSendMessageContent, { type: "document" }>;

export interface DocOptions {
  readonly fileName?: string;
  readonly mimetype?: string;
  readonly caption?: string;
}

const mimeByExtension: Record<string, string> = {
  // Documents
  txt: "text/plain",
  text: "text/plain",
  log: "text/plain",
  md: "text/markdown",
  markdown: "text/markdown",
  rst: "text/x-rst",
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  docm: "application/vnd.ms-word.document.macroEnabled.12",
  dot: "application/msword",
  dotx: "application/vnd.openxmlformats-officedocument.wordprocessingml.template",
  odt: "application/vnd.oasis.opendocument.text",
  ott: "application/vnd.oasis.opendocument.text-template",
  rtf: "application/rtf",
  pages: "application/vnd.apple.pages",
  tex: "application/x-tex",
  latex: "application/x-tex",
  epub: "application/epub+zip",
  mobi: "application/x-mobipocket-ebook",
  azw: "application/vnd.amazon.ebook",
  azw3: "application/vnd.amazon.ebook",
  djvu: "image/vnd.djvu",
  djv: "image/vnd.djvu",
  ps: "application/postscript",
  eps: "application/postscript",

  // Spreadsheets
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  xlsm: "application/vnd.ms-excel.sheet.macroEnabled.12",
  xlsb: "application/vnd.ms-excel.sheet.binary.macroEnabled.12",
  xlt: "application/vnd.ms-excel",
  xltx: "application/vnd.openxmlformats-officedocument.spreadsheetml.template",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  ods: "application/vnd.oasis.opendocument.spreadsheet",
  ots: "application/vnd.oasis.opendocument.spreadsheet-template",
  numbers: "application/vnd.apple.numbers",

  // Presentations
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  pptm: "application/vnd.ms-powerpoint.presentation.macroEnabled.12",
  pps: "application/vnd.ms-powerpoint",
  ppsx: "application/vnd.openxmlformats-officedocument.presentationml.slideshow",
  pot: "application/vnd.ms-powerpoint",
  potx: "application/vnd.openxmlformats-officedocument.presentationml.template",
  odp: "application/vnd.oasis.opendocument.presentation",
  otp: "application/vnd.oasis.opendocument.presentation-template",
  key: "application/vnd.apple.keynote",

  // Data, markup and source code
  json: "application/json",
  jsonl: "application/x-ndjson",
  ndjson: "application/x-ndjson",
  geojson: "application/geo+json",
  xml: "application/xml",
  xsl: "application/xml",
  xsd: "application/xml",
  yaml: "application/yaml",
  yml: "application/yaml",
  toml: "application/toml",
  ini: "text/plain",
  conf: "text/plain",
  env: "text/plain",
  sql: "application/sql",
  html: "text/html",
  htm: "text/html",
  xhtml: "application/xhtml+xml",
  css: "text/css",
  scss: "text/x-scss",
  sass: "text/x-sass",
  less: "text/less",
  js: "text/javascript",
  mjs: "text/javascript",
  cjs: "text/javascript",
  jsx: "text/javascript",
  ts: "text/typescript",
  tsx: "text/typescript",
  py: "text/x-python",
  rb: "text/x-ruby",
  java: "text/x-java-source",
  c: "text/x-c",
  h: "text/x-c",
  cpp: "text/x-c++",
  cc: "text/x-c++",
  hpp: "text/x-c++",
  cs: "text/x-csharp",
  go: "text/x-go",
  rs: "text/x-rust",
  php: "application/x-httpd-php",
  sh: "application/x-sh",
  bash: "application/x-sh",
  zsh: "application/x-sh",
  fish: "application/x-fish",
  ps1: "application/x-powershell",
  bat: "application/x-bat",
  cmd: "application/x-bat",
  swift: "text/x-swift",
  kt: "text/x-kotlin",
  kts: "text/x-kotlin",
  scala: "text/x-scala",
  r: "text/x-r",
  m: "text/x-matlab",
  mm: "text/x-objectivec",
  lua: "text/x-lua",
  pl: "text/x-perl",
  dart: "text/x-dart",
  ex: "text/x-elixir",
  exs: "text/x-elixir",
  erl: "text/x-erlang",
  hs: "text/x-haskell",
  clj: "text/x-clojure",
  cljs: "text/x-clojure",
  groovy: "text/x-groovy",
  gradle: "text/x-groovy",
  awk: "text/x-awk",
  sed: "text/x-sed",
  proto: "text/x-protobuf",
  graphql: "application/graphql",
  gql: "application/graphql",
  wasm: "application/wasm",
  ipynb: "application/x-ipynb+json",

  // Archives and packages
  zip: "application/zip",
  rar: "application/vnd.rar",
  sevenz: "application/x-7z-compressed",
  "7z": "application/x-7z-compressed",
  tar: "application/x-tar",
  gz: "application/gzip",
  tgz: "application/gzip",
  bz2: "application/x-bzip2",
  tbz2: "application/x-bzip2",
  xz: "application/x-xz",
  txz: "application/x-xz",
  zst: "application/zstd",
  lz4: "application/x-lz4",
  lz: "application/x-lzip",
  cab: "application/vnd.ms-cab-compressed",
  arj: "application/x-arj",
  iso: "application/x-iso9660-image",
  apk: "application/vnd.android.package-archive",
  exe: "application/x-msdownload",
  msi: "application/x-msdownload",
  deb: "application/vnd.debian.binary-package",
  rpm: "application/x-rpm",
  dmg: "application/x-apple-diskimage",
  pkg: "application/x-apple-installer-package",
  jar: "application/java-archive",
  war: "application/java-archive",

  // Fonts
  ttf: "font/ttf",
  otf: "font/otf",
  woff: "font/woff",
  woff2: "font/woff2",
  eot: "application/vnd.ms-fontobject",

  // Images
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  gif: "image/gif",
  webp: "image/webp",
  bmp: "image/bmp",
  svg: "image/svg+xml",
  tif: "image/tiff",
  tiff: "image/tiff",
  heic: "image/heic",
  heif: "image/heif",
  avif: "image/avif",
  ico: "image/x-icon",
  raw: "image/x-raw",

  // Audio
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  flac: "audio/flac",
  m4a: "audio/mp4",
  aac: "audio/aac",
  opus: "audio/opus",
  wma: "audio/x-ms-wma",
  aiff: "audio/aiff",
  mid: "audio/midi",
  midi: "audio/midi",

  // Video
  mp4: "video/mp4",
  m4v: "video/x-m4v",
  mov: "video/quicktime",
  avi: "video/x-msvideo",
  mkv: "video/x-matroska",
  webm: "video/webm",
  wmv: "video/x-ms-wmv",
  flv: "video/x-flv",
  mpg: "video/mpeg",
  mpeg: "video/mpeg",
  "3gp": "video/3gpp",
  "3g2": "video/3gpp2",
  m2ts: "video/mp2t",
  mts: "video/mp2t",
  vob: "video/x-ms-vob",

  // Misc
  vcf: "text/vcard",
  vcard: "text/vcard",
  ics: "text/calendar",
  eml: "message/rfc822",
  mbox: "application/mbox",
  p12: "application/x-pkcs12",
  pem: "application/x-pem-file",
  crt: "application/x-x509-ca-cert",
  cer: "application/pkix-cert",
  gpg: "application/pgp-encrypted",
  pgp: "application/pgp-encrypted",
  sig: "application/pgp-signature",
  torrent: "application/x-bittorrent",
  swf: "application/x-shockwave-flash",
};

const urlPrefix = /^[a-z][a-z\d+.-]*:\/\//i;

const fileNameFromMedia = (media: DocMedia): string | undefined => {
  if (typeof media !== "string") return undefined;

  if (urlPrefix.test(media)) {
    try {
      return basename(new URL(media).pathname) || undefined;
    } catch {
      return undefined;
    }
  }

  return basename(media) || undefined;
};

const mimetypeFromFileName = (fileName: string): string | undefined => {
  const extension = extname(fileName).slice(1).toLowerCase();
  return extension ? mimeByExtension[extension] : undefined;
};

export const doc = (media: DocMedia, options: DocOptions = {}): DocContent => {
  const fileName = options.fileName ?? fileNameFromMedia(media);
  const mimetype = options.mimetype ?? (fileName ? mimetypeFromFileName(fileName) : undefined);

  if (!mimetype) {
    const hint = fileName ? ` for "${fileName}"` : "";
    throw new Error(`doc: cannot determine mimetype${hint}; pass options.mimetype explicitly`);
  }

  return {
    type: "document",
    media,
    mimetype,
    ...(fileName && { fileName }),
    ...(options.caption && { caption: options.caption }),
  };
};
