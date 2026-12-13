import { defineObject, FieldType } from 'twenty-sdk/define';

export const OFFICE_STATE_OBJECT_ID = '9c947cab-9875-4cfb-9f3c-72d671474da8';

export default defineObject({
  universalIdentifier: OFFICE_STATE_OBJECT_ID,
  nameSingular: 'agentOfficeState',
  namePlural: 'agentOfficeStates',
  labelSingular: 'État du bureau',
  labelPlural: 'États du bureau',
  description: 'Dernier état publié par le Company OS.',
  icon: 'IconBuildingCommunity',
  fields: [{
    universalIdentifier: '25633d30-33d9-4c8f-a227-910961ba57cd',
    type: FieldType.RAW_JSON,
    name: 'snapshot',
    label: 'État des agents',
    icon: 'IconListDetails',
  }],
});
