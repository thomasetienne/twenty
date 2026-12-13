import { defineObject, FieldType } from 'twenty-sdk/define';

export const OFFICE_MESSAGE_OBJECT_ID = '96eaab4d-6d3c-4c48-b158-711b6aba300d';

export default defineObject({
  universalIdentifier: OFFICE_MESSAGE_OBJECT_ID,
  nameSingular: 'agentOfficeMessage',
  namePlural: 'agentOfficeMessages',
  labelSingular: 'Message du bureau',
  labelPlural: 'Messages du bureau',
  description: 'Messages internes en attente de dépôt dans le bus Company OS.',
  icon: 'IconMessage',
  fields: [
    { universalIdentifier: '03a5bba0-9cac-4ad3-b45a-50446aca9319', name: 'envelope', label: 'Message', type: FieldType.RAW_JSON, icon: 'IconMessage' },
    { universalIdentifier: 'b9662882-a811-4366-a00d-af80e4db6c68', name: 'delivery', label: 'Livraison', type: FieldType.TEXT, icon: 'IconSend' },
    { universalIdentifier: 'ba16131c-dcd7-41e9-9ab9-eb71f4548ee5', name: 'githubCommit', label: 'Commit GitHub', type: FieldType.TEXT, icon: 'IconBrandGithub' },
  ],
});
