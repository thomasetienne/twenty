import { defineFrontComponent } from 'twenty-sdk/define';

import { DRIVE_COMPONENT_ID } from 'src/page-layouts/drive-page.page-layout';
import { DriveExplorer } from './drive-explorer';

const DrivePage = () => <DriveExplorer location="files" />;

export default defineFrontComponent({
  universalIdentifier: DRIVE_COMPONENT_ID,
  name: 'office-drive-page',
  description: 'Explorateur des fichiers privés de l’agence.',
  component: DrivePage,
});
