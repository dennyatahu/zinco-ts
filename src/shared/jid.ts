export const PN_SERVER = "@s.whatsapp.net";
export const LID_SERVER = "@lid";

export const jidUser = (jid: string): string => {
  const at = jid.indexOf("@");
  return at === -1 ? jid : jid.slice(0, at);
};

export const toBareJid = (jid: string | null | undefined): string | undefined => {
  if (!jid) return undefined;

  const at = jid.indexOf("@");
  const end = at === -1 ? jid.length : at;
  const colon = jid.indexOf(":");
  const userEnd = colon !== -1 && colon < end ? colon : end;
  const bare = at === -1 ? jid.slice(0, userEnd) : jid.slice(0, userEnd) + jid.slice(at);

  return bare || undefined;
};

export const parseDeviceId = (jid: string | null | undefined): number => {
  if (!jid) return 0;

  const user = jidUser(jid);
  const colon = user.lastIndexOf(":");
  if (colon === -1) return 0;

  const device = Number(user.slice(colon + 1));
  return Number.isFinite(device) ? device : 0;
};
