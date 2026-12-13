export const OFFICE_MESSAGES_PATH = '/s/agent-office/messages';
export const OFFICE_AGENT_ID = /^[a-z][a-z0-9-]{0,30}$/;
export const MAX_OFFICE_MESSAGE_LENGTH = 2_000;

export type MessageStatus = {
  status: 'pending' | 'delivered';
  commit?: string;
};

export type OfficeMessageResult = MessageStatus | { error: string };
