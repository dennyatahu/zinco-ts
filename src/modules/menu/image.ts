import sharp, { type Sharp } from "sharp";
import type { WaClient } from "zapo-js";

import {
  FAVICON_SIZE,
  FETCH_TIMEOUT_MS,
  JPEG_QUALITY,
  MAX_IMAGE_BYTES,
  PREVIEW_SIZE,
  THUMBNAIL_SIZE,
} from "@/modules/menu/constants";
import { MenuError } from "@/modules/menu/errors";
import type { LinkFields, MediaKind } from "@/modules/menu/types";

type Upload = Awaited<ReturnType<WaClient["message"]["upload"]>>;
type UploadType = Parameters<WaClient["message"]["upload"]>[1]["type"];

const LINK_THUMBNAIL = "thumbnail-link" as UploadType;

const WHITE = "#ffffff";
const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 } as const;
const INVALID_IMAGE = "That file is not a valid image.";
const TOO_LARGE = "The image is too large (max 10 MB).";

export const isHttpUrl = (value: string): boolean =>
  /^https?:\/\//i.test(value) && URL.canParse(value);

export const fetchImage = async (value: string): Promise<Uint8Array> => {
  const url = value.trim();

  if (!isHttpUrl(url)) {
    throw new MenuError("That URL is not valid. It must start with http:// or https://.");
  }

  const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) }).catch(() => {
    throw new MenuError("Failed to reach that URL.");
  });

  if (!response.ok) {
    throw new MenuError(`Failed to download the image (HTTP ${response.status}).`);
  }

  const length = Number(response.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_IMAGE_BYTES) throw new MenuError(TOO_LARGE);

  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.byteLength > MAX_IMAGE_BYTES) throw new MenuError(TOO_LARGE);

  return bytes;
};

const open = async (input: Uint8Array): Promise<Sharp> => {
  if (input.byteLength > MAX_IMAGE_BYTES) throw new MenuError(TOO_LARGE);

  try {
    const image = sharp(input);
    await image.metadata();
    return image;
  } catch {
    throw new MenuError(INVALID_IMAGE);
  }
};

const encodeJpeg = (image: Sharp, size: number): Promise<Buffer> =>
  image
    .clone()
    .resize(size, size, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: WHITE })
    .jpeg({ quality: JPEG_QUALITY })
    .toBuffer();

const encodePng = (image: Sharp, size: number): Promise<Buffer> =>
  image.clone().resize(size, size, { fit: "contain", background: TRANSPARENT }).png().toBuffer();

export const normalizeImage = async (kind: MediaKind, input: Uint8Array): Promise<Uint8Array> => {
  const image = await open(input);
  const data =
    kind === "thumbnail"
      ? await encodeJpeg(image, THUMBNAIL_SIZE)
      : await encodePng(image, FAVICON_SIZE);

  return new Uint8Array(data);
};

export const resolveImage = async (
  kind: MediaKind,
  source: string | Uint8Array,
): Promise<Uint8Array> =>
  normalizeImage(kind, typeof source === "string" ? await fetchImage(source) : source);

const toMetadata = (media: Upload, width: number, height: number) => ({
  thumbnailDirectPath: media.directPath,
  thumbnailEncSha256: media.fileEncSha256,
  thumbnailSha256: media.fileSha256,
  mediaKey: media.mediaKey,
  mediaKeyTimestamp: media.mediaKeyTimestamp,
  thumbnailWidth: width,
  thumbnailHeight: height,
});

const buildThumbnail = async (client: WaClient, image: Uint8Array): Promise<LinkFields> => {
  const source = await open(image);
  const { width = THUMBNAIL_SIZE, height = THUMBNAIL_SIZE } = await source.metadata();
  const preview = await encodeJpeg(source, PREVIEW_SIZE);
  const media = await client.message.upload(image, {
    type: LINK_THUMBNAIL,
    mimetype: "image/jpeg",
  });

  return { ...toMetadata(media, width, height), jpegThumbnail: new Uint8Array(preview) };
};

const buildFavicon = async (client: WaClient, image: Uint8Array): Promise<LinkFields> => {
  const media = await client.message.upload(image, {
    type: LINK_THUMBNAIL,
    mimetype: "image/png",
  });

  return { faviconMmsMetadata: toMetadata(media, FAVICON_SIZE, FAVICON_SIZE) };
};

export const buildFields = (
  client: WaClient,
  kind: MediaKind,
  image: Uint8Array,
): Promise<LinkFields> =>
  kind === "thumbnail" ? buildThumbnail(client, image) : buildFavicon(client, image);
