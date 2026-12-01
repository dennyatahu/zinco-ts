import type { DeviceType } from "@/features/messaging/serializers/types";

export const detectDevice = (id: string): DeviceType => {
  if (/^3A.{18}$/i.test(id)) return "ios";
  if (/^3E.{18,20}$/i.test(id)) return "web";
  if (/^3F/i.test(id) || /^.{18}$/.test(id)) return "desktop";
  if (/^(.{21,22}|.{32})$/.test(id)) return "android";
  return "unknown";
};
