import type { DeviceType } from "@/modules/messaging/types";

const iosId = /^3A.{18}$/i;
const webId = /^3E.{18,20}$/i;
const desktopPrefix = /^3F/i;
const desktopId = /^.{18}$/;
const androidId = /^(.{21,22}|.{32})$/;

export const detectDevice = (messageId: string): DeviceType => {
  if (iosId.test(messageId)) return "ios";
  if (webId.test(messageId)) return "web";
  if (desktopPrefix.test(messageId) || desktopId.test(messageId)) return "desktop";
  if (androidId.test(messageId)) return "android";
  return "unknown";
};
