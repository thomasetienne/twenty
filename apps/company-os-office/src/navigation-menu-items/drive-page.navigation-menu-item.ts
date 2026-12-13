import { defineNavigationMenuItem, NavigationMenuItemType } from 'twenty-sdk/define';

import { DRIVE_TAB_ID } from './drive-tab.navigation-menu-item';
import { DRIVE_PAGE_ID } from 'src/page-layouts/drive-page.page-layout';

export default defineNavigationMenuItem({
  universalIdentifier: 'd0d70d4a-2368-40b3-a0b0-7ba3550a2dd1',
  name: 'Tous les fichiers',
  icon: 'IconFolder',
  color: 'blue',
  position: 0,
  type: NavigationMenuItemType.PAGE_LAYOUT,
  parentUniversalIdentifier: DRIVE_TAB_ID,
  pageLayoutUniversalIdentifier: DRIVE_PAGE_ID,
});
