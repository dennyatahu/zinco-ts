export const DEFAULT_MEDIA_URLS = Object.freeze({
  thumbnail: "https://cloud.yardansh.com/kFK7uN.jpg",
  favicon: "https://cloud.yardansh.com/Hy664o.png",
});

export const DEFAULT_MENU_URL = "https://github.com/dennyatahu/zinco-ts";

export const MEDIA_KINDS = ["thumbnail", "favicon"] as const;

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const FETCH_TIMEOUT_MS = 15_000;
export const MAX_NAME_LENGTH = 32;

export const THUMBNAIL_SIZE = 640;
export const PREVIEW_SIZE = 50;
export const FAVICON_SIZE = 48;
export const JPEG_QUALITY = 80;
