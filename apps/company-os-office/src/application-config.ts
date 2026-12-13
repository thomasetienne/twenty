import { defineApplication } from 'twenty-sdk/define';

import {
  APP_DESCRIPTION,
  APP_DISPLAY_NAME,
  APPLICATION_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';

export default defineApplication({
  universalIdentifier: APPLICATION_UNIVERSAL_IDENTIFIER,
  displayName: APP_DISPLAY_NAME,
  description: APP_DESCRIPTION,
  applicationVariables: {
    DRIVE_STORAGE_URL: {
      universalIdentifier: 'fe2cb891-3a4b-447f-87fd-0418f14a6781',
      description: 'Adresse du service privé de stockage Fichiers',
      isSecret: false,
    },
    DRIVE_STORAGE_SECRET: {
      universalIdentifier: '37c86dce-be67-4760-94c3-2d081f35a8c6',
      description: 'Clé serveur des opérations Fichiers',
      isSecret: true,
    },
    OFFICE_SYNC_SECRET: {
      universalIdentifier: '99f64596-f785-490d-b136-3217c2d01b8f',
      description: 'Clé dédiée à la publication de la synthèse Company OS',
      isSecret: true,
    },
  },
});
