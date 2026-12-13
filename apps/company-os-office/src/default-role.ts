import { defineApplicationRole } from 'twenty-sdk/define';

import { DEFAULT_ROLE_UNIVERSAL_IDENTIFIER } from 'src/constants/universal-identifiers';
import { OFFICE_MESSAGE_OBJECT_ID } from 'src/objects/agent-office-message';
import { OFFICE_STATE_OBJECT_ID } from 'src/objects/agent-office-state';

export default defineApplicationRole({
  universalIdentifier: DEFAULT_ROLE_UNIVERSAL_IDENTIFIER,
  label: 'Bureau des agents',
  recordsPermissions: {
    objects: [{
      objectUniversalIdentifier: OFFICE_STATE_OBJECT_ID,
      canReadAllRecords: true,
      canCreateAllRecords: true,
      canUpdateAllRecords: true,
    }, {
      objectUniversalIdentifier: OFFICE_MESSAGE_OBJECT_ID,
      canReadAllRecords: true,
      canCreateAllRecords: true,
    }],
  },
  canBeAssignedToUsers: false,
  canBeAssignedToApiKeys: false,
});
