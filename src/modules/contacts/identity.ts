import { config } from "@config";
import type { ContactSource, JidIdentity } from "@/modules/contacts/types";
import { LID_SERVER, PN_SERVER, toBareJid } from "@/shared/jid";

const botIdentity: JidIdentity = { pn: config.botPn + PN_SERVER, lid: undefined };

const classifyJids = (jids: readonly (string | null | undefined)[]): JidIdentity => {
  let pn: string | undefined;
  let lid: string | undefined;

  for (const jid of jids) {
    const bare = toBareJid(jid);
    if (!bare) continue;

    if (bare.endsWith(PN_SERVER)) pn ??= bare;
    else if (bare.endsWith(LID_SERVER)) lid ??= bare;
  }

  return { pn, lid };
};

export const resolveSenderIdentity = ({ key }: ContactSource): JidIdentity => {
  if (key.fromMe) return botIdentity;
  if (key.isGroup) return classifyJids([key.participant, key.participantAlt]);
  return classifyJids([key.remoteJid, key.remoteJidAlt]);
};
