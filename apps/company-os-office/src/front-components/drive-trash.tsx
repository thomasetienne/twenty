import { defineFrontComponent } from 'twenty-sdk/define';

import { DRIVE_TRASH_COMPONENT_ID } from 'src/page-layouts/drive-trash.page-layout';
import { DriveExplorer } from './drive-explorer';

const DriveTrash = () => <DriveExplorer location="trash" />;

export default defineFrontComponent({
  universalIdentifier: DRIVE_TRASH_COMPONENT_ID,
  name: 'office-drive-trash',
  description: 'Corbeille des fichiers privés de l’agence.',
  component: DriveTrash,
});
