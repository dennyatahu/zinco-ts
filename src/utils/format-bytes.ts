const units = ["B", "KB", "MB", "GB", "TB", "PB"] as const;

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";

  const index = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    units.length - 1,
  );
  const unit = units[index] ?? "B";
  const value = bytes / 1024 ** index;
  const text = value.toFixed(2);
  const formatted = text.includes(".")
    ? text.replace(/0+$/, "").replace(/\.$/, "")
    : text;

  return `${formatted} ${unit}`;
}
