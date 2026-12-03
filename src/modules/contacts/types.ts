export interface Contact {
  readonly id: number;
  readonly pushName: string | undefined;
  readonly username: string | undefined;
  readonly pn: string | undefined;
  readonly lid: string | undefined;
  readonly updatedAt: number;
}

export interface ContactRow {
  readonly id: number;
  readonly push_name: string | null;
  readonly username: string | null;
  readonly jid_pn: string | null;
  readonly jid_lid: string | null;
  readonly update_at: number;
}

export interface JidIdentity {
  readonly pn: string | undefined;
  readonly lid: string | undefined;
}

export interface ContactSource {
  readonly key: {
    readonly fromMe?: boolean;
    readonly isGroup: boolean;
    readonly participant?: string | null;
    readonly participantAlt?: string | null;
    readonly remoteJid: string;
    readonly remoteJidAlt?: string | null;
    readonly senderUsername?: string | null;
  };
  readonly pushName?: string | null;
}
