export type TaskState = 'CLAIMED' | 'IN-PROGRESS' | 'REVIEW' | 'SHIPPED' | 'DONE' | 'RELEASED';

export type OfficeTask = {
  id: string;
  title: string;
  state: TaskState;
  updatedAt: string;
};

export type OfficeRun = {
  at: string;
  result: number;
  summary: string;
  logPath: string;
};

export type OfficeAgent = {
  id: string;
  role: string;
  pending: number;
  tasks: OfficeTask[];
  lastRun: OfficeRun | null;
};

export type OfficeSnapshot = {
  version: 1;
  sequence: number;
  commit: string;
  committedAt: string;
  agents: OfficeAgent[];
};

export const SNAPSHOT_RECORD_ID = 'd9277eb6-6bcb-4a9d-bcb1-6d79e5c1f81d';
export const SNAPSHOT_RECORD_PATH = `/rest/agentOfficeStates/${SNAPSHOT_RECORD_ID}`;
export const READ_SNAPSHOT_PATH = '/s/agent-office/snapshot';
export const GITHUB_REPO = 'https://github.com/thomasetienne/company-os';
