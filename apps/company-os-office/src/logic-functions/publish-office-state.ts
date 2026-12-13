import { createHash, timingSafeEqual } from 'node:crypto';
import { defineLogicFunction } from 'twenty-sdk/define';
import type { RoutePayload } from 'twenty-sdk/logic-function';

import { type OfficeSnapshot, SNAPSHOT_RECORD_ID, SNAPSHOT_RECORD_PATH } from 'src/office/snapshot';
import { readSnapshot, stateClient } from 'src/office/state-store';

const digest = (value: string) => createHash('sha256').update(value).digest();

const publishOfficeState = async ({ body, headers }: RoutePayload) => {
  const secret = process.env.OFFICE_SYNC_SECRET;
  const supplied = headers?.['x-api-key'];

  if (!secret || typeof supplied !== 'string' || !timingSafeEqual(digest(secret), digest(supplied))) {
    throw new Error('Synchronisation du bureau non autorisée');
  }

  const snapshot = body as OfficeSnapshot | undefined;

  if (
    !snapshot || snapshot.version !== 1 ||
    !/^[0-9a-f]{40}$/.test(snapshot.commit) ||
    !Number.isSafeInteger(snapshot.sequence) || snapshot.sequence < 0 ||
    !Number.isFinite(Date.parse(snapshot.committedAt)) ||
    !Array.isArray(snapshot.agents) || snapshot.agents.length > 200 ||
    JSON.stringify(snapshot).length > 150_000
  ) {
    throw new Error('État du Company OS invalide');
  }

  const client = stateClient();
  const previous = await readSnapshot(client);

  if (previous && snapshot.sequence <= previous.sequence) {
    return { ok: true, commit: previous.commit, ignored: true };
  }

  if (previous) {
    await client.patch(SNAPSHOT_RECORD_PATH, { snapshot });
  } else {
    await client.post('/rest/agentOfficeStates', {
      id: SNAPSHOT_RECORD_ID,
      name: 'Company OS',
      snapshot,
    });
  }

  return { ok: true, commit: snapshot.commit };
};

export default defineLogicFunction({
  universalIdentifier: '64b758d1-1b6c-4c3a-a44b-583bb40bd2b1',
  name: 'publish-office-state',
  description: 'Recevoir la synthèse du dépôt privé Company OS après un push.',
  handler: publishOfficeState,
  timeoutSeconds: 12,
  httpRouteTriggerSettings: {
    path: '/agent-office/publish',
    httpMethod: 'POST',
    isAuthRequired: false,
    forwardedRequestHeaders: ['x-api-key'],
  },
});
