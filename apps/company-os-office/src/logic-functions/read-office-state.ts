import { defineLogicFunction } from 'twenty-sdk/define';

import { readSnapshot } from 'src/office/state-store';

export default defineLogicFunction({
  universalIdentifier: '88780c50-6575-489d-a429-d684f862a37a',
  name: 'read-office-state',
  description: 'Lire la synthèse Company OS depuis Twenty.',
  timeoutSeconds: 8,
  handler: async () => ({ snapshot: await readSnapshot() }),
  httpRouteTriggerSettings: {
    path: '/agent-office/snapshot',
    httpMethod: 'GET',
    isAuthRequired: true,
  },
});
