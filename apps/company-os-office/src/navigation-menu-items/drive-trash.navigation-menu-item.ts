import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';

import { DRIVE_TAB_ID } from './drive-tab.navigation-menu-item';
import { DRIVE_TRASH_PAGE_ID } from 'src/page-layouts/drive-trash.page-layout';

export default defineNavigationMenuItem({
  universalIdentifier: '02456b08-d07d-4c87-86d5-27832aa9b222',
  name: 'Corbeille',
  icon: 'IconTrash',
  color: 'red',
  position: 1,
  type: NavigationMenuItemType.PAGE_LAYOUT,
  parentUniversalIdentifier: DRIVE_TAB_ID,
  pageLayoutUniversalIdentifier: DRIVE_TRASH_PAGE_ID,
});
