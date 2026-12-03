const units = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";

  const exponent = Math.min(Math.max(Math.floor(Math.log2(bytes) / 10), 0), units.length - 1);

  return `${Number((bytes / 1024 ** exponent).toFixed(2))} ${units[exponent]}`;
};
