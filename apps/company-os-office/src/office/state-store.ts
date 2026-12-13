import { RestApiClient, RestApiClientError } from 'twenty-client-sdk/rest';

import { type OfficeSnapshot, SNAPSHOT_RECORD_PATH } from './snapshot';

export const stateClient = () => new RestApiClient({ runAs: 'application' });

export const readSnapshot = async (client = stateClient()) => {
  try {
    const response = await client.get<{
      data: { agentOfficeState: { snapshot: OfficeSnapshot | null } };
    }>(SNAPSHOT_RECORD_PATH);

    return response.data.agentOfficeState.snapshot;
  } catch (error) {
    if (error instanceof RestApiClientError && error.status === 404) {
      return null;
    }

    throw error;
  }
};
